// Safe Firmware 5.20.3 (kindlehf / armhf) native Pango/GTK UI font engine
// (Kalam / Bookerly / Ember) & Kaleido 3 color overrides for default Kindle UI
// (`KPPMainApp` AND `JunoStatusBarDriver`).
//
// Design guarantees:
// 1. Every dlsym() lookup is null-checked before invocation and falls back
//    cleanly if firmware 5.20.3 moves, renames, or omits any symbol.
// 2. Process identity is checked via /proc/self/exe (`KPPMainApp*` and
//    `JunoStatusBarDriver`) so Upstart child shells inheriting LD_PRELOAD are
//    never touched.
// 3. No STL exceptions, thread_local, or function-local C++ static guards are
//    used, avoiding GLIBCXX / __cxa_guard version mismatches on kindlehf.
// 4. Bundled Kalam TTF fonts are registered in-process via Fontconfig
//    (`FcConfigAppFontAddDir`) and applied across ALL stock Kindle UI text via:
//    - `pango_font_description_set_family`
//    - `pango_font_description_set_family_static`
//    - `pango_font_description_from_string`
//    - `pango_layout_set_font_description`
//    - GTK RC `font_name = "Kalam 12"` for native GTK menus/dialogs/statusbar.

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

// 0 = other, 1 = KPPMainApp, 2 = JunoStatusBarDriver
std::atomic<int> g_processKind{-1};
std::atomic<bool> g_pluginActive{false};
std::atomic<bool> g_vividEnabled{true};
std::atomic<int> g_themePreset{static_cast<int>(ThemePreset::VividEditorial)};
// Default to Kalam (1) so default Kindle UI switches font immediately!
std::atomic<int> g_uiFontMode{static_cast<int>(UiFontMode::Kalam)};
std::atomic<int> g_fontsRegistered{0};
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
using PangoFontDescCopyFn = void *(*)(const void *);
using PangoFontDescFreeFn = void (*)(void *);
using PangoLayoutSetFontDescFn = void (*)(void *, const void *);

CairoSetSourceRgbaFn g_realCairoRgba = nullptr;
CairoSetSourceRgbFn g_realCairoRgb = nullptr;
GdkCairoSetSourceRgbaFn g_realGdkRgba = nullptr;
GdkCairoSetSourceColorFn g_realGdkColor = nullptr;
LipcGetStringPropertyFn g_realLipcGetString = nullptr;
PangoFontDescSetFamilyFn g_realPangoSetFamily = nullptr;
PangoFontDescSetFamilyStaticFn g_realPangoSetFamilyStatic = nullptr;
PangoFontDescFromStringFn g_realPangoFromString = nullptr;
PangoFontDescGetFamilyFn g_realPangoGetFamily = nullptr;
PangoFontDescCopyFn g_realPangoCopy = nullptr;
PangoFontDescFreeFn g_realPangoFree = nullptr;
PangoLayoutSetFontDescFn g_realPangoLayoutSetFontDesc = nullptr;

int detectTargetProcess() noexcept {
    const int cached = g_processKind.load(std::memory_order_relaxed);
    if (cached >= 0) {
        return cached;
    }
    char executable[1024];
    const ssize_t length =
        readlink("/proc/self/exe", executable, sizeof(executable) - 1);
    int kind = 0;
    if (length > 0) {
        executable[length] = '\0';
        const char *base = std::strrchr(executable, '/');
        base = base ? (base + 1) : executable;
        if (std::strcmp(base, "KPPMainApp") == 0 ||
            std::strcmp(base, "KPPMainAppV2") == 0 ||
            std::strcmp(base, "KPPMainAppV1") == 0) {
            kind = 1;
        } else if (std::strcmp(base, "JunoStatusBarDriver") == 0) {
            kind = 2;
        }
    }
    g_processKind.store(kind, std::memory_order_relaxed);
    return kind;
}

