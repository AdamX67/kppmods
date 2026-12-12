# Colorsoft Pro (1.7.1) — Kindle Colorsoft Firmware 5.20.3 (`kindlehf`)

## Included Artifacts

1. **`kppmods-colorsoft-pro_1.7.1_kindlehf.ipk`** *(Recommended — Includes 2026 Carafe UI Enabler!)*
   Full `opkg` package containing:
   - **2026 Carafe Kindle UI Enabler (`libkppmods-colorsoft-carafe.so` + `enable-2026-ui.sh` + `libkppmods-colorsoft-qsd.so`)**: Unlocks Amazon's server-gated 2026 Carafe Left Navigation Sidebar, Swipe-Up Task Switcher, Jump Back In / Recently Added Home cards, Library Genres & Tags, and Personal Doc cover thumbnails on firmware `5.20.3`.
   - **Colorsoft Vivid & Kalam Typography (`libkppmods-colorsoft-pro.so` + `main.js`)**: System-wide `Kalam` UI font, custom stock Home wallpapers, custom Kaleido 3 restart splash, and Vivid UI overrides.
2. **`kppmods-colorsoft-pro-ui-only_1.7.1_kindlehf.ipk`** *(Safe UI-Only Fallback)*
   Standalone `opkg` package with the Default Kindle UI React Native font switcher, Stock Home Wallpapers, Custom Restart Screen, and Vivid UI Quick Settings — with **zero native `LD_PRELOAD` / C++ hooks**.
3. **`colorsoft-pro_1.7.1_full-kindlehf-bundle.tar.gz`** & **`colorsoft-pro_1.7.1_ui-only-bundle.tar.gz`**
   Direct extension directory tarballs for manual SFTP/USB extraction into `/mnt/us/.eink-sdk/usr/lib/kppmods/extensions/`.

## Installing or Upgrading on Kindle via SSH (`[root@kindle us]#`)

```sh
curl -L -o /mnt/us/kppmods-colorsoft-pro_1.7.1_kindlehf.ipk https://raw.githubusercontent.com/AdamX67/kppmods/arena/44cebdc4-kppmods/releases/colorsoft-pro/kppmods-colorsoft-pro_1.7.1_kindlehf.ipk
rm -f /var/local/kppmods/state/data/colorsoft-pro.json /mnt/us/.eink-sdk/var/lib/kppmods/data/colorsoft-pro.json
/bin/sh /mnt/us/.eink-sdk/control/run opkg install --force-reinstall /mnt/us/kppmods-colorsoft-pro_1.7.1_kindlehf.ipk
/var/local/kppmods/current/bin/kppmod reload
```

Within ~4 seconds `KPPMainApp` reloads into **Amazon's newest 2026 Carafe UI** (left navigation sidebar, Jump Back In Home cards, Library Genres/Tags, and Kalam typography), and ~45 seconds later `quickstepd` automatically activates **Swipe-Up to Exit / Hold for Task Switcher**!

To switch back to the classic Kindle UI at any time, toggle **Newest 2026 Kindle UI** off in **Colorsoft Power Toolkit** (or **Settings → Extensions → Colorsoft Pro**) or run:
```sh
/bin/sh /var/run/eink-sdk/usr/lib/kppmods/extensions/colorsoft-pro/enable-2026-ui.sh disable-and-reload
```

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
