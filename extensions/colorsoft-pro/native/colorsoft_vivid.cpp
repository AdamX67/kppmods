// Safe Firmware 5.20.3 (kindlehf / armhf) native rendering, UI font (Kalam /
// Bookerly / Ember), and Kaleido 3 theme overrides for Kindle Colorsoft.
//
// Design guarantees:
// 1. Every dlsym() lookup is null-checked before invocation and falls back
//    cleanly if firmware 5.20.3 moves, renames, or omits any symbol.
// 2. Process identity is checked via /proc/self/exe so Upstart child shells
//    inheriting LD_PRELOAD are untouched.
// 3. No STL exceptions, thread_local, or function-local C++ static guards are
//    used, avoiding GLIBCXX / __cxa_guard version mismatches on kindlehf.
// 4. Bundled Kalam TTF fonts are registered in-process via Fontconfig
//    (FcConfigAppFontAddDir) and applied system-wide via Pango hooks
//    (pango_font_description_set_family) whenever uiFont == "kalam" (or
//    "bookerly").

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
std::atomic<int> g_uiFontMode{static_cast<int>(UiFontMode::StockEmber)};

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

CairoSetSourceRgbaFn g_realCairoRgba = nullptr;
CairoSetSourceRgbFn g_realCairoRgb = nullptr;
GdkCairoSetSourceRgbaFn g_realGdkRgba = nullptr;
GdkCairoSetSourceColorFn g_realGdkColor = nullptr;
LipcGetStringPropertyFn g_realLipcGetString = nullptr;
PangoFontDescSetFamilyFn g_realPangoSetFamily = nullptr;
PangoFontDescSetFamilyStaticFn g_realPangoSetFamilyStatic = nullptr;

bool inKppProcess() noexcept {
    const int state = g_inKppCached.load(std::memory_order_relaxed);
    if (state >= 0) {
        return state == 1;
    }
    char executable[1024];
    const ssize_t length =
        readlink("/proc/self/exe", executable, sizeof(executable) - 1);
    bool matched = false;
    if (length > 0) {
        executable[length] = '\0';
        const char *base = std::strrchr(executable, '/');
        base = base ? (base + 1) : executable;
        matched = std::strcmp(base, "KPPMainApp") == 0 ||
                  std::strcmp(base, "KPPMainAppV2") == 0 ||
                  std::strcmp(base, "KPPMainAppV1") == 0;
    }
    g_inKppCached.store(matched ? 1 : 0, std::memory_order_relaxed);
    return matched;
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

bool containsJsonBooleanTrue(const char *haystack, const char *key) noexcept {
    const char *found = std::strstr(haystack, key);
    if (!found) {
        return true;
    }
    const char *colon = std::strchr(found, ':');
    if (!colon) {
        return true;
    }
    ++colon;
    while (*colon == ' ' || *colon == '\t' || *colon == '\n' || *colon == '\r') {
        ++colon;
    }
    if (std::strncmp(colon, "false", 5) == 0) {
        return false;
    }
    return true;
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
        return UiFontMode::StockEmber;
    }
    const char *colon = std::strchr(found, ':');
    if (!colon) {
        return UiFontMode::StockEmber;
    }
    while (*colon == ':' || *colon == ' ' || *colon == '\t' || *colon == '\n' ||
           *colon == '\r') {
        ++colon;
    }
    if (std::strncmp(colon, "\"kalam\"", 7) == 0) {
        return UiFontMode::Kalam;
    }
    if (std::strncmp(colon, "\"bookerly\"", 10) == 0) {
        return UiFontMode::Bookerly;
    }
    return UiFontMode::StockEmber;
}

void reloadSettingsFile(const char *path) noexcept {
    if (!path || !*path) {
        return;
    }
    FILE *file = std::fopen(path, "rb");
    if (!file) {
        return;
    }
    char buffer[32768];
    const size_t bytesRead = std::fread(buffer, 1, sizeof(buffer) - 1, file);
    std::fclose(file);
    buffer[bytesRead] = '\0';

    const char *section = std::strstr(buffer, "\"colorsoft-pro\"");
    const char *scope = section ? section : buffer;
    const bool enabled = containsJsonBooleanTrue(scope, "\"vividEnabled\"");
    const ThemePreset preset = parseThemePreset(scope);
    const UiFontMode fontMode = parseUiFontMode(scope);

    g_vividEnabled.store(enabled, std::memory_order_relaxed);
    g_themePreset.store(static_cast<int>(preset), std::memory_order_relaxed);
    g_uiFontMode.store(static_cast<int>(fontMode), std::memory_order_relaxed);
}

void maybePollLiveSettings() noexcept {
    const unsigned tick = g_configPollCounter.fetch_add(1, std::memory_order_relaxed);
    if ((tick & 0xFFu) != 0u) {
        return;
    }
    // Check live user settings file first so toggling Kalam font in the UI
    // takes effect immediately on the very next Pango layout pass!
    if (access("/mnt/us/.eink-sdk/var/lib/kppmods/settings/colorsoft-pro.json", R_OK) ==
        0) {
        reloadSettingsFile(
            "/mnt/us/.eink-sdk/var/lib/kppmods/settings/colorsoft-pro.json");
    } else if (g_configPath[0] != '\0') {
        reloadSettingsFile(g_configPath);
    }
}

