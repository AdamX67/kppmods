// Firmware 5.20.3 (kindlehf / armhf) 2026 Carafe UI & Feature Gate Enabler
// for Kindle Colorsoft (`KPPMainApp` / `KPPMainAppV2`).
//
// Safely unlocks Amazon's server-gated 2026 Carafe UI in memory alongside the
// `/var/local/` local weblab override files (`ENABLE_KPP_CHROME`,
// `ENABLE_UX_REFRESH`, `KINDLE_FEATURE_1479342`):
//   1. Discovers `IsLibraryRearchitectureEnabled` / `IsLibraryRearchEnabled` /
//      `isLibraryRearchEnabled` / `LibraryRearchModuleEnabled` in `/proc/self/exe`
//      (`.dynsym`) and patches them in RAM (`movs r0, #1; bx lr`) when enabled.
//   2. Interposes `ksdk::weblabmanager::WeblabClient::getTreatment` and
//      `getTreatmentNoTrigger` using exact AAPCS 32-bit GCC C++11 `std::string`
//      (24-byte SSO) layout, returning `"T1"` for the account precondition
//      weblab `AM_IGNITE_LIBRARY_REARCH_EINK_1291637` (and optional 2026 Weblabs)
//      with zero C++ stdlib ABI mismatch.
//   3. Optionally patches LaunchPad (`UCM-QN` / `NotebookTabRearchitecture`),
//      `AddToWorkspace`, and `getPdocCoversEnabled` when toggled on.

#include <dlfcn.h>
#include <elf.h>
#include <fcntl.h>
#include <kppmods/kppmods.h>
#include <link.h>
#include <sys/mman.h>
#include <sys/stat.h>
#include <syslog.h>
#include <unistd.h>

#include <atomic>
#include <cerrno>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>

