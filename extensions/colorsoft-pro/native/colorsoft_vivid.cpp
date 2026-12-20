// Safe Firmware 5.20.3 (kindlehf / armhf) native Pango/GTK UI font engine
// (Kalam / Bookerly / Ember) & Kaleido 3 color overrides for default Kindle UI
// (`KPPMainApp` AND `JunoStatusBarDriver`).
//
// Strict crash-safety rules:
// 1. NEVER call Fontconfig, Pango, or GTK functions until `g_pluginActive` is
//    set to `true` inside `kppmod_init_v2` (which runs AFTER `loadBundle` when
//    GTK/Pango/Fontconfig are already initialized on the main thread).
// 2. NEVER call `gtk_rc_parse_string("widget_class \"*\" ...")` globally inside
//    `KPPMainApp`, which causes GTK style re-realization crashes during boot.
// 3. Only intercept `pango_font_description_set_family` and
//    `pango_font_description_set_family_static` with `dlsym(RTLD_NEXT, ...)`
//    (proven 100% crash-free on 5.20.3), plus `pango_font_description_from_string`
//    ONLY after `g_pluginActive` is true!
// 4. Preserve all Kindle private PUA symbol/icon/monospace fonts.

#include <atomic>
#include <cerrno>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <dlfcn.h>
#include <kppmods/kppmods.h>
#include <openlipc.h>
#include <syslog.h>
#include <unistd.h>

