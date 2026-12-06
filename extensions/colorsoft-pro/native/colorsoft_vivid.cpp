// Safe Firmware 5.20.3 (kindlehf / armhf) native rendering & theme overrides
// for Kindle Colorsoft (Kaleido 3).
//
// Design guarantees:
// 1. Every dlsym() lookup is null-checked before invocation and falls back
//    cleanly if firmware 5.20.3 moves, renames, or omits any symbol.
// 2. Process identity is checked via /proc/self/exe so Upstart child shells
//    inheriting LD_PRELOAD are untouched.
// 3. No STL exceptions or new libstdc++ symbols are required across ABI
//    boundaries, avoiding GLIBCXX version mismatches on kindlehf.
// 4. Washed-out mid-gray dividers/borders and translucent gray modal scrims
//    are quantized to crisp high-contrast ink or opaque surfaces to eliminate
//    Kaleido 3 CFA subpixel ghosting.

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

std::atomic<bool> g_pluginActive{false};
std::atomic<bool> g_vividEnabled{true};
std::atomic<int> g_themePreset{static_cast<int>(ThemePreset::VividEditorial)};

using CairoSetSourceRgbaFn = void (*)(void *, double, double, double, double);
using CairoSetSourceRgbFn = void (*)(void *, double, double, double);
using GdkCairoSetSourceRgbaFn = void (*)(void *, const GdkRgba *);
using GdkCairoSetSourceColorFn = void (*)(void *, const GdkColor *);
using GtkRcParseStringFn = void (*)(const char *);
using LipcGetStringPropertyFn = LIPCcode (*)(LIPC *, const char *, const char *,
                                             char **);

CairoSetSourceRgbaFn g_realCairoRgba = nullptr;
CairoSetSourceRgbFn g_realCairoRgb = nullptr;
GdkCairoSetSourceRgbaFn g_realGdkRgba = nullptr;
GdkCairoSetSourceColorFn g_realGdkColor = nullptr;
LipcGetStringPropertyFn g_realLipcGetString = nullptr;