bool inUiProcess() noexcept {
    return detectTargetProcess() > 0;
}
bool inKppProcess() noexcept {
    return detectTargetProcess() == 1;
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
    // Check live KPP Mods broker state files first, then userstore mirrors, then
    // the startup KPPMOD_CONFIG snapshot.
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

void ensureBundledFontsRegistered() noexcept {
    if (g_fontsRegistered.load(std::memory_order_relaxed) != 0) {
        return;
    }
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
    if (g_packageRoot[0] != '\0') {
        char fontDir[640];
        std::snprintf(fontDir, sizeof(fontDir), "%s/assets/fonts", g_packageRoot);
        addDir(fc, reinterpret_cast<const unsigned char *>(fontDir));
    }
    addDir(fc, reinterpret_cast<const unsigned char *>(
                   "/var/run/eink-sdk/usr/lib/kppmods/extensions/colorsoft-pro/"
                   "assets/fonts"));
    addDir(fc, reinterpret_cast<const unsigned char *>(
                   "/mnt/us/.eink-sdk/usr/lib/kppmods/extensions/colorsoft-pro/"
                   "assets/fonts"));
    addDir(fc, reinterpret_cast<const unsigned char *>("/mnt/us/fonts"));
    g_fontsRegistered.store(1, std::memory_order_relaxed);
}

void maybePollLiveSettings() noexcept {
    const unsigned tick = g_configPollCounter.fetch_add(1, std::memory_order_relaxed);
    if ((tick & 0x3Fu) != 0u) {
        return;
    }
    ensureBundledFontsRegistered();
    refreshAllSettingsSources();
}

bool shouldPreserveIconFont(const char *family) noexcept {
    if (!family || !*family) {
        return false; // Empty/null family -> safe to map to Kalam!
    }
    // Preserve Kindle's private PUA symbol/icon/monospace glyph fonts so battery,
    // Wi-Fi, star ratings, and UI icons never turn into boxes!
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
    const char *fontTarget = targetUiFontName();
    if (fontTarget && std::strcmp(fontTarget, "Kalam") == 0) {
        static constexpr const char *kKalamGtkRc =
            "style \"colorsoft-pro-global\" {\n"
            "  font_name = \"Kalam 12\"\n"
            "  bg[NORMAL] = \"#FFFFFF\"\n"
            "  fg[NORMAL] = \"#000000\"\n"
            "  base[NORMAL] = \"#FFFFFF\"\n"
            "  text[NORMAL] = \"#000000\"\n"
            "  bg[PRELIGHT] = \"#0044CC\"\n"
            "  fg[PRELIGHT] = \"#FFFFFF\"\n"
            "}\n"
            "widget_class \"*\" style \"colorsoft-pro-global\"\n";
        parseRc(kKalamGtkRc);
    } else {
        static constexpr const char *kHighContrastRc =
            "style \"colorsoft-pro-dialog\" {\n"
            "  bg[NORMAL] = \"#FFFFFF\"\n"
            "  fg[NORMAL] = \"#000000\"\n"
            "  base[NORMAL] = \"#FFFFFF\"\n"
            "  text[NORMAL] = \"#000000\"\n"
            "  bg[PRELIGHT] = \"#0044CC\"\n"
            "  fg[PRELIGHT] = \"#FFFFFF\"\n"
            "}\n"
            "class \"GtkDialog\" style \"colorsoft-pro-dialog\"\n"
            "class \"GtkMenu\" style \"colorsoft-pro-dialog\"\n";
        parseRc(kHighContrastRc);
    }
    if (api && api->log && context) {
        api->log(context, LOG_INFO, "Applied GTK RC font & dialog overrides");
    }
}

} // namespace

// 1. Pango font family setter interposers (catches React Native Text & GTK widgets)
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
    if (inUiProcess() && family &&
        g_reentrantPango.load(std::memory_order_relaxed) == 0) {
        ensureBundledFontsRegistered();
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
    if (inUiProcess() && family &&
        g_reentrantPango.load(std::memory_order_relaxed) == 0) {
        ensureBundledFontsRegistered();
        family = remapUiFontFamily(family);
    }
    real(desc, family);
}

// 2. Pango string parser interposer (catches "Amazon Ember Bold 16", "Helvetica 11",
//    "sans normal 14", etc. across stock KPP chrome, inputs, and statusbar!)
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
    if (!desc || !inUiProcess()) {
        return desc;
    }
    ensureBundledFontsRegistered();
    maybePollLiveSettings();
    const char *replacement = targetUiFontName();
    if (!replacement || shouldPreserveIconFont(str)) {
        return desc;
    }
    PangoFontDescGetFamilyFn getFam = g_realPangoGetFamily;
    if (!getFam) {
        getFam = resolveDefault<PangoFontDescGetFamilyFn>(
            "pango_font_description_get_family");
        g_realPangoGetFamily = getFam;
    }
    const char *parsedFam = getFam ? getFam(desc) : nullptr;
    if (shouldPreserveIconFont(parsedFam)) {
        return desc;
    }
    PangoFontDescSetFamilyFn setFam = g_realPangoSetFamily;
    if (!setFam) {
        setFam =
            resolveNext<PangoFontDescSetFamilyFn>("pango_font_description_set_family");
        g_realPangoSetFamily = setFam;
    }
    if (setFam) {
        g_reentrantPango.fetch_add(1, std::memory_order_relaxed);
        setFam(desc, replacement);
        g_reentrantPango.fetch_sub(1, std::memory_order_relaxed);
    }
    return desc;
}