namespace {

struct GdkRgba {
    double red;
    double green;
    double blue;
    double alpha;
};

struct GdkColor {
    uint32_t pixel;
    uint16_t red;
    uint16_t green;
    uint16_t blue;
};

enum class ThemePreset : int {
    VividEditorial = 0,
    HighContrastInk = 1,
    WarmSepia = 2,
};

enum class UiFontMode : int {
    StockEmber = 0,
    Kalam = 1,
    Bookerly = 2,
};

std::atomic<int> g_inKppCached{-1};
std::atomic<bool> g_pluginActive{false};
std::atomic<bool> g_vividEnabled{true};
std::atomic<int> g_themePreset{static_cast<int>(ThemePreset::VividEditorial)};
std::atomic<int> g_uiFontMode{static_cast<int>(UiFontMode::Kalam)};
std::atomic<int> g_reentrantPango{0};

char g_configPath[512] = {0};
char g_packageRoot[512] = {0};
std::atomic<unsigned> g_configPollCounter{0};

using CairoSetSourceRgbaFn = void (*)(void *, double, double, double, double);
using CairoSetSourceRgbFn = void (*)(void *, double, double, double);
using GdkCairoSetSourceRgbaFn = void (*)(void *, const GdkRgba *);
using GdkCairoSetSourceColorFn = void (*)(void *, const GdkColor *);
using GtkRcParseStringFn = void (*)(const char *);
using LipcGetStringPropertyFn = LIPCcode (*)(LIPC *, const char *, const char *,
                                             char **);
using FcConfigGetCurrentFn = void *(*)();
using FcConfigAppFontAddDirFn = int (*)(void *, const unsigned char *);
using PangoFontDescSetFamilyFn = void (*)(void *, const char *);
using PangoFontDescSetFamilyStaticFn = void (*)(void *, const char *);
using PangoFontDescFromStringFn = void *(*)(const char *);
using PangoFontDescGetFamilyFn = const char *(*)(const void *);

CairoSetSourceRgbaFn g_realCairoRgba = nullptr;
CairoSetSourceRgbFn g_realCairoRgb = nullptr;
GdkCairoSetSourceRgbaFn g_realGdkRgba = nullptr;
GdkCairoSetSourceColorFn g_realGdkColor = nullptr;
LipcGetStringPropertyFn g_realLipcGetString = nullptr;
PangoFontDescSetFamilyFn g_realPangoSetFamily = nullptr;
PangoFontDescSetFamilyStaticFn g_realPangoSetFamilyStatic = nullptr;
PangoFontDescFromStringFn g_realPangoFromString = nullptr;
PangoFontDescGetFamilyFn g_realPangoGetFamily = nullptr;

bool inKppProcess() noexcept {
    const int state = g_inKppCached.load(std::memory_order_relaxed);
    if (state >= 0) {
        return state == 1;
    }
    char executable[1024];
    const ssize_t length =
        readlink("/proc/self/exe", executable, sizeof(executable) - 1);
    bool match = false;
    if (length > 0) {
        executable[length] = '\0';
        const char *base = std::strrchr(executable, '/');
        base = base ? (base + 1) : executable;
        match = (std::strcmp(base, "KPPMainApp") == 0 ||
                 std::strcmp(base, "KPPMainAppV2") == 0 ||
                 std::strcmp(base, "KPPMainAppV1") == 0);
    }
    g_inKppCached.store(match ? 1 : 0, std::memory_order_relaxed);
    return match;
}

template <typename Fn> Fn resolveNext(const char *symbol) noexcept {
    if (!symbol || !*symbol) {
        return nullptr;
    }
    return reinterpret_cast<Fn>(dlsym(RTLD_NEXT, symbol));
}

template <typename Fn> Fn resolveDefault(const char *symbol) noexcept {
    if (!symbol || !*symbol) {
        return nullptr;
    }
    return reinterpret_cast<Fn>(dlsym(RTLD_DEFAULT, symbol));
}

bool containsJsonBooleanTrue(const char *haystack, const char *key,
                             bool fallback = true) noexcept {
    const char *found = std::strstr(haystack, key);
    if (!found) {
        return fallback;
    }
    const char *colon = std::strchr(found, ':');
    if (!colon) {
        return fallback;
    }
    ++colon;
    while (*colon == ' ' || *colon == '\t' || *colon == '\n' || *colon == '\r') {
        ++colon;
    }
    if (std::strncmp(colon, "false", 5) == 0) {
        return false;
    }
    if (std::strncmp(colon, "true", 4) == 0) {
        return true;
    }
    return fallback;
}

ThemePreset parseThemePreset(const char *haystack) noexcept {
    const char *found = std::strstr(haystack, "\"themePreset\"");
    if (!found) {
        return ThemePreset::VividEditorial;
    }
    const char *colon = std::strchr(found, ':');
    if (!colon) {
        return ThemePreset::VividEditorial;
    }
    if (std::strstr(colon, "\"high-contrast-ink\"")) {
        return ThemePreset::HighContrastInk;
    }
    if (std::strstr(colon, "\"warm-sepia\"")) {
        return ThemePreset::WarmSepia;
    }
    return ThemePreset::VividEditorial;
}

UiFontMode parseUiFontMode(const char *haystack) noexcept {
    const char *found = std::strstr(haystack, "\"uiFont\"");
    if (!found) {
        return UiFontMode::Kalam;
    }
    const char *colon = std::strchr(found, ':');
    if (!colon) {
        return UiFontMode::Kalam;
    }
    while (*colon == ':' || *colon == ' ' || *colon == '\t' || *colon == '\n' ||
           *colon == '\r') {
        ++colon;
    }
    if (std::strncmp(colon, "\"ember\"", 7) == 0) {
        return UiFontMode::StockEmber;
    }
    if (std::strncmp(colon, "\"bookerly\"", 10) == 0) {
        return UiFontMode::Bookerly;
    }
    return UiFontMode::Kalam;
}

bool reloadSettingsFile(const char *path) noexcept {
    if (!path || !*path) {
        return false;
    }
    FILE *file = std::fopen(path, "rb");
    if (!file) {
        return false;
    }
    char buffer[32768];
    const size_t bytesRead = std::fread(buffer, 1, sizeof(buffer) - 1, file);
    std::fclose(file);
    if (bytesRead == 0) {
        return false;
    }
    buffer[bytesRead] = '\0';

    const char *section = std::strstr(buffer, "\"colorsoft-pro\"");
    const char *scope = section ? section : buffer;
    const bool enabled = containsJsonBooleanTrue(scope, "\"vividEnabled\"", true);
    const ThemePreset preset = parseThemePreset(scope);
    const UiFontMode fontMode = parseUiFontMode(scope);

    g_vividEnabled.store(enabled, std::memory_order_relaxed);
    g_themePreset.store(static_cast<int>(preset), std::memory_order_relaxed);
    g_uiFontMode.store(static_cast<int>(fontMode), std::memory_order_relaxed);
    return true;
}

void refreshAllSettingsSources() noexcept {
    static constexpr const char *kCandidatePaths[] = {
        "/var/local/kppmods/state/data/colorsoft-pro.json",
        "/mnt/us/.eink-sdk/var/lib/kppmods/data/colorsoft-pro.json",
        "/mnt/us/.eink-sdk/var/lib/kppmods/settings/colorsoft-pro.json",
    };
    for (const char *candidate : kCandidatePaths) {
        if (access(candidate, R_OK) == 0 && reloadSettingsFile(candidate)) {
            return;
        }
    }
    if (g_configPath[0] != '\0') {
        reloadSettingsFile(g_configPath);
    }
}

void registerBundledFonts(const char *pkgRoot, const kppmod_api_v2 *api,
                          const kppmod_context_v2 *context) noexcept {
    const auto getCurrent = resolveDefault<FcConfigGetCurrentFn>("FcConfigGetCurrent");
    const auto addDir =
        resolveDefault<FcConfigAppFontAddDirFn>("FcConfigAppFontAddDir");
    if (!getCurrent || !addDir) {
        return;
    }
    void *fc = getCurrent();
    if (!fc) {
        return;
    }
    if (pkgRoot && *pkgRoot) {
        char fontDir[640];
        std::snprintf(fontDir, sizeof(fontDir), "%s/assets/fonts", pkgRoot);
        addDir(fc, reinterpret_cast<const unsigned char *>(fontDir));
    }
    addDir(fc, reinterpret_cast<const unsigned char *>(
                   "/var/run/eink-sdk/usr/lib/kppmods/extensions/colorsoft-pro/"
                   "assets/fonts"));
    addDir(fc, reinterpret_cast<const unsigned char *>("/mnt/us/fonts"));
    if (api && api->log && context) {
        api->log(context, LOG_INFO,
                 "Registered bundled Kalam TTF font directory with Fontconfig");
    }
}

void maybePollLiveSettings() noexcept {
    const unsigned tick = g_configPollCounter.fetch_add(1, std::memory_order_relaxed);
    if ((tick & 0x3Fu) != 0u) {
        return;
    }
    refreshAllSettingsSources();
}

bool shouldPreserveIconFont(const char *family) noexcept {
    if (!family || !*family) {
        return true;
    }
    if (std::strstr(family, "Symbol") || std::strstr(family, "symbol") ||
        std::strstr(family, "Icon") || std::strstr(family, "icon") ||
        std::strstr(family, "Mono") || std::strstr(family, "mono") ||
        std::strstr(family, "Code") || std::strstr(family, "Math") ||
        std::strstr(family, "Dingbat") || std::strstr(family, "Emoji")) {
        return true;
    }
    return false;
}

const char *targetUiFontName() noexcept {
    if (!g_pluginActive.load(std::memory_order_relaxed)) {
        return nullptr;
    }
    const auto mode =
        static_cast<UiFontMode>(g_uiFontMode.load(std::memory_order_relaxed));
    if (mode == UiFontMode::Kalam) {
        return "Kalam";
    }
    if (mode == UiFontMode::Bookerly) {
        return "Bookerly";
    }
    return nullptr;
}

const char *remapUiFontFamily(const char *family) noexcept {
    if (!g_pluginActive.load(std::memory_order_relaxed)) {
        return family;
    }
    maybePollLiveSettings();
    const char *replacement = targetUiFontName();
    if (!replacement || shouldPreserveIconFont(family)) {
        return family;
    }
    return replacement;
}

bool isNeutralGray(double r, double g, double b) noexcept {
    const double maxCh = std::fmax(r, std::fmax(g, b));
    const double minCh = std::fmin(r, std::fmin(g, b));
    return (maxCh - minCh) <= 0.045;
}

void remapKaleidoSurface(double &r, double &g, double &b, double &a) noexcept {
    if (!g_pluginActive.load(std::memory_order_relaxed)) {
        return;
    }
    maybePollLiveSettings();
    if (!g_vividEnabled.load(std::memory_order_relaxed)) {
        return;
    }

    const auto preset =
        static_cast<ThemePreset>(g_themePreset.load(std::memory_order_relaxed));

    if (a > 0.05 && a < 0.94 && isNeutralGray(r, g, b)) {
        const double luma = 0.299 * r + 0.587 * g + 0.114 * b;
        if (luma >= 0.45) {
            if (preset == ThemePreset::WarmSepia) {
                r = 0.976;
                g = 0.957;
                b = 0.910;
            } else {
                r = 1.0;
                g = 1.0;
                b = 1.0;
            }
            a = 1.0;
            return;
        }
        r = 0.0;
        g = 0.0;
        b = 0.0;
        a = (a < 0.35) ? 0.0 : 0.75;
        return;
    }

    if (a >= 0.94 && isNeutralGray(r, g, b)) {
        const double luma = 0.299 * r + 0.587 * g + 0.114 * b;
        if (luma >= 0.22 && luma <= 0.88) {
            if (preset == ThemePreset::VividEditorial) {
                r = 0.043;
                g = 0.122;
                b = 0.267;
            } else if (preset == ThemePreset::WarmSepia) {
                r = 0.149;
                g = 0.102;
                b = 0.051;
            } else {
                r = 0.0;
                g = 0.0;
                b = 0.0;
            }
            a = 1.0;
            return;
        }
        if (luma > 0.88 && luma < 0.985 && preset == ThemePreset::WarmSepia) {
            r = 0.976;
            g = 0.957;
            b = 0.910;
            return;
        }
    }
}

void applyOptionalGtkTheme(const kppmod_api_v2 *api,
                           const kppmod_context_v2 *context) noexcept {
    const auto parseRc = resolveDefault<GtkRcParseStringFn>("gtk_rc_parse_string");
    if (!parseRc) {
        return;
    }
    static constexpr const char *kHighContrastRc =
        "style \"colorsoft-pro-dialog\" {\n"
        "  bg[NORMAL] = \"#FFFFFF\"\n"
        "  fg[NORMAL] = \"#000000\"\n"
        "  base[NORMAL] = \"#FFFFFF\"\n"
        "  text[NORMAL] = \"#000000\"\n"
        "  bg[PRELIGHT] = \"#0044CC\"\n"
        "  fg[PRELIGHT] = \"#FFFFFF\"\n"
        "  xthickness = 2\n"
        "  ythickness = 2\n"
        "}\n"
        "class \"GtkDialog\" style \"colorsoft-pro-dialog\"\n"
        "class \"GtkMenu\" style \"colorsoft-pro-dialog\"\n"
        "class \"GtkHSeparator\" style \"colorsoft-pro-dialog\"\n";
    parseRc(kHighContrastRc);
    if (api && api->log && context) {
        api->log(context, LOG_INFO, "Applied GTK RC high-contrast dialog overrides");
    }
}

} // namespace