bool inKppProcess() noexcept {
    static std::atomic<int> cached{-1};
    const int state = cached.load(std::memory_order_relaxed);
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
    cached.store(matched ? 1 : 0, std::memory_order_relaxed);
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

void loadSettingsFromConfig(const char *configPath, const kppmod_api_v2 *api,
                            const kppmod_context_v2 *context) noexcept {
    if (!configPath || !*configPath) {
        return;
    }
    FILE *file = std::fopen(configPath, "rb");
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

    g_vividEnabled.store(enabled, std::memory_order_relaxed);
    g_themePreset.store(static_cast<int>(preset), std::memory_order_relaxed);

    if (api && api->log && context) {
        char message[160];
        std::snprintf(message, sizeof(message),
                      "5.20.3 config loaded (vividEnabled=%s, preset=%d)",
                      enabled ? "true" : "false", static_cast<int>(preset));
        api->log(context, LOG_INFO, message);
    }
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
    if (!g_pluginActive.load(std::memory_order_relaxed) ||
        !g_vividEnabled.load(std::memory_order_relaxed)) {
        return;
    }

    const auto preset =
        static_cast<ThemePreset>(g_themePreset.load(std::memory_order_relaxed));

    // 1. Translucent gray overlays & modal scrims (0.08 <= alpha <= 0.92):
    // Translucent mid-gray washes trigger muddy CFA dithering and ghosting on
    // Kaleido 3. Snap light washes to crisp opaque paper/sepia surfaces and
    // dark scrims to clean high-contrast framing.
    if (a > 0.05 && a < 0.94 && isNeutralGray(r, g, b)) {
        const double luma = 0.299 * r + 0.587 * g + 0.114 * b;
        if (luma >= 0.45) {
            if (preset == ThemePreset::WarmSepia) {
                r = 0.976; // #F9F4E8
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
        // Dark modal backdrop: avoid muddy 35% gray haze over color book covers.
        r = 0.0;
        g = 0.0;
        b = 0.0;
        a = (a < 0.35) ? 0.0 : 0.75;
        return;
    }

    // 2. Opaque washed-out system dividers, borders, and header rules:
    // Stock KPP uses #AAAAAA (0.667), #CCCCCC (0.800), #DDDDDD (0.867),
    // and #707070 (0.439) for separators and dialog borders.
    if (a >= 0.94 && isNeutralGray(r, g, b)) {
        const double luma = 0.299 * r + 0.587 * g + 0.114 * b;
        if (luma >= 0.22 && luma <= 0.88) {
            if (preset == ThemePreset::VividEditorial) {
                // Crisp deep navy-ink divider (#0B1F44) for editorial clarity.
                r = 0.043;
                g = 0.122;
                b = 0.267;
            } else if (preset == ThemePreset::WarmSepia) {
                // Deep espresso ink (#261A0D) on warm paper.
                r = 0.149;
                g = 0.102;
                b = 0.051;
            } else {
                // Pure black (#000000) for High-Contrast Ink.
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
    // Stock dialogs/menus backed by GTK2 in KPP/Juno environments expose
    // gtk_rc_parse_string only when libgtk-x11-2.0 is already mapped. Never
    // dlopen GTK into a process that didn't load it; probe RTLD_DEFAULT safely.
    const auto parseRc = resolveDefault<GtkRcParseStringFn>("gtk_rc_parse_string");
    if (!parseRc) {
        if (api && api->log && context) {
            api->log(context, LOG_INFO,
                     "gtk_rc_parse_string not mapped in KPPMainApp on 5.20.3; "
                     "using Cairo/GDK interposers only");
        }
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

    char firmwareBanner[128];
    if (readFirmwareVersion(firmwareBanner, sizeof(firmwareBanner))) {
        char message[192];
        std::snprintf(message, sizeof(message),
                      "Colorsoft Pro initializing on firmware: %s", firmwareBanner);
        api->log(context, LOG_INFO, message);
    } else {
        api->log(context, LOG_INFO,
                 "Colorsoft Pro initializing (target firmware 5.20.3 kindlehf)");
    }

    // Resolve optional stock rendering symbols with strict null guards.
    // On firmware 5.20.3 some symbols may live in lazily loaded libraries or
    // differ across KPP builds: missing symbols never abort KPPMainApp.
    g_realCairoRgba = resolveNext<CairoSetSourceRgbaFn>("cairo_set_source_rgba");
    g_realCairoRgb = resolveNext<CairoSetSourceRgbFn>("cairo_set_source_rgb");
    g_realGdkRgba = resolveNext<GdkCairoSetSourceRgbaFn>("gdk_cairo_set_source_rgba");
    g_realGdkColor =
        resolveNext<GdkCairoSetSourceColorFn>("gdk_cairo_set_source_color");
    g_realLipcGetString = resolveNext<LipcGetStringPropertyFn>("LipcGetStringProperty");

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
    };

    for (const auto &hook : hooks) {
        if (!hook.present) {
            char msg[160];
            std::snprintf(msg, sizeof(msg),
                          "Optional symbol %s not yet mapped on 5.20.3; lazy "
                          "fallback guard active",
                          hook.symbolName);
            api->log(context, LOG_INFO, msg);
            continue;
        }
        const int claimStatus =
            api->claim_hook(context, hook.claimName, hook.interposer);
        if (claimStatus != 0) {
            char msg[160];
            std::snprintf(msg, sizeof(msg),
                          "Hook %s already claimed (status %d); skipping safely",
                          hook.claimName, claimStatus);
            api->log(context, LOG_WARNING, msg);
            continue;
        }
        ++resolvedCount;
    }

    loadSettingsFromConfig(context->config, api, context);
    applyOptionalGtkTheme(api, context);
    g_pluginActive.store(true, std::memory_order_release);

    char summary[160];
    std::snprintf(summary, sizeof(summary),
                  "Colorsoft Pro 5.20.3 native rendering layer active (%u/%u "
                  "immediate symbol hooks bound)",
                  resolvedCount,
                  static_cast<unsigned>(sizeof(hooks) / sizeof(hooks[0])));
    api->log(context, LOG_INFO, summary);
    return 0;
}
