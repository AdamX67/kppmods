# Colorsoft Pro (1.0.0) — Kindle Colorsoft Firmware 5.20.3 (`kindlehf`)

## Included Artifacts

1. **`kppmods-colorsoft-pro_1.0.0_kindlehf.ipk`** _(Recommended)_
   Full `opkg` package containing compiled Hermes/ES5 React UI (`main.js`), Kaleido 3 SVG assets, flash-refresh script, and the `armhf` (`kindlehf`) C++ native rendering plugin (`libkppmods-colorsoft-pro.so`).
2. **`kppmods-colorsoft-pro-ui-only_1.0.0_kindlehf.ipk`** _(Safe UI-Only Fallback)_
   Standalone `opkg` package with the exact same UI features (ColorShelf, Vivid UI Quick Settings, Highlight Palette Presets, Calibration Strip) and **zero native `LD_PRELOAD` / C++ hooks**.
3. **`colorsoft-pro_1.0.0_full-kindlehf-bundle.tar.gz`** & **`colorsoft-pro_1.0.0_ui-only-bundle.tar.gz`**
   Direct extension directory tarballs for manual SFTP/USB extraction into `/mnt/us/.eink-sdk/usr/lib/kppmods/extensions/`.
4. **`colorsoft-pro-ui.bundle.js`** & **`libkppmods-colorsoft-pro.so`**
   Individual compiled artifacts for quick inspection or `dev-device.py` live hot-reload.

## Installing from Android via SFTP / SSH

1. Transfer `kppmods-colorsoft-pro_1.0.0_kindlehf.ipk` (or `kppmods-colorsoft-pro-ui-only_1.0.0_kindlehf.ipk`) to `/mnt/us/` on your Kindle Colorsoft.
2. Over SSH (`root@<kindle-ip>`):
   ```sh
   /var/run/eink-sdk/bin/opkg install /mnt/us/kppmods-colorsoft-pro_1.0.0_kindlehf.ipk
   /var/run/eink-sdk/usr/bin/kppmods-start colorsoft-pro
   ```
3. Open **Settings → Extensions** (or KPP Mods) to verify **Colorsoft Pro** is enabled, then tap the **ColorShelf** tab in the navigation bar or pull down **Quick Settings → Colorsoft Vivid UI**.