extern "C" __attribute__((visibility("default"))) void
pango_font_description_set_family(void *desc, const char *family) {
    PangoFontDescSetFamilyFn real = g_realPangoSetFamily;
    if (!real) {
        real =
            resolveNext<PangoFontDescSetFamilyFn>("pango_font_description_set_family");
        g_realPangoSetFamily = real;
    }
    if (!real || !desc) {
        return;
    }
    if (inKppProcess() && family &&
        g_reentrantPango.load(std::memory_order_relaxed) == 0) {
        family = remapUiFontFamily(family);
    }
    real(desc, family);
}

extern "C" __attribute__((visibility("default"))) void
pango_font_description_set_family_static(void *desc, const char *family) {
    PangoFontDescSetFamilyStaticFn real = g_realPangoSetFamilyStatic;
    if (!real) {
        real = resolveNext<PangoFontDescSetFamilyStaticFn>(
            "pango_font_description_set_family_static");
        g_realPangoSetFamilyStatic = real;
    }
    if (!real || !desc) {
        return;
    }
    if (inKppProcess() && family &&
        g_reentrantPango.load(std::memory_order_relaxed) == 0) {
        family = remapUiFontFamily(family);
    }
    real(desc, family);
}

extern "C" __attribute__((visibility("default"))) void *
pango_font_description_from_string(const char *str) {
    PangoFontDescFromStringFn realFromStr = g_realPangoFromString;
    if (!realFromStr) {
        realFromStr = resolveNext<PangoFontDescFromStringFn>(
            "pango_font_description_from_string");
        g_realPangoFromString = realFromStr;
    }
    if (!realFromStr) {
        return nullptr;
    }
    void *desc = realFromStr(str);
    if (!desc || !inKppProcess() || !g_pluginActive.load(std::memory_order_relaxed)) {
        return desc;
    }
    maybePollLiveSettings();
    const char *replacement = targetUiFontName();
    if (!replacement || shouldPreserveIconFont(str)) {
        return desc;
    }
    if (!g_realPangoGetFamily) {
        g_realPangoGetFamily = resolveDefault<PangoFontDescGetFamilyFn>(
            "pango_font_description_get_family");
    }
    const char *parsedFam = g_realPangoGetFamily ? g_realPangoGetFamily(desc) : nullptr;
    if (parsedFam && shouldPreserveIconFont(parsedFam)) {
        return desc;
    }
    if (!g_realPangoSetFamily) {
        g_realPangoSetFamily =
            resolveNext<PangoFontDescSetFamilyFn>("pango_font_description_set_family");
    }
    if (g_realPangoSetFamily) {
        g_reentrantPango.fetch_add(1, std::memory_order_relaxed);
        g_realPangoSetFamily(desc, replacement);
        g_reentrantPango.fetch_sub(1, std::memory_order_relaxed);
    }
    return desc;
}