namespace {

// Exact ARM32 GCC libstdc++ C++11 `std::__cxx11::basic_string<char>` layout (24 bytes).
// Avoids linking or returning Zig/Clang's own `std::string` across ABI boundaries!
struct GccCxx11String {
    char *ptr;
    uint32_t len;
    union {
        char local_buf[16];
        uint32_t capacity;
    };
};
static_assert(sizeof(GccCxx11String) == 24,
              "ARM32 GCC C++11 std::string must be 24 bytes");

using WeblabTreatmentFn = GccCxx11String *(*)(GccCxx11String *sret,
                                              const void *self,
                                              const GccCxx11String *weblab,
                                              const GccCxx11String *fallback);

constexpr char kSymGetTreatment[] =
    "_ZNK4ksdk13weblabmanager12WeblabClient12getTreatmentERKNSt7__cxx1112basic_"
    "stringIcSt11char_traitsIcESaIcEEES9_";
constexpr char kSymGetTreatmentNoTrigger[] =
    "_ZNK4ksdk13weblabmanager12WeblabClient21getTreatmentNoTriggerERKNSt7__"
    "cxx1112basic_stringIcSt11char_traitsIcESaIcEEES9_";
constexpr char kSymStringDispose[] =
    "_ZNSt7__cxx1112basic_stringIcSt11char_traitsIcESaIcEE10_M_disposeEv";

struct Segment {
    uintptr_t address;
    unsigned char *bytes;
    size_t size;
    bool executable;
};

struct SymbolEntry {
    uintptr_t address;
    size_t size;
    bool thumb;
    char name[192];
};

struct SettingsState {
    bool loaded = false;
    bool ui2026Enabled = true;
    bool ui2026HomeLaunchpad = true;
    bool ui2026Workspace = false;
    bool ui2026Genres = true;
    bool ui2026PdocCovers = true;
    bool ui2026SearchWeblabs = false;
    bool ui2026CloudWeblabs = false;
};

SettingsState g_settings{};
std::atomic<bool> g_carafePatched{false};
std::atomic<unsigned> g_patchedLibraryGates{0};
std::atomic<unsigned> g_patchedExtraGates{0};

// This preload is attached to more than one host process (KPPMainApp and, when
// the status bar package is installed, JunoStatusBarDriver). Only KPPMainApp
// owns the library/weblab gates, so everything else must stay a no-op.
bool inKppMainApp() noexcept {
    static int cached = -1;
    if (cached >= 0) {
        return cached == 1;
    }
    char exe[512];
    const ssize_t n = readlink("/proc/self/exe", exe, sizeof(exe) - 1);
    bool match = false;
    if (n > 0) {
        exe[n] = '\0';
        const char *base = std::strrchr(exe, '/');
        base = base ? (base + 1) : exe;
        match = (std::strcmp(base, "KPPMainApp") == 0 ||
                 std::strcmp(base, "KPPMainAppV2") == 0 ||
                 std::strcmp(base, "KPPMainAppV1") == 0);
    }
    cached = match ? 1 : 0;
    return match;
}

bool parseJsonBool(const char *buf, const char *key, bool fallback) noexcept {
    if (!buf || !key) {
        return fallback;
    }
    char pattern[96];
    std::snprintf(pattern, sizeof(pattern), "\"%s\"", key);
    const char *found = std::strstr(buf, pattern);
    if (!found) {
        return fallback;
    }
    const char *colon = std::strchr(found + std::strlen(pattern), ':');
    if (!colon) {
        return fallback;
    }
    ++colon;
    while (*colon == ' ' || *colon == '\t' || *colon == '\r' || *colon == '\n') {
        ++colon;
    }
    if (std::strncmp(colon, "true", 4) == 0) {
        return true;
    }
    if (std::strncmp(colon, "false", 5) == 0) {
        return false;
    }
    return fallback;
}

void loadSettingsOnce() noexcept {
    if (g_settings.loaded) {
        return;
    }
    if (!inKppMainApp()) {
        return;
    }
    g_settings.loaded = true;

    static constexpr const char *kPaths[] = {
        "/mnt/us/colorsoft-pro-2026-settings.json",
        "/var/local/kppmods/state/data/colorsoft-pro.json",
        "/mnt/us/.eink-sdk/var/lib/kppmods/data/colorsoft-pro.json",
        "/var/local/kppmods/state/config.json",
    };

    char buf[32768];
    for (const char *path : kPaths) {
        int fd = open(path, O_RDONLY);
        if (fd < 0) {
            continue;
        }
        const ssize_t n = read(fd, buf, sizeof(buf) - 1);
        close(fd);
        if (n <= 0) {
            continue;
        }
        buf[n] = '\0';
        const char *scope = std::strstr(buf, "\"colorsoft-pro\"");
        const char *json = scope ? scope : buf;
        g_settings.ui2026Enabled =
            parseJsonBool(json, "ui2026Enabled", g_settings.ui2026Enabled);
        g_settings.ui2026HomeLaunchpad = parseJsonBool(
            json, "ui2026HomeLaunchpad", g_settings.ui2026HomeLaunchpad);
        g_settings.ui2026Workspace =
            parseJsonBool(json, "ui2026Workspace", g_settings.ui2026Workspace);
        g_settings.ui2026Genres =
            parseJsonBool(json, "ui2026Genres", g_settings.ui2026Genres);
        g_settings.ui2026PdocCovers = parseJsonBool(
            json, "ui2026PdocCovers", g_settings.ui2026PdocCovers);
        g_settings.ui2026SearchWeblabs = parseJsonBool(
            json, "ui2026SearchWeblabs", g_settings.ui2026SearchWeblabs);
        g_settings.ui2026CloudWeblabs = parseJsonBool(
            json, "ui2026CloudWeblabs", g_settings.ui2026CloudWeblabs);
        return;
    }
}

struct SegList {
    Segment items[16];
    size_t count = 0;
    uintptr_t loadBias = 0;
};

int phdrCallback(dl_phdr_info *info, size_t, void *opaque) {
    if (info->dlpi_name && *info->dlpi_name) {
        return 0;
    }
    auto *list = static_cast<SegList *>(opaque);
    list->loadBias = static_cast<uintptr_t>(info->dlpi_addr);
    for (unsigned i = 0; i < info->dlpi_phnum && list->count < 16; ++i) {
        const auto &phdr = info->dlpi_phdr[i];
        if (phdr.p_type == PT_LOAD && (phdr.p_flags & PF_R)) {
            const uintptr_t addr = info->dlpi_addr + phdr.p_vaddr;
            list->items[list->count++] = {
                addr, reinterpret_cast<unsigned char *>(addr), phdr.p_memsz,
                (phdr.p_flags & PF_X) != 0};
        }
    }
    return 1;
}

bool isExecutableRange(const SegList &segs, uintptr_t addr,
                       size_t len) noexcept {
    for (size_t i = 0; i < segs.count; ++i) {
        if (!segs.items[i].executable) {
            continue;
        }
        if (addr >= segs.items[i].address && len <= segs.items[i].size &&
            (addr - segs.items[i].address) <= segs.items[i].size - len) {
            return true;
        }
    }
    return false;
}

// Original page permission for a patched address, so we can put the mapping
// back exactly as we found it. Restoring to a hard-coded R-X drops write access
// from any GOT / .data.rel.ro slot that shares the page and makes the very next
// relocation write fault inside KPPMainApp ("application error" on every boot).
struct PagePerm {
    uintptr_t page;
    size_t span;
    int prot;
};

bool protOfPage(uintptr_t page, int *prot) noexcept {
    FILE *maps = fopen("/proc/self/maps", "re");
    if (!maps) {
        return false;
    }
    char line[512];
    bool found = false;
    while (fgets(line, sizeof(line), maps)) {
        // Parse "lo-hi perms ..." without sscanf: keeps the module at the same
        // GLIBC_2.4 symbol floor as the rest of the preload.
        char *cursor = line;
        const unsigned long lo = std::strtoul(cursor, &cursor, 16);
        if (*cursor != '-') {
            continue;
        }
        const unsigned long hi = std::strtoul(cursor + 1, &cursor, 16);
        while (*cursor == ' ') {
            ++cursor;
        }
        const char *perms = cursor;
        if (perms[0] == '\0' || perms[1] == '\0' || perms[2] == '\0') {
            continue;
        }
        if (page < lo || page >= hi) {
            continue;
        }
        int value = 0;
        if (perms[0] == 'r') value |= PROT_READ;
        if (perms[1] == 'w') value |= PROT_WRITE;
        if (perms[2] == 'x') value |= PROT_EXEC;
        *prot = value;
        found = true;
        break;
    }
    fclose(maps);
    return found;
}

// Write `len` bytes at `addr`, temporarily adding write permission, then
// restoring the *original* protection instead of assuming executable-only.
bool writeCodeBytes(uintptr_t addr, const void *src, size_t len,
                    PagePerm *saved) noexcept {
    const long pageSize = sysconf(_SC_PAGESIZE);
    if (pageSize <= 0) {
        return false;
    }
    const uintptr_t mask = ~(static_cast<uintptr_t>(pageSize) - 1);
    const uintptr_t pageStart = addr & mask;
    const uintptr_t pageEnd = (addr + len + static_cast<size_t>(pageSize) - 1) & mask;
    const size_t span = static_cast<size_t>(pageEnd - pageStart);

    int original = PROT_READ | PROT_EXEC;
    if (!protOfPage(pageStart, &original)) {
        return false;
    }
    if (mprotect(reinterpret_cast<void *>(pageStart), span, original | PROT_WRITE) != 0) {
        return false;
    }
    std::memcpy(reinterpret_cast<void *>(addr), src, len);
    __builtin___clear_cache(reinterpret_cast<char *>(addr),
                            reinterpret_cast<char *>(addr + len));

    // Put the mapping back exactly as we found it: never leave a live page
    // executable-only if it was writable (GOT / .data.rel.ro share it).
    const bool ok = mprotect(reinterpret_cast<void *>(pageStart), span, original) == 0;
    if (saved) {
        saved->page = pageStart;
        saved->span = span;
        saved->prot = original;
    }
    return ok;
}

// Patches a Thumb function prologue to `movs r0, #1; bx lr`, but only after
// verifying the bytes it replaces look like a genuine function entry point.
bool patchFunctionReturnTrue(uintptr_t addr, size_t symSize,
                             bool thumb) noexcept {
    const size_t patchLen = thumb ? 4 : 8;
    if (symSize < patchLen || symSize > 4096) {
        return false;
    }
    const auto *code = reinterpret_cast<const unsigned char *>(addr);
    // Already patched? then this is a no-op rather than a double write.
    if (thumb && code[0] == 0x01 && code[1] == 0x20 && code[2] == 0x70 &&
        code[3] == 0x47) {
        return true;
    }
    // A Thumb entry point must start with a push (B4xx/B5xx) or a 32-bit
    // prologue halfword (E92D / F8DF ...). Anything else means the discovery
    // pass mis-resolved the symbol, and patching it would corrupt the app.
    if (thumb) {
        const uint16_t first = static_cast<uint16_t>(code[0] | (code[1] << 8));
        const bool looksLikeEntry =
            (first & 0xff00) == 0xb500 || (first & 0xff00) == 0xb400 ||
            (first & 0xfff0) == 0xe920 || first == 0xe92d || first == 0xb580;
        if (!looksLikeEntry) {
            return false;
        }
        const uint16_t insns[2] = {0x2001, 0x4770};
        return writeCodeBytes(addr, insns, sizeof(insns), nullptr);
    }
    const uint32_t insns[2] = {0xe3a00001u, 0xe12fff1eu};
    return writeCodeBytes(addr, insns, sizeof(insns), nullptr);
}

bool isLibraryRearchSymbol(const char *name) noexcept {
    return std::strstr(name, "IsLibraryRearchitectureEnabled") != nullptr ||
           std::strstr(name, "IsLibraryRearchEnabled") != nullptr ||
           std::strstr(name, "isLibraryRearchEnabled") != nullptr ||
           std::strstr(name, "LibraryRearchModuleEnabled") != nullptr;
}

// Thumb branch helper for Home LaunchPad ("UCM-QN") and Workspace ("AddToWorkspace")
const unsigned char *atSeg(const SegList &segs, uintptr_t addr,
                           size_t len) noexcept {
    for (size_t i = 0; i < segs.count; ++i) {
        const auto &s = segs.items[i];
        if (addr >= s.address && len <= s.size &&
            (addr - s.address) <= s.size - len) {
            return s.bytes + (addr - s.address);
        }
    }
    return nullptr;
}

uint16_t halfAt(const SegList &segs, uintptr_t addr) noexcept {
    uint16_t v = 0;
    if (const auto *p = atSeg(segs, addr, 2)) {
        std::memcpy(&v, p, 2);
    }
    return v;
}

bool matchThumbPcString(const SegList &segs, uintptr_t load, uintptr_t add,
                        const char *text) noexcept {
    if (halfAt(segs, add) != 0x4479) {
        return false;
    }
    uintptr_t literal = 0;
    const uint16_t h0 = halfAt(segs, load);
    const uint16_t h1 = halfAt(segs, load + 2);
    if (h0 == 0xf8df && (h1 & 0xf000) == 0x1000) {
        literal = ((load + 4) & ~uintptr_t{3}) + (h1 & 4095);
    } else if ((h0 & 0xff00) == 0x4900) {
        literal = ((load + 4) & ~uintptr_t{3}) + (h0 & 255) * 4;
    } else {
        return false;
    }
    const auto *p = atSeg(segs, literal, 4);
    if (!p) {
        return false;
    }
    uint32_t rel = 0;
    std::memcpy(&rel, p, 4);
    const uintptr_t target = static_cast<uint32_t>(add + 4 + rel);
    const size_t tlen = std::strlen(text) + 1;
    const auto *sp = atSeg(segs, target, tlen);
    return sp && std::memcmp(sp, text, tlen) == 0;
}

bool isThumbBl(const SegList &segs, uintptr_t addr) noexcept {
    return (halfAt(segs, addr) & 0xf800) == 0xf000 &&
           (halfAt(segs, addr + 2) & 0xd000) == 0xd000;
}

bool isThumbCbnz(uint16_t h) noexcept {
    return (h & 0xfd07) == 0xb900;
}

uintptr_t cbnzDest(uintptr_t addr, uint16_t h) noexcept {
    return addr + 4 + ((h >> 3) & 31) * 2 + ((h >> 9) & 1) * 64;
}

// Applies a single halfword fixup discovered by byte-pattern matching. Both the
// pattern and the replacement are recorded so the write is skipped if the site
// no longer holds the expected original (firmware drift => fail closed).
bool patchThumbHalfword(uintptr_t addr, uint16_t replacement,
                        uint16_t expected) noexcept {
    const auto *code = reinterpret_cast<const unsigned char *>(addr);
    const uint16_t current = static_cast<uint16_t>(code[0] | (code[1] << 8));
    if (current != expected) {
        return false;
    }
    return writeCodeBytes(addr, &replacement, sizeof(replacement), nullptr);
}

void patchOptionalThumbFeatureDefaults(const SegList &segs) noexcept {
    if (!g_settings.ui2026HomeLaunchpad && !g_settings.ui2026Workspace) {
        return;
    }
    uintptr_t ucmAddr = 0;
    uint16_t ucmRep = 0;
    uint16_t ucmOrig = 0;
    unsigned ucmMatches = 0;

    uintptr_t nbAddr = 0;
    uint16_t nbRep = 0;
    uint16_t nbOrig = 0;
    unsigned nbMatches = 0;

    uintptr_t wsAddr = 0;
    uint16_t wsRep = 0;
    uint16_t wsOrig = 0;
    unsigned wsMatches = 0;

    for (size_t si = 0; si < segs.count; ++si) {
        const auto &s = segs.items[si];
        if (!s.executable || s.size < 120) {
            continue;
        }
        for (size_t off = 52; off + 64 <= s.size; off += 2) {
            const uintptr_t name = s.address + off;
            if (g_settings.ui2026HomeLaunchpad) {
                if (matchThumbPcString(segs, name - 8, name, "UCM-QN")) {
                    const struct {
                        int branchOff;
                        uint16_t feat;
                    } vars[] = {{44, 0x2334}, {42, 0x2335}};
                    for (const auto &v : vars) {
                        const uintptr_t br = name - v.branchOff;
                        const uint16_t cond = halfAt(segs, br);
                        if (!isThumbBl(segs, br - 4) || !isThumbCbnz(cond)) {
                            continue;
                        }
                        if (halfAt(segs, name + 44) != v.feat) {
                            continue;
                        }
                        const uintptr_t en = cbnzDest(br, cond);
                        if (!matchThumbPcString(segs, en, en + 4, "enabled")) {
                            continue;
                        }
                        if (en >= br + 4 && en - (br + 4) <= 2046) {
                            ucmAddr = br;
                            ucmRep = static_cast<uint16_t>(
                                0xe000 | ((en - (br + 4)) >> 1));
                            ucmOrig = halfAt(segs, br);
                            ++ucmMatches;
                        }
                    }
                }
                if (matchThumbPcString(segs, name - 8, name,
                                       "NotebookTabRearchitecture")) {
                    const uintptr_t br = name - 48;
                    const uint16_t cond = halfAt(segs, br);
                    if (isThumbBl(segs, br - 4) && isThumbCbnz(cond) &&
                        isThumbBl(segs, br + 2) &&
                        isThumbCbnz(halfAt(segs, br + 6)) &&
                        halfAt(segs, name + 58) == 0x220b &&
                        cbnzDest(br, cond) == br + 8) {
                        const uintptr_t en = cbnzDest(br + 6, halfAt(segs, br + 6));
                        if (matchThumbPcString(segs, en, en + 4, "enabled") &&
                            en >= br + 4 && en - (br + 4) <= 2046) {
                            nbAddr = br;
                            nbRep = static_cast<uint16_t>(
                                0xe000 | ((en - (br + 4)) >> 1));
                            nbOrig = halfAt(segs, br);
                            ++nbMatches;
                        }
                    }
                }
            }
            if (g_settings.ui2026Workspace) {
                const struct {
                    int loadOff;
                    int branchOff;
                    int featOff;
                } wsVars[] = {{4, 34, 50}, {6, 36, 48}};
                for (const auto &wv : wsVars) {
                    if (!matchThumbPcString(segs, name - wv.loadOff, name,
                                            "AddToWorkspace") ||
                        halfAt(segs, name + wv.featOff) != 0x2321) {
                        continue;
                    }
                    const uintptr_t br = name - wv.branchOff;
                    const uint16_t cond = halfAt(segs, br);
                    const uintptr_t en = cbnzDest(br, cond);
                    if (isThumbBl(segs, br - 4) && isThumbCbnz(cond) &&
                        en == br + 24 && halfAt(segs, en + 4) == 0xe7f3 &&
                        matchThumbPcString(segs, en, en + 2, "enabled")) {
                        wsAddr = br;
                        wsRep = static_cast<uint16_t>(
                            0xe000 | ((en - (br + 4)) >> 1));
                        wsOrig = halfAt(segs, br);
                        ++wsMatches;
                    }
                }
            }
        }
    }

    if (ucmMatches == 1 && ucmAddr != 0) {
        if (patchThumbHalfword(ucmAddr, ucmRep, ucmOrig)) {
            g_patchedExtraGates.fetch_add(1, std::memory_order_relaxed);
        }
    }
    if (nbMatches == 1 && nbAddr != 0 && g_settings.ui2026Workspace) {
        if (patchThumbHalfword(nbAddr, nbRep, nbOrig)) {
            g_patchedExtraGates.fetch_add(1, std::memory_order_relaxed);
        }
    }
    if (wsMatches == 1 && wsAddr != 0) {
        if (patchThumbHalfword(wsAddr, wsRep, wsOrig)) {
            g_patchedExtraGates.fetch_add(1, std::memory_order_relaxed);
        }
    }
}

// Emergency kill switch written by the boot watchdog (and by `disable`): when
// this file exists the native patcher stays completely hands-off, so a bad
// firmware interaction can never put the device into a crash-restart loop.
bool nativeDisabledByKillSwitch() noexcept {
    // /var/local is the watchdog's switch; /mnt/us is the user-reachable one
    // (the FAT partition is what shows up over USB when the UI is dead).
    static constexpr const char *kPaths[] = {
        "/var/local/colorsoft-pro/native-disabled",
        "/mnt/us/colorsoft-pro/native-disabled",
    };
    for (const char *path : kPaths) {
        struct stat st {};
        if (stat(path, &st) == 0) {
            return true;
        }
    }
    return false;
}

// ---------------------------------------------------------------------------
// Boot-attempt guard ("safe mode").
//
// The preload constructor runs inside KPPMainApp *before* the 2026 UI is drawn,
// which makes it the only place that can rescue a device whose startup is
// failing. rootfs is read-only and the logs do not survive a power cycle, so
// this deliberately keeps its bookkeeping on the FAT user partition (/mnt/us)
// where a later boot - or the user over USB - can see it.
//
//   /mnt/us/colorsoft-pro/boot-pending   written at every KPPMainApp load
//   /mnt/us/colorsoft-pro/boot-ok        touched by activate() once the UI runs
//   /mnt/us/colorsoft-pro/native-disabled  user override; also written by the
//                                        watchdog and by safe mode itself
//
// If a pending marker exists and boot-ok is MISSING, the previous KPPMainApp
// never reached JS activation: patching is a prime suspect, so we skip the
// in-memory patches for this boot (the /var/local flags are still honoured, so
// the UI still comes up) and escalate the disable marker. Clearing
// /mnt/us/colorsoft-pro/native-disabled in the Toolkit (or deleting it over
// USB) retries the native path - no reinstall needed.
// ---------------------------------------------------------------------------
constexpr char kBootStateDir[] = "/mnt/us/colorsoft-pro";
constexpr char kBootPending[] = "/mnt/us/colorsoft-pro/boot-pending";
constexpr char kBootOk[] = "/mnt/us/colorsoft-pro/boot-ok";
constexpr char kBootSkip[] = "/mnt/us/colorsoft-pro/native-disabled";
constexpr char kWatchdogGrace[] = "/var/run/colorsoft-pro-watchdog.grace";

bool pathExists(const char *path) noexcept {
    struct stat st {};
    return stat(path, &st) == 0;
}

// A deliberate restart (kppmod reload, "Restart UI", firmware update) is not a
// failed boot. The watchdog writes this marker before it swaps the process.
bool restartInProgress() noexcept {
    return pathExists(kWatchdogGrace);
}

bool previousBootNeverReachedUi() noexcept {
    return pathExists(kBootPending) && !pathExists(kBootOk);
}

void noteBootSkippedNative() noexcept {
    int fd = open(kBootSkip, O_WRONLY | O_CREAT | O_TRUNC, 0644);
    if (fd >= 0) {
        static const char note[] =
            "native 2026 hooks skipped: previous KPPMainApp start never reached "
            "the UI. Delete this file to retry.\n";
        (void)!write(fd, note, sizeof(note) - 1);
        close(fd);
    }
}

// Called from the constructor, before any patching is attempted.
// Returns true when patching is allowed for this boot.
bool beginBootAttempt() noexcept {
    if (!restartInProgress()) {
        (void)mkdir(kBootStateDir, 0755);
        if (previousBootNeverReachedUi()) {
            noteBootSkippedNative();
            syslog(LOG_ERR,
                   "colorsoft: previous start never reached the UI; skipping "
                   "native 2026 patches for this boot");
            // Still mark the attempt, otherwise the next boot sees the same
            // stale pending marker and never recovers on its own.
            const int fd = open(kBootPending, O_WRONLY | O_CREAT | O_TRUNC, 0644);
            if (fd >= 0) {
                close(fd);
            }
            return false;
        }
        const int fd = open(kBootPending, O_WRONLY | O_CREAT | O_TRUNC, 0644);
        if (fd >= 0) {
            close(fd);
        }
    }
    return true;
}

void runStartupCarafePatch() noexcept {
    if (!inKppMainApp()) {
        return;
    }
    if (nativeDisabledByKillSwitch()) {
        return;
    }
    if (!beginBootAttempt()) {
        return;
    }
    loadSettingsOnce();
    if (!g_settings.ui2026Enabled) {
        return;
    }

    SegList segs{};
    dl_iterate_phdr(phdrCallback, &segs);
    if (segs.count == 0) {
        return;
    }
    // Symbol addresses in `.dynsym` are link-time virtual addresses, so the
    // live address is `st_value + load bias`. Computing the bias (instead of
    // only accepting a non-PIE image) keeps the patcher correct for either
    // build while never writing to an unvalidated address.
    const uintptr_t bias = segs.loadBias;

    const int fd = open("/proc/self/exe", O_RDONLY);
    if (fd < 0) {
        return;
    }
    struct stat st {};
    if (fstat(fd, &st) != 0 || st.st_size < static_cast<off_t>(sizeof(Elf32_Ehdr))) {
        close(fd);
        return;
    }
    const size_t fileSize = static_cast<size_t>(st.st_size);
    void *mapped = mmap(nullptr, fileSize, PROT_READ, MAP_PRIVATE, fd, 0);
    close(fd);
    if (mapped == MAP_FAILED) {
        return;
    }

    const auto *bytes = static_cast<const unsigned char *>(mapped);
    const auto *ehdr = reinterpret_cast<const Elf32_Ehdr *>(bytes);
    if (std::memcmp(bytes, ELFMAG, SELFMAG) == 0 &&
        bytes[EI_CLASS] == ELFCLASS32 && ehdr->e_shoff > 0 &&
        ehdr->e_shoff <= fileSize &&
        ehdr->e_shnum <= (fileSize - ehdr->e_shoff) / sizeof(Elf32_Shdr)) {
        const auto *shdrs =
            reinterpret_cast<const Elf32_Shdr *>(bytes + ehdr->e_shoff);
        const Elf32_Shdr *dynsym = nullptr;
        for (unsigned i = 0; i < ehdr->e_shnum; ++i) {
            if (shdrs[i].sh_type == SHT_DYNSYM) {
                dynsym = &shdrs[i];
                break;
            }
        }
        if (dynsym && dynsym->sh_link < ehdr->e_shnum) {
            const Elf32_Shdr &dynstr = shdrs[dynsym->sh_link];
            if (dynsym->sh_offset <= fileSize &&
                dynsym->sh_size <= fileSize - dynsym->sh_offset &&
                dynstr.sh_offset <= fileSize &&
                dynstr.sh_size <= fileSize - dynstr.sh_offset) {
                const auto *strtab =
                    reinterpret_cast<const char *>(bytes + dynstr.sh_offset);
                const auto *syms = reinterpret_cast<const Elf32_Sym *>(
                    bytes + dynsym->sh_offset);
                const size_t symCount = dynsym->sh_size / sizeof(Elf32_Sym);

                struct TargetGate {
                    uintptr_t addr;
                    size_t size;
                    bool thumb;
                };
                TargetGate libGates[64];
                size_t libCount = 0;
                bool overflow = false;

                TargetGate pdocGate{0, 0, false};
                unsigned pdocCount = 0;

                TargetGate nbGates[8];
                size_t nbCount = 0;

                for (size_t i = 0; i < symCount; ++i) {
                    const Elf32_Sym &sym = syms[i];
                    if (ELF32_ST_TYPE(sym.st_info) != STT_FUNC ||
                        sym.st_name == 0 || sym.st_name >= dynstr.sh_size ||
                        sym.st_value == 0) {
                        continue;
                    }
                    const char *sname = strtab + sym.st_name;
                    const uintptr_t addr = (sym.st_value & ~uintptr_t{1}) + bias;
                    const bool thumb = (sym.st_value & 1u) != 0;
                    const size_t minBytes = thumb ? 4 : 8;
                    if (!isExecutableRange(segs, addr, minBytes)) {
                        continue;
                    }

                    if (isLibraryRearchSymbol(sname)) {
                        if (libCount < 64) {
                            libGates[libCount++] = {addr, sym.st_size, thumb};
                        } else {
                            overflow = true;
                        }
                    } else if (g_settings.ui2026Workspace &&
                               std::strstr(sname,
                                           "IsNotebooksRearchitectureEnabled") !=
                                   nullptr) {
                        if (nbCount < 8) {
                            nbGates[nbCount++] = {addr, sym.st_size, thumb};
                        }
                    } else if (g_settings.ui2026PdocCovers &&
                               std::strcmp(
                                   sname,
                                   "_ZNK9KPPChrome5Utils18DynamicConfigUtils20"
                                   "getPdocCoversEnabledEv") == 0) {
                        pdocGate = {addr, sym.st_size, thumb};
                        ++pdocCount;
                    }
                }

                // Only patch sites whose on-disk prologue matches what is mapped
                // right now; a mismatch means firmware drift and we back off.
                const auto fileMatches = [&](uintptr_t addr, size_t len) {
                    if (addr < bias || addr - bias + len > fileSize) {
                        return false;
                    }
                    return std::memcmp(bytes + (addr - bias),
                                       reinterpret_cast<const void *>(addr),
                                       len) == 0;
                };

                // Patch Library Rearchitecture gates if cleanly discovered
                if (!overflow && libCount >= 4 && libCount <= 64) {
                    unsigned patched = 0;
                    for (size_t i = 0; i < libCount; ++i) {
                        bool dup = false;
                        for (size_t j = 0; j < i; ++j) {
                            if (libGates[j].addr == libGates[i].addr) {
                                dup = true;
                                break;
                            }
                        }
                        if (dup) {
                            continue;
                        }
                        const size_t probe = libGates[i].thumb ? 4 : 8;
                        if (!fileMatches(libGates[i].addr, probe)) {
                            continue;
                        }
                        if (patchFunctionReturnTrue(libGates[i].addr,
                                                    libGates[i].size,
                                                    libGates[i].thumb)) {
                            ++patched;
                        }
                    }
                    if (patched > 0) {
                        g_patchedLibraryGates.store(patched,
                                                    std::memory_order_relaxed);
                        g_carafePatched.store(true, std::memory_order_release);
                    }
                }

                if (g_settings.ui2026Workspace && nbCount >= 1 && nbCount <= 4) {
                    for (size_t i = 0; i < nbCount; ++i) {
                        if (patchFunctionReturnTrue(nbGates[i].addr,
                                                    nbGates[i].size,
                                                    nbGates[i].thumb)) {
                            g_patchedExtraGates.fetch_add(
                                1, std::memory_order_relaxed);
                        }
                    }
                }

                if (g_settings.ui2026PdocCovers && pdocCount == 1 &&
                    pdocGate.addr != 0 &&
                    fileMatches(pdocGate.addr, pdocGate.thumb ? 4 : 8)) {
                    if (patchFunctionReturnTrue(pdocGate.addr, pdocGate.size,
                                                pdocGate.thumb)) {
                        g_patchedExtraGates.fetch_add(1,
                                                      std::memory_order_relaxed);
                    }
                }
            }
        }
    }

    munmap(mapped, fileSize);
    patchOptionalThumbFeatureDefaults(segs);
}

bool matchCxxStr(const GccCxx11String *s, const char *lit) noexcept {
    if (!s || !s->ptr || !lit) {
        return false;
    }
    const size_t n = std::strlen(lit);
    return s->len == n && std::memcmp(s->ptr, lit, n) == 0;
}

bool shouldForceWeblabT1(const GccCxx11String *weblab) noexcept {
    if (!g_settings.ui2026Enabled || !inKppMainApp() ||
        nativeDisabledByKillSwitch()) {
        return false;
    }
    // Primary 2026 Carafe / Library Rearchitecture account precondition
    if (matchCxxStr(weblab, "AM_IGNITE_LIBRARY_REARCH_EINK_1291637")) {
        return true;
    }
    if (g_settings.ui2026HomeLaunchpad &&
        matchCxxStr(weblab, "KINDLE_EINK_LP_1441021")) {
        return true;
    }
    if (g_settings.ui2026SearchWeblabs) {
        static constexpr const char *kSearch[] = {
            "KINDLE_SEARCH_1418898",  "KINDLE_SEARCH_1452660",
            "KINDLE_SEARCH_1423067",  "KINDLE_SEARCH_1423081",
            "KINDLE_FEATURE_1387068", "KINDLE_FEATURE_1478212",
        };
        for (const char *item : kSearch) {
            if (matchCxxStr(weblab, item)) {
                return true;
            }
        }
    }
    if (g_settings.ui2026CloudWeblabs) {
        static constexpr const char *kCloud[] = {
            "KINDLE_FEATURE_1442062",
            "KINDLE_FEATURE_1421422",
            "KINDLE_EINK_ADDTOWORKSPACE_1433941",
            "KINDLE_FEATURE_1288807",
            "KINDLE_FEATURE_1345325",
            "KINDLE_EINK_ONEDRIVE_FILTER_1357613",
            "KINDLE_FEATURE_1416438",
            "KINDLE_ASSET_PICKER_SEARCH_1438710",
        };
        for (const char *item : kCloud) {
            if (matchCxxStr(weblab, item)) {
                return true;
            }
        }
    }
    return false;
}

void writeSsoT1(GccCxx11String *sret) noexcept {
    sret->ptr = sret->local_buf;
    sret->len = 2;
    sret->local_buf[0] = 'T';
    sret->local_buf[1] = '1';
    sret->local_buf[2] = '\0';
}

void copyFallbackString(GccCxx11String *sret,
                        const GccCxx11String *fallback) noexcept {
    if (!fallback || !fallback->ptr || fallback->len == 0) {
        sret->ptr = sret->local_buf;
        sret->len = 0;
        sret->local_buf[0] = '\0';
        return;
    }
    if (fallback->len <= 15) {
        sret->ptr = sret->local_buf;
        sret->len = fallback->len;
        std::memcpy(sret->local_buf, fallback->ptr, fallback->len);
        sret->local_buf[fallback->len] = '\0';
        return;
    }
    // Truncate long fallback safely to SSO buffer (treatments are 1-4 chars like "C" or "T1")
    sret->ptr = sret->local_buf;
    sret->len = 15;
    std::memcpy(sret->local_buf, fallback->ptr, 15);
    sret->local_buf[15] = '\0';
}

void disposeTempCxxString(GccCxx11String *tmp) noexcept {
    using DisposeFn = void (*)(GccCxx11String *);
    static const auto realDispose =
        reinterpret_cast<DisposeFn>(dlsym(RTLD_DEFAULT, kSymStringDispose));
    if (realDispose) {
        realDispose(tmp);
    } else if (tmp->ptr && tmp->ptr != tmp->local_buf) {
        free(tmp->ptr);
    }
}

__attribute__((constructor)) void initCarafePreload() {
    runStartupCarafePatch();
}

} // namespace

