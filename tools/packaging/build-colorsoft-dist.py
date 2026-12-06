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
    allowed_libs = set(
        RELEASE["targets"]["kindlehf"]["elf_policy"]["OPKG_FIRMWARE_LIBRARIES"].split()
    )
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
        "set -eu\n\n"
        f'echo "Exit the package manager and open KPP Mods (or run /var/run/eink-sdk/usr/bin/kppmods-start {extension_id}) to activate Colorsoft Pro on 5.20.3."\n'
        "exit 0\n"
    ).encode("utf-8")

    prerm_text = (
        "#!/bin/sh\n"
        "set -e\n"
        "umask 022\n"
        '[ -z "${IPKG_INSTROOT:-}" ] || exit 0\n'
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
        # Clean uncompiled JSX local modules that esbuild already bundled into main.js
        for extra_src in ("VividTools.jsx", "palette.js"):
            p = full_staged / extra_src
            if p.exists():
                p.unlink()

        so_file = full_staged / "lib/libkppmods-colorsoft-pro.so"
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

        # Also copy the standalone compiled main.js and kindlehf .so for quick inspection/SSH push
        shutil.copy2(full_staged / "main.js", dist_dir / "colorsoft-pro-ui.bundle.js")
        shutil.copy2(so_file, dist_dir / "libkppmods-colorsoft-pro.so")

        # Generate SHA256SUMS and Android -> Kindle SFTP/USB transfer guide
        artifacts = [
            full_ipk,
            ui_ipk,
            full_bundle,
            ui_bundle,
            dist_dir / "colorsoft-pro-ui.bundle.js",
            dist_dir / "libkppmods-colorsoft-pro.so",
        ]
        checksum_lines = []
        for item in artifacts:
            digest = hashlib.sha256(item.read_bytes()).hexdigest()
            checksum_lines.append(f"{digest}  {item.name}")
        (dist_dir / "SHA256SUMS.txt").write_text("\n".join(checksum_lines) + "\n")

        (dist_dir / "INSTALL-5.20.3.md").write_text(
            f"""# Colorsoft Pro ({version}) — Kindle Colorsoft Firmware 5.20.3 (`kindlehf`)

## Included Artifacts

1. **`{full_ipk.name}`** *(Recommended)*
   Full `opkg` package containing compiled Hermes/ES5 React UI (`main.js`), bundled `Kalam` TTF fonts, Kaleido 3 SVG wallpapers & restart art, and the `armhf` (`kindlehf`) C++ native Pango/Cairo rendering plugin (`libkppmods-colorsoft-pro.so`) for `KPPMainApp` + `JunoStatusBarDriver`.
2. **`{ui_ipk.name}`** *(Safe UI-Only Fallback)*
   Standalone `opkg` package with the Default Kindle UI React Native font switcher, Stock Home Wallpapers, Custom Restart Screen, and Vivid UI Quick Settings — with **zero native `LD_PRELOAD` / C++ hooks**.
3. **`{full_bundle.name}`** & **`{ui_bundle.name}`**
   Direct extension directory tarballs for manual SFTP/USB extraction into `/mnt/us/.eink-sdk/usr/lib/kppmods/extensions/`.
4. **`colorsoft-pro-ui.bundle.js`** & **`libkppmods-colorsoft-pro.so`**
   Individual compiled artifacts for quick inspection or `dev-device.py` live hot-reload.

## Installing or Upgrading on Kindle via SSH (`[root@kindle us]#`)

```sh
curl -L -o /mnt/us/{full_ipk.name} https://raw.githubusercontent.com/AdamX67/kppmods/arena/44cebdc4-kppmods/releases/colorsoft-pro/{full_ipk.name}
rm -f /var/local/kppmods/state/data/colorsoft-pro.json /mnt/us/.eink-sdk/var/lib/kppmods/data/colorsoft-pro.json
/bin/sh /mnt/us/.eink-sdk/control/run opkg install --force-reinstall /mnt/us/{full_ipk.name}
/bin/sh /mnt/us/.eink-sdk/control/run /var/run/eink-sdk/usr/bin/kppmods-start
```

Open your **default Kindle Home or Library** — the entire stock Kindle UI and top Status Bar render in **Kalam** automatically, with **Quick Settings → Kalam UI Font / Colorsoft Toolkit / Fast Restart** available via a top-down swipe anywhere.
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