// 3. Pango layout font description interposer (ultimate catch-all for pre-built or
//    cached PangoFontDescription structs inside KPP native text nodes!)
extern "C" __attribute__((visibility("default"))) void
pango_layout_set_font_description(void *layout, const void *desc) {
    PangoLayoutSetFontDescFn realLayoutSet = g_realPangoLayoutSetFontDesc;
    if (!realLayoutSet) {
        realLayoutSet =
            resolveNext<PangoLayoutSetFontDescFn>("pango_layout_set_font_description");
        g_realPangoLayoutSetFontDesc = realLayoutSet;
    }
    if (!realLayoutSet || !layout) {
        return;
    }
    if (!desc || !inUiProcess()) {
        realLayoutSet(layout, desc);
        return;
    }
    ensureBundledFontsRegistered();
    maybePollLiveSettings();
    const char *replacement = targetUiFontName();
    if (!replacement) {
        realLayoutSet(layout, desc);
        return;
    }

    if (!g_realPangoGetFamily) {
        g_realPangoGetFamily = resolveDefault<PangoFontDescGetFamilyFn>(
            "pango_font_description_get_family");
    }
    if (!g_realPangoCopy) {
        g_realPangoCopy =
            resolveDefault<PangoFontDescCopyFn>("pango_font_description_copy");
    }
    if (!g_realPangoFree) {
        g_realPangoFree =
            resolveDefault<PangoFontDescFreeFn>("pango_font_description_free");
    }
    if (!g_realPangoSetFamily) {
        g_realPangoSetFamily =
            resolveNext<PangoFontDescSetFamilyFn>("pango_font_description_set_family");
    }

    const char *origFam = g_realPangoGetFamily ? g_realPangoGetFamily(desc) : nullptr;
    if (shouldPreserveIconFont(origFam) ||
        (origFam && std::strcmp(origFam, replacement) == 0) || !g_realPangoCopy ||
        !g_realPangoFree || !g_realPangoSetFamily) {
        realLayoutSet(layout, desc);
        return;
    }

    void *cloned = g_realPangoCopy(desc);
    if (!cloned) {
        realLayoutSet(layout, desc);
        return;
    }
    g_reentrantPango.fetch_add(1, std::memory_order_relaxed);
    g_realPangoSetFamily(cloned, replacement);
    g_reentrantPango.fetch_sub(1, std::memory_order_relaxed);
    realLayoutSet(layout, cloned);
    g_realPangoFree(cloned);
}

// 4. Cairo / GDK Kaleido 3 high-contrast color surface interposers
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

    if (!inUiProcess()) {
        api->log(context, LOG_WARNING,
                 "colorsoft-pro native plugin loaded outside UI process; entering "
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
    g_realPangoLayoutSetFontDesc =
        resolveNext<PangoLayoutSetFontDescFn>("pango_layout_set_font_description");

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
        {"colorsoft.pango.layout_set_font",
         reinterpret_cast<const void *>(&pango_layout_set_font_description),
         g_realPangoLayoutSetFontDesc != nullptr},
    };

    for (const auto &hook : hooks) {
        if (!hook.present) {
            continue;
        }
        if (api->claim_hook(context, hook.claimName, hook.interposer) == 0) {
            ++resolvedCount;
        }
    }

    ensureBundledFontsRegistered();
    refreshAllSettingsSources();
    applyOptionalGtkTheme(api, context);
    g_pluginActive.store(true, std::memory_order_release);

    char summary[160];
    std::snprintf(summary, sizeof(summary),
                  "Colorsoft Pro v1.6.0 default-UI font & Kaleido layer active "
                  "(%u/%u hooks, uiFont=%d)",
                  resolvedCount,
                  static_cast<unsigned>(sizeof(hooks) / sizeof(hooks[0])),
                  g_uiFontMode.load(std::memory_order_relaxed));
    api->log(context, LOG_INFO, summary);
    return 0;
}
