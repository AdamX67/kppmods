#!/usr/bin/env python3
"""Build downloadable UI-only and Full (UI + kindlehf native) Colorsoft Pro artifacts."""

import gzip
import hashlib
import io
import json
import os
import shutil
import subprocess
import tarfile
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RELEASE = json.loads((ROOT / "release.json").read_text())


def write_zig_toolchain(tc_root: Path, venv_python: Path) -> None:
    bin_dir = tc_root / "bin"
    bin_dir.mkdir(parents=True, exist_ok=True)
    gxx = bin_dir / "arm-kindlehf-linux-gnueabihf-g++"
    gxx.write_text(
        f"""#!/usr/bin/env python3
import os, sys
args = []
is_link = "-shared" in sys.argv
for a in sys.argv[1:]:
    if a in ("-march=armv7-a", "-mfpu=neon", "-mfloat-abi=hard"):
        continue
    args.append(a)
extra = (
    ["-nodefaultlibs", "-lc", "-lm", "-ldl", "-Wl,-s", "-Wl,--gc-sections"]
    if is_link
    else ["-fno-exceptions", "-fno-rtti", "-ffunction-sections", "-fdata-sections"]
)
os.execv(
    {str(venv_python)!r},
    [
        {str(venv_python)!r},
        "-m",
        "ziglang",
        "c++",
        "-target",
        "arm-linux-gnueabihf.2.19",
        "-mcpu=cortex_a7+neon",
        "-Wno-unused-command-line-argument",
        *extra,
        *args,
    ],
)
"""
    )
    gxx.chmod(0o755)

    ar = bin_dir / "arm-kindlehf-linux-gnueabihf-ar"
    ar.write_text(
        f"""#!/bin/sh
exec "{venv_python}" -m ziglang ar "$@"
"""
    )
    ar.chmod(0o755)

    ranlib = bin_dir / "arm-kindlehf-linux-gnueabihf-ranlib"
    ranlib.write_text("#!/bin/sh\nexit 0\n")
    ranlib.chmod(0o755)


def verify_elf_policy(so_path: Path) -> None:
    policy = RELEASE["targets"]["kindlehf"]["elf_policy"]
    allowed_libs = set(policy["OPKG_FIRMWARE_LIBRARIES"].split())
    # The runtime linker itself is shipped by the firmware and can legitimately
    # appear as NEEDED when TLS/pthread helpers resolve through it.
    for interp in policy.get("OPKG_FIRMWARE_INTERPRETERS", "").split():
        allowed_libs.add(Path(interp).name)
    header = subprocess.run(
        ["readelf", "-h", str(so_path)], capture_output=True, text=True, check=True
    ).stdout
    if "ELF32" not in header or "ARM" not in header or "hard-float ABI" not in header:
        raise RuntimeError(f"{so_path} is not an ARM32 hard-float ELF")

    dynamic = subprocess.run(
        ["readelf", "-d", str(so_path)], capture_output=True, text=True, check=True
    ).stdout
    for line in dynamic.splitlines():
        if "Shared library:" in line:
            lib = line.split("[", 1)[1].split("]", 1)[0]
            if lib not in allowed_libs:
                raise RuntimeError(f"Disallowed shared library dependency: {lib}")


def add_tar_bytes(
    tar: tarfile.TarFile, name: str, data: bytes, mode: int = 0o644
) -> None:
    info = tarfile.TarInfo(name=name)
    info.size = len(data)
    info.mode = mode
    info.uid = 0
    info.gid = 0
    info.uname = "root"
    info.gname = "root"
    info.mtime = 1796464800
    tar.addfile(info, io.BytesIO(data))


def add_tar_dir(tar: tarfile.TarFile, name: str, mode: int = 0o755) -> None:
    info = tarfile.TarInfo(name=name)
    info.type = tarfile.DIRTYPE
    info.size = 0
    info.mode = mode
    info.uid = 0
    info.gid = 0
    info.uname = "root"
    info.gname = "root"
    info.mtime = 1796464800
    tar.addfile(info)


def make_tgz_bytes(populate_fn) -> bytes:
    raw_buf = io.BytesIO()
    with tarfile.open(fileobj=raw_buf, mode="w", format=tarfile.GNU_FORMAT) as tf:
        populate_fn(tf)
    gz_buf = io.BytesIO()
    with gzip.GzipFile(filename="", mode="wb", fileobj=gz_buf, mtime=1796464800) as gz:
        gz.write(raw_buf.getvalue())
    return gz_buf.getvalue()