void registerBundledFonts(const char *pkgRoot, const kppmod_api_v2 *api,
                          const kppmod_context_v2 *context) noexcept {
    const auto getCurrent = resolveDefault<FcConfigGetCurrentFn>("FcConfigGetCurrent");
    const auto addDir =
        resolveDefault<FcConfigAppFontAddDirFn>("FcConfigAppFontAddDir");
    if (!getCurrent || !addDir) {
        if (api && api->log && context) {
            api->log(context, LOG_INFO,
                     "Fontconfig symbols not yet mapped; relying on /mnt/us/fonts "
                     "or lazy Pango load");
        }
        return;
    }
    void *fc = getCurrent();
    if (!fc) {
        return;
    }
    char fontDir[640];
    if (pkgRoot && *pkgRoot) {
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

bool shouldPreserveIconFont(const char *family) noexcept {
    if (!family || !*family) {
        return true;
    }
    // Never remap Kindle's private icon / symbol / monospace glyph fonts!
    if (std::strstr(family, "Symbol") || std::strstr(family, "symbol") ||
        std::strstr(family, "Icon") || std::strstr(family, "icon") ||
        std::strstr(family, "Mono") || std::strstr(family, "mono") ||
        std::strstr(family, "Code") || std::strstr(family, "Math")) {
        return true;
    }
    return false;
}

const char *remapUiFontFamily(const char *family) noexcept {
    if (!g_pluginActive.load(std::memory_order_relaxed)) {
        return family;
    }
    maybePollLiveSettings();
    const auto mode =
        static_cast<UiFontMode>(g_uiFontMode.load(std::memory_order_relaxed));
    if (mode == UiFontMode::StockEmber || shouldPreserveIconFont(family)) {
        return family;
    }
    if (mode == UiFontMode::Kalam) {
        return "Kalam";
    }
    if (mode == UiFontMode::Bookerly) {
        return "Bookerly";
    }
    return family;
}

bool readFirmwareVersion(char *out, size_t outSize) noexcept {
    if (!out || outSize == 0) {
        return false;
    }
    out[0] = '\0';
    FILE *file = std::fopen("/etc/prettyversion.txt", "rb");
    if (!file) {
        return false;
    }
    const size_t n = std::fread(out, 1, outSize - 1, file);
    std::fclose(file);
    out[n] = '\0';
    for (size_t i = 0; i < n; ++i) {
        if (out[i] == '\r' || out[i] == '\n') {
            out[i] = '\0';
            break;
        }
    }
    return n > 0;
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
    if (inKppProcess() && family) {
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
    if (inKppProcess() && family) {
        family = remapUiFontFamily(family);
    }
    real(desc, family);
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

    char firmwareBanner[128];
    if (readFirmwareVersion(firmwareBanner, sizeof(firmwareBanner))) {
        char message[192];
        std::snprintf(message, sizeof(message),
                      "Colorsoft Pro initializing on firmware: %s", firmwareBanner);
        api->log(context, LOG_INFO, message);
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

    unsigned resolvedCount = 0;
    struct HookCandidate {
        const char *claimName;
        const char *symbolName;
        const void *interposer;
        bool present;
    };
    const HookCandidate hooks[] = {
        {"colorsoft.cairo.rgba", "cairo_set_source_rgba",
         reinterpret_cast<const void *>(&cairo_set_source_rgba),
         g_realCairoRgba != nullptr},
        {"colorsoft.cairo.rgb", "cairo_set_source_rgb",
         reinterpret_cast<const void *>(&cairo_set_source_rgb),
         g_realCairoRgb != nullptr},
        {"colorsoft.gdk.rgba", "gdk_cairo_set_source_rgba",
         reinterpret_cast<const void *>(&gdk_cairo_set_source_rgba),
         g_realGdkRgba != nullptr},
        {"colorsoft.gdk.color", "gdk_cairo_set_source_color",
         reinterpret_cast<const void *>(&gdk_cairo_set_source_color),
         g_realGdkColor != nullptr},
        {"colorsoft.pango.family", "pango_font_description_set_family",
         reinterpret_cast<const void *>(&pango_font_description_set_family),
         g_realPangoSetFamily != nullptr},
        {"colorsoft.pango.family_static", "pango_font_description_set_family_static",
         reinterpret_cast<const void *>(&pango_font_description_set_family_static),
         g_realPangoSetFamilyStatic != nullptr},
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
    if (access("/mnt/us/.eink-sdk/var/lib/kppmods/settings/colorsoft-pro.json", R_OK) ==
        0) {
        reloadSettingsFile(
            "/mnt/us/.eink-sdk/var/lib/kppmods/settings/colorsoft-pro.json");
    } else {
        reloadSettingsFile(g_configPath);
    }
    applyOptionalGtkTheme(api, context);
    g_pluginActive.store(true, std::memory_order_release);

    char summary[160];
    std::snprintf(summary, sizeof(summary),
                  "Colorsoft Pro v1.5.0 native layer active (%u/%u hooks bound)",
                  resolvedCount,
                  static_cast<unsigned>(sizeof(hooks) / sizeof(hooks[0])));
    api->log(context, LOG_INFO, summary);
    return 0;
}