extern "C" __attribute__((visibility("default"))) GccCxx11String *
colorsoft_weblab_get_treatment(GccCxx11String *sret, const void *self,
                               const GccCxx11String *weblab,
                               const GccCxx11String *fallback)
    asm("_ZNK4ksdk13weblabmanager12WeblabClient12getTreatmentERKNSt7__cxx1112basic_stringIcSt11char_traitsIcESaIcEEES9_");

extern "C" GccCxx11String *
colorsoft_weblab_get_treatment(GccCxx11String *sret, const void *self,
                               const GccCxx11String *weblab,
                               const GccCxx11String *fallback) {
    static const auto orig =
        reinterpret_cast<WeblabTreatmentFn>(dlsym(RTLD_NEXT, kSymGetTreatment));
    if (shouldForceWeblabT1(weblab)) {
        if (orig) {
            GccCxx11String ignored{};
            ignored.ptr = ignored.local_buf;
            ignored.len = 0;
            ignored.local_buf[0] = '\0';
            orig(&ignored, self, weblab, fallback);
            disposeTempCxxString(&ignored);
        }
        writeSsoT1(sret);
        return sret;
    }
    if (orig) {
        return orig(sret, self, weblab, fallback);
    }
    copyFallbackString(sret, fallback);
    return sret;
}

