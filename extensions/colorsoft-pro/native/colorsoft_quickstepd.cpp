// Post-ready RAM-only UX-refresh flag shim for `/usr/bin/quickstepd`.
// Serves "T1" in memory when `quickstepd` reads `/var/local/ENABLE_UX_REFRESH`
// or the Carafe feature files at startup so swipe-up to exit and swipe-and-hold
// Task Switcher gestures activate cleanly without modal startup races.

#include <dlfcn.h>
#include <fcntl.h>
#include <stdarg.h>
#include <sys/stat.h>
#include <sys/syscall.h>
#include <unistd.h>

#include <cstdint>
#include <cstdio>
#include <cstring>

namespace {

bool isCarafeFlagPath(const char *path) noexcept {
    if (!path || std::strncmp(path, "/var/local/", 11) != 0) {
        return false;
    }
    const char *name = path + 11;
    return std::strstr(name, "ENABLE_UX_REFRESH") != nullptr ||
           std::strstr(name, "ENABLE_KPP_CHROME") != nullptr ||
           std::strstr(name, "KINDLE_FEATURE_1479342") != nullptr ||
           std::strstr(name, "KINDLE_FEATURE_1454098") != nullptr;
}

template <typename Fn> Fn nextSym(const char *name) noexcept {
    return reinterpret_cast<Fn>(dlsym(RTLD_NEXT, name));
}

int createFakeFlagFd() noexcept {
    int fd = -1;
#ifdef __NR_memfd_create
    fd = static_cast<int>(syscall(__NR_memfd_create, "kppmods-ux-refresh", 1u));
#endif
    if (fd < 0) {
        int pipefd[2] = {-1, -1};
        if (pipe(pipefd) != 0) {
            return -1;
        }
        if (write(pipefd[1], "T1", 2) != 2) {
            close(pipefd[0]);
            close(pipefd[1]);
            return -1;
        }
        close(pipefd[1]);
        fcntl(pipefd[0], F_SETFD, FD_CLOEXEC);
        return pipefd[0];
    }
    if (write(fd, "T1", 2) != 2 || lseek(fd, 0, SEEK_SET) != 0) {
        close(fd);
        return -1;
    }
    return fd;
}

int extractOpenMode(int flags, va_list args) noexcept {
#ifdef O_TMPFILE
    const bool needsMode = (flags & O_CREAT) != 0 || (flags & O_TMPFILE) == O_TMPFILE;
#else
    const bool needsMode = (flags & O_CREAT) != 0;
#endif
    return needsMode ? va_arg(args, int) : 0;
}

} // namespace

extern "C" __attribute__((visibility("default"))) int open(const char *path,
                                                           int flags, ...) {
    va_list args;
    va_start(args, flags);
    const int mode = extractOpenMode(flags, args);
    va_end(args);
    if (isCarafeFlagPath(path) && !(flags & (O_WRONLY | O_RDWR | O_CREAT))) {
        return createFakeFlagFd();
    }
    static const auto real = nextSym<int (*)(const char *, int, ...)>("open");
    return real ? real(path, flags, mode) : -1;
}

extern "C" __attribute__((visibility("default"))) int open64(const char *path,
                                                             int flags, ...) {
    va_list args;
    va_start(args, flags);
    const int mode = extractOpenMode(flags, args);
    va_end(args);
    if (isCarafeFlagPath(path) && !(flags & (O_WRONLY | O_RDWR | O_CREAT))) {
        return createFakeFlagFd();
    }
    static const auto real = nextSym<int (*)(const char *, int, ...)>("open64");
    return real ? real(path, flags, mode) : -1;
}

extern "C" __attribute__((visibility("default"))) int
openat(int dirfd, const char *path, int flags, ...) {
    va_list args;
    va_start(args, flags);
    const int mode = extractOpenMode(flags, args);
    va_end(args);
    if (isCarafeFlagPath(path) && !(flags & (O_WRONLY | O_RDWR | O_CREAT))) {
        return createFakeFlagFd();
    }
    static const auto real =
        nextSym<int (*)(int, const char *, int, ...)>("openat");
    return real ? real(dirfd, path, flags, mode) : -1;
}

extern "C" __attribute__((visibility("default"))) int
openat64(int dirfd, const char *path, int flags, ...) {
    va_list args;
    va_start(args, flags);
    const int mode = extractOpenMode(flags, args);
    va_end(args);
    if (isCarafeFlagPath(path) && !(flags & (O_WRONLY | O_RDWR | O_CREAT))) {
        return createFakeFlagFd();
    }
    static const auto real =
        nextSym<int (*)(int, const char *, int, ...)>("openat64");
    return real ? real(dirfd, path, flags, mode) : -1;
}

extern "C" __attribute__((visibility("default"))) FILE *
fopen(const char *path, const char *mode) {
    if (isCarafeFlagPath(path) && mode &&
        std::strpbrk(mode, "wa+") == nullptr) {
        const int fd = createFakeFlagFd();
        return fd >= 0 ? fdopen(fd, mode) : nullptr;
    }
    static const auto real =
        nextSym<FILE *(*)(const char *, const char *)>("fopen");
    return real ? real(path, mode) : nullptr;
}

extern "C" __attribute__((visibility("default"))) int access(const char *path,
                                                             int mode) {
    if (isCarafeFlagPath(path)) {
        return 0;
    }
    static const auto real = nextSym<int (*)(const char *, int)>("access");
    return real ? real(path, mode) : -1;
}

extern "C" __attribute__((visibility("default"))) int
faccessat(int dirfd, const char *path, int mode, int flags) {
    if (isCarafeFlagPath(path)) {
        return 0;
    }
    static const auto real =
        nextSym<int (*)(int, const char *, int, int)>("faccessat");
    return real ? real(dirfd, path, mode, flags) : -1;
}

extern "C" __attribute__((visibility("default"))) int
stat(const char *path, struct stat *info) {
    if (isCarafeFlagPath(path)) {
        std::memset(info, 0, sizeof(*info));
        info->st_mode = S_IFREG | 0644;
        info->st_nlink = 1;
        info->st_size = 2;
        return 0;
    }
    static const auto real =
        nextSym<int (*)(const char *, struct stat *)>("stat");
    return real ? real(path, info) : -1;
}

extern "C" __attribute__((visibility("default"))) int
lstat(const char *path, struct stat *info) {
    if (isCarafeFlagPath(path)) {
        std::memset(info, 0, sizeof(*info));
        info->st_mode = S_IFREG | 0644;
        info->st_nlink = 1;
        info->st_size = 2;
        return 0;
    }
    static const auto real =
        nextSym<int (*)(const char *, struct stat *)>("lstat");
    return real ? real(path, info) : -1;
}

extern "C" __attribute__((visibility("default"))) int
stat64(const char *path, struct stat64 *info) {
    if (isCarafeFlagPath(path)) {
        std::memset(info, 0, sizeof(*info));
        info->st_mode = S_IFREG | 0644;
        info->st_nlink = 1;
        info->st_size = 2;
        return 0;
    }
    static const auto real =
        nextSym<int (*)(const char *, struct stat64 *)>("stat64");
    return real ? real(path, info) : -1;
}

extern "C" __attribute__((visibility("default"))) int
lstat64(const char *path, struct stat64 *info) {
    if (isCarafeFlagPath(path)) {
        std::memset(info, 0, sizeof(*info));
        info->st_mode = S_IFREG | 0644;
        info->st_nlink = 1;
        info->st_size = 2;
        return 0;
    }
    static const auto real =
        nextSym<int (*)(const char *, struct stat64 *)>("lstat64");
    return real ? real(path, info) : -1;
}
