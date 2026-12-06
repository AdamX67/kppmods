# Colorsoft Pro (1.6.1) — Kindle Colorsoft Firmware 5.20.3 (`kindlehf`)

## Included Artifacts

1. **`kppmods-colorsoft-pro_1.6.1_kindlehf.ipk`** _(Recommended)_
   Full `opkg` package containing compiled Hermes/ES5 React UI (`main.js`), bundled `Kalam` TTF fonts, Kaleido 3 SVG wallpapers & restart art, and the `armhf` (`kindlehf`) C++ native Pango/Cairo rendering plugin (`libkppmods-colorsoft-pro.so`) for `KPPMainApp` + `JunoStatusBarDriver`.
2. **`kppmods-colorsoft-pro-ui-only_1.6.1_kindlehf.ipk`** _(Safe UI-Only Fallback)_
   Standalone `opkg` package with the Default Kindle UI React Native font switcher, Stock Home Wallpapers, Custom Restart Screen, and Vivid UI Quick Settings — with **zero native `LD_PRELOAD` / C++ hooks**.
3. **`colorsoft-pro_1.6.1_full-kindlehf-bundle.tar.gz`** & **`colorsoft-pro_1.6.1_ui-only-bundle.tar.gz`**
   Direct extension directory tarballs for manual SFTP/USB extraction into `/mnt/us/.eink-sdk/usr/lib/kppmods/extensions/`.
4. **`colorsoft-pro-ui.bundle.js`** & **`libkppmods-colorsoft-pro.so`**
   Individual compiled artifacts for quick inspection or `dev-device.py` live hot-reload.

## Installing or Upgrading on Kindle via SSH (`[root@kindle us]#`)

```sh
curl -L -o /mnt/us/kppmods-colorsoft-pro_1.6.1_kindlehf.ipk https://raw.githubusercontent.com/AdamX67/kppmods/arena/44cebdc4-kppmods/releases/colorsoft-pro/kppmods-colorsoft-pro_1.6.1_kindlehf.ipk
rm -f /var/local/kppmods/state/data/colorsoft-pro.json /mnt/us/.eink-sdk/var/lib/kppmods/data/colorsoft-pro.json
/bin/sh /mnt/us/.eink-sdk/control/run opkg install --force-reinstall /mnt/us/kppmods-colorsoft-pro_1.6.1_kindlehf.ipk
/bin/sh /mnt/us/.eink-sdk/control/run /var/run/eink-sdk/usr/bin/kppmods-start
```

Open your **default Kindle Home or Library** — the entire stock Kindle UI and top Status Bar render in **Kalam** automatically, with **Quick Settings → Kalam UI Font / Colorsoft Toolkit / Fast Restart** available via a top-down swipe anywhere.