extern "C" __attribute__((visibility("default"))) GccCxx11String *
colorsoft_weblab_get_treatment_no_trigger(GccCxx11String *sret,
                                          const void *self,
                                          const GccCxx11String *weblab,
                                          const GccCxx11String *fallback)
    asm("_ZNK4ksdk13weblabmanager12WeblabClient21getTreatmentNoTriggerERKNSt7__cxx1112basic_stringIcSt11char_traitsIcESaIcEEES9_");

extern "C" GccCxx11String *
colorsoft_weblab_get_treatment_no_trigger(GccCxx11String *sret,
                                          const void *self,
                                          const GccCxx11String *weblab,
                                          const GccCxx11String *fallback) {
    static const auto orig = reinterpret_cast<WeblabTreatmentFn>(
        dlsym(RTLD_NEXT, kSymGetTreatmentNoTrigger));
    if (shouldForceWeblabT1(weblab)) {
        if (orig) {
            GccCxx11String ignored{};
            ignored.ptr = ignored.local_buf;
            ignored.len = 0;
            ignored.local_buf[0] = '\0';
            orig(&ignored, self, weblab, fallback);
            disposeTempCxxString(&ignored);
        }
        writeSsoT1(sret);
        return sret;
    }
    if (orig) {
        return orig(sret, self, weblab, fallback);
    }
    copyFallbackString(sret, fallback);
    return sret;
}

extern "C" __attribute__((visibility("default"))) int
kppmod_init_v2(const kppmod_api_v2 *api, const kppmod_context_v2 *context) {
    if (!api || api->abi != KPPMOD_ABI_V2 || !context ||
        context->abi != KPPMOD_ABI_V2 || !api->log) {
        return EPROTO;
    }
    if (!inKppMainApp()) {
        return 0;
    }
    if (nativeDisabledByKillSwitch()) {
        api->log(context, LOG_INFO,
                 "Colorsoft Pro 2026 native hooks disabled by boot watchdog");
        return 0;
    }
    if (!g_settings.ui2026Enabled) {
        api->log(context, LOG_INFO,
                 "Colorsoft Pro 2026 UI mode disabled by user setting");
        return 0;
    }
    char msg[192];
    std::snprintf(
        msg, sizeof(msg),
        "Colorsoft Pro 2026 Carafe UI active (libraryRearchGates=%u, extraGates=%u)",
        g_patchedLibraryGates.load(std::memory_order_relaxed),
        g_patchedExtraGates.load(std::memory_order_relaxed));
    api->log(context, LOG_INFO, msg);
    return 0;
}