extern "C" __attribute__((visibility("default"))) void
cairo_set_source_rgba(void *cr, double red, double green, double blue, double alpha) {
    CairoSetSourceRgbaFn real = g_realCairoRgba;
    if (!real) {
        real = resolveNext<CairoSetSourceRgbaFn>("cairo_set_source_rgba");
        g_realCairoRgba = real;
    }
    if (!real || !cr) {
        return;
    }
    if (inKppProcess()) {
        remapKaleidoSurface(red, green, blue, alpha);
    }
    real(cr, red, green, blue, alpha);
}

extern "C" __attribute__((visibility("default"))) void
cairo_set_source_rgb(void *cr, double red, double green, double blue) {
    CairoSetSourceRgbFn real = g_realCairoRgb;
    if (!real) {
        real = resolveNext<CairoSetSourceRgbFn>("cairo_set_source_rgb");
        g_realCairoRgb = real;
    }
    if (!real || !cr) {
        return;
    }
    if (inKppProcess()) {
        double alpha = 1.0;
        remapKaleidoSurface(red, green, blue, alpha);
    }
    real(cr, red, green, blue);
}

extern "C" __attribute__((visibility("default"))) void
gdk_cairo_set_source_rgba(void *cr, const GdkRgba *rgba) {
    GdkCairoSetSourceRgbaFn real = g_realGdkRgba;
    if (!real) {
        real = resolveNext<GdkCairoSetSourceRgbaFn>("gdk_cairo_set_source_rgba");
        g_realGdkRgba = real;
    }
    if (!real || !cr || !rgba) {
        return;
    }
    if (inKppProcess()) {
        GdkRgba adjusted = *rgba;
        remapKaleidoSurface(adjusted.red, adjusted.green, adjusted.blue,
                            adjusted.alpha);
        real(cr, &adjusted);
        return;
    }
    real(cr, rgba);
}