def build_ipk(
    payload_dir: Path,
    ipk_path: Path,
    package_name: str,
    extension_id: str,
    version: str,
    description: str,
    depends: list[str],
) -> None:
    links_lines = [
        "directory\t-\t/var/run/eink-sdk/usr",
        "directory\t-\t/var/run/eink-sdk/usr/lib",
        "directory\t-\t/var/run/eink-sdk/usr/lib/kppmods",
        "directory\t-\t/var/run/eink-sdk/usr/lib/kppmods/extensions",
        f"directory\t-\t/var/run/eink-sdk/usr/lib/kppmods/extensions/{extension_id}",
    ]
    rel_dirs = sorted(
        {
            p.relative_to(payload_dir).as_posix()
            for p in payload_dir.rglob("*")
            if p.is_dir()
        }
    )
    for rel_d in rel_dirs:
        links_lines.append(
            f"directory\t-\t/var/run/eink-sdk/usr/lib/kppmods/extensions/{extension_id}/{rel_d}"
        )
    rel_files = sorted(
        p.relative_to(payload_dir).as_posix()
        for p in payload_dir.rglob("*")
        if p.is_file()
    )
    installed_bytes = 0
    for rel_f in rel_files:
        installed_bytes += (payload_dir / rel_f).stat().st_size
        src = f"/mnt/us/.eink-sdk/usr/lib/kppmods/extensions/{extension_id}/{rel_f}"
        dst = f"/var/run/eink-sdk/usr/lib/kppmods/extensions/{extension_id}/{rel_f}"
        links_lines.append(f"file\t{src}\t{dst}")

    links_content = ("\n".join(links_lines) + "\n").encode("utf-8")

    def populate_data(tf: tarfile.TarFile) -> None:
        for d in [
            ".",
            "./mnt",
            "./mnt/us",
            "./mnt/us/.eink-sdk",
            "./mnt/us/.eink-sdk/manifests",
            "./mnt/us/.eink-sdk/usr",
            "./mnt/us/.eink-sdk/usr/lib",
            "./mnt/us/.eink-sdk/usr/lib/kppmods",
            "./mnt/us/.eink-sdk/usr/lib/kppmods/extensions",
            f"./mnt/us/.eink-sdk/usr/lib/kppmods/extensions/{extension_id}",
        ]:
            add_tar_dir(tf, d)
        for rel_d in rel_dirs:
            add_tar_dir(
                tf,
                f"./mnt/us/.eink-sdk/usr/lib/kppmods/extensions/{extension_id}/{rel_d}",
            )
        add_tar_bytes(
            tf,
            f"./mnt/us/.eink-sdk/manifests/{package_name}.links",
            links_content,
            0o644,
        )
        for rel_f in rel_files:
            file_path = payload_dir / rel_f
            mode = 0o755 if os.access(file_path, os.X_OK) else 0o644
            add_tar_bytes(
                tf,
                f"./mnt/us/.eink-sdk/usr/lib/kppmods/extensions/{extension_id}/{rel_f}",
                file_path.read_bytes(),
                mode,
            )

    data_tar_gz = make_tgz_bytes(populate_data)

    installed_size = max(51200, ((installed_bytes + 4095) // 4096) * 4096)
    control_text = (
        f"Package: {package_name}\n"
        f"Version: {version}\n"
        f"Architecture: kindlehf\n"
        f"Maintainer: KPP Mods Colorsoft Pro\n"
        f"Section: utils\n"
        f"Priority: optional\n"
        f"Depends: {', '.join(depends)}\n"
        f"License: MIT\n"
        f"Installed-Size: {installed_size}\n"
        f"Description: {description}\n"
    ).encode("utf-8")

    postinst_text = (
        "#!/bin/sh\n"
        "set -e\n"
        "umask 022\n"
        '[ -z "${IPKG_INSTROOT:-}" ] || exit 0\n'
        f'"/mnt/us/.eink-sdk/usr/libexec/eink-sdk-links" apply "/var/run/eink-sdk" "/mnt/us/.eink-sdk/manifests/{package_name}.links"\n'
        "set -eu\n"
        f'if [ -x "/var/run/eink-sdk/usr/lib/kppmods/extensions/{extension_id}/enable-2026-ui.sh" ] && [ -d "/mnt/us/.eink-sdk/usr/lib/kppmods/extensions/{extension_id}/lib" ]; then\n'
        f'  if [ ! -f "/mnt/us/colorsoft-pro-2026-settings.json" ] || ! grep -Eq \'"ui2026Enabled"[[:space:]]*:[[:space:]]*false\' "/mnt/us/colorsoft-pro-2026-settings.json" 2>/dev/null; then\n'
        f'    /bin/sh "/var/run/eink-sdk/usr/lib/kppmods/extensions/{extension_id}/enable-2026-ui.sh" enable >/dev/null 2>&1 || true\n'
        "  fi\n"
        "fi\n\n"
        f'echo "Exit the package manager and run kppmod reload (or kppmods-start) to activate Colorsoft Pro + 2026 Carafe UI on 5.20.3."\n'
        "exit 0\n"
    ).encode("utf-8")

    prerm_text = (
        "#!/bin/sh\n"
        "set -e\n"
        "umask 022\n"
        '[ -z "${IPKG_INSTROOT:-}" ] || exit 0\n'
        'if [ "${1:-}" != "upgrade" ] && [ -x "/var/run/eink-sdk/usr/lib/kppmods/extensions/'
        + extension_id
        + '/enable-2026-ui.sh" ]; then\n'
        f'  /bin/sh "/var/run/eink-sdk/usr/lib/kppmods/extensions/{extension_id}/enable-2026-ui.sh" disable >/dev/null 2>&1 || true\n'
        "fi\n"
        f'"/mnt/us/.eink-sdk/usr/libexec/eink-sdk-links" remove "/var/run/eink-sdk" "/mnt/us/.eink-sdk/manifests/{package_name}.links"\n'
        "exit 0\n"
    ).encode("utf-8")

    postrm_text = (
        "#!/bin/sh\n"
        "set -e\n"
        "umask 022\n"
        '[ -z "${IPKG_INSTROOT:-}" ] || exit 0\n'
        "set -eu\n\n"
        '[ "${1:-}" != upgrade ] || exit 0\n'
        'echo "Exit the package manager and open KPP Mods to apply Colorsoft Pro removal."\n'
        "exit 0\n"
    ).encode("utf-8")

    def populate_control(tf: tarfile.TarFile) -> None:
        add_tar_dir(tf, ".")
        add_tar_bytes(tf, "./control", control_text, 0o644)
        add_tar_bytes(tf, "./postinst", postinst_text, 0o755)
        add_tar_bytes(tf, "./prerm", prerm_text, 0o755)
        add_tar_bytes(tf, "./postrm", postrm_text, 0o755)

    control_tar_gz = make_tgz_bytes(populate_control)

    def populate_outer_ipk(tf: tarfile.TarFile) -> None:
        add_tar_bytes(tf, "./debian-binary", b"2.0\n", 0o644)
        add_tar_bytes(tf, "./data.tar.gz", data_tar_gz, 0o644)
        add_tar_bytes(tf, "./control.tar.gz", control_tar_gz, 0o644)

    ipk_path.parent.mkdir(parents=True, exist_ok=True)
    ipk_path.write_bytes(make_tgz_bytes(populate_outer_ipk))


def build_tar_bundle(payload_dir: Path, tar_path: Path, extension_id: str) -> None:
    def populate(tf: tarfile.TarFile) -> None:
        add_tar_dir(tf, f"./{extension_id}")
        for p in sorted(payload_dir.rglob("*")):
            rel = p.relative_to(payload_dir).as_posix()
            if p.is_dir():
                add_tar_dir(tf, f"./{extension_id}/{rel}")
            elif p.is_file():
                mode = 0o755 if os.access(p, os.X_OK) else 0o644
                add_tar_bytes(tf, f"./{extension_id}/{rel}", p.read_bytes(), mode)

    tar_path.parent.mkdir(parents=True, exist_ok=True)
    tar_path.write_bytes(make_tgz_bytes(populate))


def main() -> None:
    venv_dir = ROOT / ".venv"
    venv_python = venv_dir / "bin/python"
    cmake_bin = venv_dir / "bin/cmake"
    patchelf_bin = venv_dir / "bin/patchelf"

    if not venv_python.exists():
        raise SystemExit("Run inside initialized workspace with .venv available")

    dist_dir = ROOT / "dist"
    if dist_dir.exists():
        shutil.rmtree(dist_dir)
    dist_dir.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(prefix="colorsoft-dist-") as tmp:
        work = Path(tmp)
        tc_root = work / "kindlehf-tc"
        write_zig_toolchain(tc_root, venv_python)

        build_dir = work / "cmake-build"
        install_dir = work / "cmake-install"
        env = dict(os.environ, KPPMODS_TOOLCHAIN_ROOT=str(tc_root))

        subprocess.run(
            [
                str(cmake_bin),
                "-B",
                str(build_dir),
                "-S",
                str(ROOT),
                f"-DCMAKE_TOOLCHAIN_FILE={ROOT / 'cmake/kindlehf.cmake'}",
                f"-DCMAKE_AR={tc_root / 'bin/arm-kindlehf-linux-gnueabihf-ar'}",
                f"-DCMAKE_RANLIB={tc_root / 'bin/arm-kindlehf-linux-gnueabihf-ranlib'}",
                "-DCMAKE_BUILD_TYPE=Release",
                f"-DCMAKE_INSTALL_PREFIX={install_dir}",
                "-DKPPMODS_ARCHITECTURE=kindlehf",
                "-DKPPMODS_BUILD_UI=ON",
                "-DKPPMODS_EXCLUDE_EXTENSIONS=status-items",
            ],
            env=env,
            check=True,
        )
        subprocess.run(
            [
                str(cmake_bin),
                "--build",
                str(build_dir),
                "--target",
                "kppmods-extension-colorsoft-pro",
                "--parallel",
                "4",
            ],
            env=env,
            check=True,
        )
        subprocess.run(
            [
                str(cmake_bin),
                "--install",
                str(build_dir),
                "--component",
                "extension-colorsoft-pro",
            ],
            env=env,
            check=True,
        )

        full_staged = install_dir / "usr/lib/kppmods/extensions/colorsoft-pro"
        # Clean uncompiled JSX/JS local modules that esbuild already bundled into main.js
        for extra_src in ("VividTools.jsx", "palette.js", "carafe2026.js"):
            p = full_staged / extra_src
            if p.exists():
                p.unlink()

        so_files = sorted((full_staged / "lib").glob("*.so"))
        if len(so_files) < 3:
            raise RuntimeError(f"Expected 3 native .so modules in {full_staged / 'lib'}, got {so_files}")
        for so_file in so_files:
            if patchelf_bin.exists():
                subprocess.run(
                    [
                        str(patchelf_bin),
                        "--set-rpath",
                        "/var/run/eink-sdk/usr/lib:/var/run/eink-sdk/lib",
                        str(so_file),
                    ],
                    check=True,
                )
            verify_elf_policy(so_file)
        primary_so = full_staged / "lib/libkppmods-colorsoft-pro.so"
        carafe_so = full_staged / "lib/libkppmods-colorsoft-carafe.so"
        qsd_so = full_staged / "lib/libkppmods-colorsoft-qsd.so"

        manifest = json.loads((full_staged / "manifest.json").read_text())
        version = manifest["version"]
        depends = ["kppmods"]

        # 1. Full UI + Native 5.20.3 kindlehf IPK & bundle
        full_ipk = dist_dir / f"kppmods-colorsoft-pro_{version}_kindlehf.ipk"
        full_bundle = dist_dir / f"colorsoft-pro_{version}_full-kindlehf-bundle.tar.gz"
        build_ipk(
            payload_dir=full_staged,
            ipk_path=full_ipk,
            package_name="kppmods-colorsoft-pro",
            extension_id="colorsoft-pro",
            version=version,
            description=(
                "Colorsoft Pro (Full UI + Firmware 5.20.3 kindlehf Native Hooks) "
                "for Kindle Colorsoft"
            ),
            depends=depends,
        )
        build_tar_bundle(full_staged, full_bundle, "colorsoft-pro")

        # 2. Standalone UI-only safe fallback IPK & bundle (strips native preload/module)
        ui_only_staged = work / "ui-only-staged"
        shutil.copytree(
            full_staged, ui_only_staged, ignore=shutil.ignore_patterns("lib")
        )
        ui_manifest = json.loads((ui_only_staged / "manifest.json").read_text())
        ui_manifest.pop("native", None)
        ui_manifest.pop("modules", None)
        # The UI-only fallback ships no native Carafe enabler, so the 2026 flag
        # toggles/actions would only half-unlock the UI. Disable them by default.
        if isinstance(ui_manifest.get("settings"), dict):
            ui_manifest["settings"]["ui2026Enabled"] = False
        for action in ("enable-2026-ui", "disable-2026-ui"):
            ui_manifest.get("actions", {}).pop(action, None)
        ui_manifest["description"] = (
            "Colorsoft Pro (Standalone UI-Only Safe Fallback for Firmware 5.20.3) "
            "— Default Kindle UI Font Switcher, Stock Home Wallpapers & Custom Restart."
        )
        (ui_only_staged / "manifest.json").write_text(
            json.dumps(ui_manifest, indent=2) + "\n"
        )

        ui_ipk = dist_dir / f"kppmods-colorsoft-pro-ui-only_{version}_kindlehf.ipk"
        ui_bundle = dist_dir / f"colorsoft-pro_{version}_ui-only-bundle.tar.gz"
        build_ipk(
            payload_dir=ui_only_staged,
            ipk_path=ui_ipk,
            package_name="kppmods-colorsoft-pro",
            extension_id="colorsoft-pro",
            version=version,
            description=(
                "Colorsoft Pro (UI-Only Safe Fallback for Firmware 5.20.3) "
                "for Kindle Colorsoft"
            ),
            depends=depends,
        )
        build_tar_bundle(ui_only_staged, ui_bundle, "colorsoft-pro")

        # Also copy the standalone compiled main.js and kindlehf .so files for quick inspection/SSH push
        shutil.copy2(full_staged / "main.js", dist_dir / "colorsoft-pro-ui.bundle.js")
        shutil.copy2(primary_so, dist_dir / "libkppmods-colorsoft-pro.so")
        shutil.copy2(carafe_so, dist_dir / "libkppmods-colorsoft-carafe.so")
        shutil.copy2(qsd_so, dist_dir / "libkppmods-colorsoft-qsd.so")

        # Generate SHA256SUMS and Android -> Kindle SFTP/USB transfer guide
        artifacts = [
            full_ipk,
            ui_ipk,
            full_bundle,
            ui_bundle,
            dist_dir / "colorsoft-pro-ui.bundle.js",
            dist_dir / "libkppmods-colorsoft-pro.so",
            dist_dir / "libkppmods-colorsoft-carafe.so",
            dist_dir / "libkppmods-colorsoft-qsd.so",
        ]
        checksum_lines = []
        for item in artifacts:
            digest = hashlib.sha256(item.read_bytes()).hexdigest()
            checksum_lines.append(f"{digest}  {item.name}")
        (dist_dir / "SHA256SUMS.txt").write_text("\n".join(checksum_lines) + "\n")

        (dist_dir / "INSTALL-5.20.3.md").write_text(
            f"""# Colorsoft Pro ({version}) — Kindle Colorsoft Firmware 5.20.3 (`kindlehf`)

## Included Artifacts

1. **`{full_ipk.name}`** *(Recommended — Includes 2026 Carafe UI Enabler!)*
   Full `opkg` package containing:
   - **2026 Carafe Kindle UI Enabler (`libkppmods-colorsoft-carafe.so` + `enable-2026-ui.sh` + `libkppmods-colorsoft-qsd.so`)**: Unlocks Amazon's server-gated 2026 Carafe Left Navigation Sidebar, Swipe-Up Task Switcher, Jump Back In / Recently Added Home cards, Library Genres & Tags, and Personal Doc cover thumbnails on firmware `5.20.3`.
   - **Colorsoft Vivid & Kalam Typography (`libkppmods-colorsoft-pro.so` + `main.js`)**: System-wide `Kalam` UI font, custom stock Home wallpapers, custom Kaleido 3 restart splash, and Vivid UI overrides.
2. **`{ui_ipk.name}`** *(Safe UI-Only Fallback)*
   Standalone `opkg` package with the Default Kindle UI React Native font switcher, Stock Home Wallpapers, Custom Restart Screen, and Vivid UI Quick Settings — with **zero native `LD_PRELOAD` / C++ hooks**.
3. **`{full_bundle.name}`** & **`{ui_bundle.name}`**
   Direct extension directory tarballs for manual SFTP/USB extraction into `/mnt/us/.eink-sdk/usr/lib/kppmods/extensions/`.

## Installing or Upgrading on Kindle via SSH (`[root@kindle us]#`)

```sh
curl -L -o /mnt/us/{full_ipk.name} https://raw.githubusercontent.com/AdamX67/kppmods/arena/44cebdc4-kppmods/releases/colorsoft-pro/{full_ipk.name}
rm -f /var/local/kppmods/state/data/colorsoft-pro.json /mnt/us/.eink-sdk/var/lib/kppmods/data/colorsoft-pro.json
/bin/sh /mnt/us/.eink-sdk/control/run opkg install --force-reinstall /mnt/us/{full_ipk.name}
/var/local/kppmods/current/bin/kppmod reload
```

Within ~4 seconds `KPPMainApp` reloads into **Amazon's newest 2026 Carafe UI** (left navigation sidebar, Jump Back In Home cards, Library Genres/Tags, and Kalam typography), and ~45 seconds later `quickstepd` automatically activates **Swipe-Up to Exit / Hold for Task Switcher**!

To switch back to the classic Kindle UI at any time, toggle **Newest 2026 Kindle UI** off in **Colorsoft Power Toolkit** (or **Settings → Extensions → Colorsoft Pro**) or run:
```sh
/bin/sh /var/run/eink-sdk/usr/lib/kppmods/extensions/colorsoft-pro/enable-2026-ui.sh disable-and-reload
```

## What's New in 1.7.4 — Safe Mode (no more permanent stuck boot)

**If your Kindle is currently stuck on the tree logo, this build cannot install
itself — read `RECOVERY-STUCK-BOOT.md` first.** 1.7.4 exists so it can never
happen to you again.

- **`restart framework` is gone from every code path.** Stopping and starting
  the Java framework mid-boot can leave `cvm` half-initialized, which presents
  as a permanent tree screen with no way back in. All "the UI will not come
  back" paths now restore the classic UI, `sync`, and issue a real reboot.
- **The native hooks disable themselves after one failed start.** The 2026
  Carafe preload runs inside `KPPMainApp` before the UI is drawn, so it is the
  only code that can rescue a device that never reaches the Home screen. It now
  keeps a boot marker on `/mnt/us` (survives power cycles) and, if the previous
  start never reached JS activation, skips the in-memory patches and writes
  `/mnt/us/colorsoft-pro/native-disabled` — the device boots the stock UI by
  itself, with the 2026 flags still honoured.
- **One file to undo it, reachable over USB.** `/mnt/us/colorsoft-pro/native-disabled`
  is on the partition your computer mounts. Delete it, or use **Startup Safety →
  Native Hooks retry** in the Toolkit, and the native path is retried on the
  next restart.
- **A deliberate restart is never mistaken for a failed boot** — the watchdog's
  grace marker suppresses the safe-mode trigger.

## What's New in 1.7.3 — Restarts That Actually Restart

- **Deliberate restarts are no longer treated as crashes.** Tapping
  *Restart UI* / *Reboot Kindle* now opens a watchdog grace window, so the
  rollback can never fire in the middle of a restart and leave you staring at
  a half-drawn UI.
- **The splash can no longer trap you.** If the Kindle UI does not come back
  within a few seconds, the restart walks a fallback ladder
  (`kppmod reload` → `initctl restart kppmainapp` → stock UI + framework
  restart) and clears a stuck splash with `eips -c`. The restart overlay also
  self-dismisses after 90 seconds instead of covering a dead screen.
- **New `Repair Restart` button** (Toolkit → *Restart & Power*) runs
  `recover.sh restart`: it releases a stale runtime lock, un-wedges the Upstart
  job, brings `KPPMainApp` back and falls back to the classic UI if it cannot.
  From SSH: `recover.sh restart`.
- **Native hooks only touch `KPPMainApp`.** The Carafe preload is also loaded
  into `JunoStatusBarDriver`; it now verifies its target process before reading
  settings or patching, and applies the ELF load bias when it resolves symbols
  instead of refusing to run.
- **No more infinite waits.** `runCommand` / `captureCommand` in the runtime
  now have hard timeouts with process-group `SIGKILL`, so a wedged daemon can
  no longer hang a reload.

## What's New in 1.7.1

- **Collection Escape Fix** — collections and book collections get a one-tap
  **Back** button and keep the Carafe sidebar visible, so you can never get
  stuck inside a collection again (toggle: Toolkit → *2026 Carafe UI* →
  *Collection Escape Fix*).
- **Redesigned top drawer** — the Quick Settings pull-down is now a grouped
  two-page sheet (Controls / Colorsoft Toolkit) with larger tiles, a live
  status line, drag handle and Done control.
- **More personal restart screen** — shows a time-of-day greeting with your
  name, the live clock and today's date plus a Kaleido 3 footer imprinted on
  the splash (Toolkit → *Restart & Power* → *Personalize your restart screen*).
- **Reorganized Toolkit & Settings** — the Toolkit has chapter chips
  (Live UI / 2026 Carafe / Restart & Power) with Home · Library · Settings
  always one tap away, and the Colorsoft settings page is grouped into
  Toolkit · 2026 Carafe UI · Typography & Home · Restart Screen ·
  Color & Calibration.

## If Kindle Shows "Application error" (Crash Recovery)

1.7.2 adds a **boot watchdog** that fixes this automatically: it watches the
first 90 seconds of every `KPPMainApp` start and, after two failed starts,
disables the 2026 native hooks; after a third it restores the classic 5.20.3
flags — so the stock UI comes back on its own instead of needing a manual
restart.

If you are still on an older build, run this once over SSH:

```sh
# Recover now (restores the classic UI and stops the restart loop)
/bin/sh /var/run/eink-sdk/usr/lib/kppmods/extensions/colorsoft-pro/recover.sh

# Only turn the 2026 native hooks off, keeping the flags
/bin/sh /var/run/eink-sdk/usr/lib/kppmods/extensions/colorsoft-pro/recover.sh soft

# Just print diagnostics (flags, kill switch, watchdog state, loaded preloads)
/bin/sh /var/run/eink-sdk/usr/lib/kppmods/extensions/colorsoft-pro/recover.sh report

# UI never came back after a restart? Diagnose and force it up
/bin/sh /var/run/eink-sdk/usr/lib/kppmods/extensions/colorsoft-pro/recover.sh restart
```

Then in **Colorsoft Toolkit → Startup Safety** press **Reset Counter** and
**Native On** to retry. The watchdog also lives at
`/var/log/kppmods-watchdog.log`, and its kill switch is the file
`/var/local/colorsoft-pro/native-disabled` (deleting it re-enables the native
hooks).

## Verifying the Install

```sh
# 1. Are the local Carafe weblab/feature files in place?
/bin/sh /var/run/eink-sdk/usr/lib/kppmods/extensions/colorsoft-pro/enable-2026-ui.sh status
# -> enabled

# 2. Are the patched weblabs active inside KPPMainApp?
cat /proc/$(pidof KPPMainApp)/maps | grep libkppmods-colorsoft
# -> ... /var/run/eink-sdk/usr/lib/kppmods/extensions/colorsoft-pro/lib/libkppmods-colorsoft-carafe.so

# 3. Is the swipe-up Task Switcher shim loaded in quickstepd?
cat /proc/$(pidof quickstepd)/maps | grep libkppmods-colorsoft-qsd
# -> ... libkppmods-colorsoft-qsd.so

# 4. Roll back to the exact stock 5.20.3 UI
/bin/sh /var/run/eink-sdk/usr/lib/kppmods/extensions/colorsoft-pro/enable-2026-ui.sh disable-and-reload
```

Flags that are enabled are restored from `/mnt/us/kppmods-2026-ui-backup/`
(created on first enable) so disabling returns the device to the exact
pre-install state — deleting the package (`opkg remove kppmods-colorsoft-pro`)
also restores the backup automatically.
"""
        )

    # Also mirror artifacts into releases/colorsoft-pro so downloadable packages
    # persist across workspace snapshots where `dist/` may be ignored.
    mirror_dir = ROOT / "releases" / "colorsoft-pro"
    if mirror_dir.exists():
        shutil.rmtree(mirror_dir)
    shutil.copytree(dist_dir, mirror_dir, ignore=shutil.ignore_patterns("*.bundle.js"))

    for item in sorted(dist_dir.iterdir()):
        print(f"{item.name:52s} {item.stat().st_size:>9d} bytes")


if __name__ == "__main__":
    main()