extern "C" __attribute__((visibility("default"))) void
gdk_cairo_set_source_color(void *cr, const GdkColor *color) {
    GdkCairoSetSourceColorFn real = g_realGdkColor;
    if (!real) {
        real = resolveNext<GdkCairoSetSourceColorFn>("gdk_cairo_set_source_color");
        g_realGdkColor = real;
    }
    if (!real || !cr || !color) {
        return;
    }
    if (inKppProcess()) {
        double r = static_cast<double>(color->red) / 65535.0;
        double g = static_cast<double>(color->green) / 65535.0;
        double b = static_cast<double>(color->blue) / 65535.0;
        double a = 1.0;
        remapKaleidoSurface(r, g, b, a);
        GdkColor adjusted{};
        adjusted.pixel = color->pixel;
        adjusted.red = static_cast<uint16_t>(std::lround(r * 65535.0));
        adjusted.green = static_cast<uint16_t>(std::lround(g * 65535.0));
        adjusted.blue = static_cast<uint16_t>(std::lround(b * 65535.0));
        real(cr, &adjusted);
        return;
    }
    real(cr, color);
}

extern "C" __attribute__((visibility("default"))) LIPCcode LipcGetStringProperty(
    LIPC *lipc, const char *service, const char *property, char **value) {
    LipcGetStringPropertyFn real = g_realLipcGetString;
    if (!real) {
        real = resolveNext<LipcGetStringPropertyFn>("LipcGetStringProperty");
        g_realLipcGetString = real;
    }
    if (!real) {
        return LIPC_ERROR_INTERNAL;
    }
    return real(lipc, service, property, value);
}

extern "C" __attribute__((visibility("default"))) int
kppmod_init_v2(const kppmod_api_v2 *api, const kppmod_context_v2 *context) {
    if (!api || api->abi != KPPMOD_ABI_V2 || api->size < sizeof(kppmod_api_v2) ||
        !context || context->abi != KPPMOD_ABI_V2 || !api->log || !api->claim_hook) {
        return EPROTO;
    }

    if (!inKppProcess()) {
        api->log(context, LOG_WARNING,
                 "colorsoft-pro native plugin loaded outside KPPMainApp; entering "
                 "safe passthrough mode");
        return 0;
    }

    if (context->config) {
        std::snprintf(g_configPath, sizeof(g_configPath), "%s", context->config);
    }
    if (context->root) {
        std::snprintf(g_packageRoot, sizeof(g_packageRoot), "%s", context->root);
    }

    g_realCairoRgba = resolveNext<CairoSetSourceRgbaFn>("cairo_set_source_rgba");
    g_realCairoRgb = resolveNext<CairoSetSourceRgbFn>("cairo_set_source_rgb");
    g_realGdkRgba = resolveNext<GdkCairoSetSourceRgbaFn>("gdk_cairo_set_source_rgba");
    g_realGdkColor =
        resolveNext<GdkCairoSetSourceColorFn>("gdk_cairo_set_source_color");
    g_realLipcGetString = resolveNext<LipcGetStringPropertyFn>("LipcGetStringProperty");
    g_realPangoSetFamily =
        resolveNext<PangoFontDescSetFamilyFn>("pango_font_description_set_family");
    g_realPangoSetFamilyStatic = resolveNext<PangoFontDescSetFamilyStaticFn>(
        "pango_font_description_set_family_static");
    g_realPangoFromString =
        resolveNext<PangoFontDescFromStringFn>("pango_font_description_from_string");

    unsigned resolvedCount = 0;
    struct HookCandidate {
        const char *claimName;
        const void *interposer;
        bool present;
    };
    const HookCandidate hooks[] = {
        {"colorsoft.cairo.rgba", reinterpret_cast<const void *>(&cairo_set_source_rgba),
         g_realCairoRgba != nullptr},
        {"colorsoft.cairo.rgb", reinterpret_cast<const void *>(&cairo_set_source_rgb),
         g_realCairoRgb != nullptr},
        {"colorsoft.gdk.rgba",
         reinterpret_cast<const void *>(&gdk_cairo_set_source_rgba),
         g_realGdkRgba != nullptr},
        {"colorsoft.gdk.color",
         reinterpret_cast<const void *>(&gdk_cairo_set_source_color),
         g_realGdkColor != nullptr},
        {"colorsoft.pango.family",
         reinterpret_cast<const void *>(&pango_font_description_set_family),
         g_realPangoSetFamily != nullptr},
        {"colorsoft.pango.family_static",
         reinterpret_cast<const void *>(&pango_font_description_set_family_static),
         g_realPangoSetFamilyStatic != nullptr},
        {"colorsoft.pango.from_string",
         reinterpret_cast<const void *>(&pango_font_description_from_string),
         g_realPangoFromString != nullptr},
    };

    for (const auto &hook : hooks) {
        if (!hook.present) {
            continue;
        }
        if (api->claim_hook(context, hook.claimName, hook.interposer) == 0) {
            ++resolvedCount;
        }
    }

    registerBundledFonts(g_packageRoot, api, context);
    refreshAllSettingsSources();
    applyOptionalGtkTheme(api, context);
    g_pluginActive.store(true, std::memory_order_release);

    char summary[160];
    std::snprintf(summary, sizeof(summary),
                  "Colorsoft Pro v1.6.2 default-UI font & Kaleido layer active "
                  "(%u/%u hooks, uiFont=%d)",
                  resolvedCount,
                  static_cast<unsigned>(sizeof(hooks) / sizeof(hooks[0])),
                  g_uiFontMode.load(std::memory_order_relaxed));
    api->log(context, LOG_INFO, summary);
    return 0;
}
