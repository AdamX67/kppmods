# Colorsoft Pro (1.7.4) — Kindle Colorsoft Firmware 5.20.3 (`kindlehf`)

## Included Artifacts

1. **`kppmods-colorsoft-pro_1.7.4_kindlehf.ipk`** *(Recommended — Includes 2026 Carafe UI Enabler!)*
   Full `opkg` package containing:
   - **2026 Carafe Kindle UI Enabler (`libkppmods-colorsoft-carafe.so` + `enable-2026-ui.sh` + `libkppmods-colorsoft-qsd.so`)**: Unlocks Amazon's server-gated 2026 Carafe Left Navigation Sidebar, Swipe-Up Task Switcher, Jump Back In / Recently Added Home cards, Library Genres & Tags, and Personal Doc cover thumbnails on firmware `5.20.3`.
   - **Colorsoft Vivid & Kalam Typography (`libkppmods-colorsoft-pro.so` + `main.js`)**: System-wide `Kalam` UI font, custom stock Home wallpapers, custom Kaleido 3 restart splash, and Vivid UI overrides.
2. **`kppmods-colorsoft-pro-ui-only_1.7.4_kindlehf.ipk`** *(Safe UI-Only Fallback)*
   Standalone `opkg` package with the Default Kindle UI React Native font switcher, Stock Home Wallpapers, Custom Restart Screen, and Vivid UI Quick Settings — with **zero native `LD_PRELOAD` / C++ hooks**.
3. **`colorsoft-pro_1.7.4_full-kindlehf-bundle.tar.gz`** & **`colorsoft-pro_1.7.4_ui-only-bundle.tar.gz`**
   Direct extension directory tarballs for manual SFTP/USB extraction into `/mnt/us/.eink-sdk/usr/lib/kppmods/extensions/`.

## Installing or Upgrading on Kindle via SSH (`[root@kindle us]#`)

```sh
curl -L -o /mnt/us/kppmods-colorsoft-pro_1.7.4_kindlehf.ipk https://raw.githubusercontent.com/AdamX67/kppmods/arena/44cebdc4-kppmods/releases/colorsoft-pro/kppmods-colorsoft-pro_1.7.4_kindlehf.ipk
rm -f /var/local/kppmods/state/data/colorsoft-pro.json /mnt/us/.eink-sdk/var/lib/kppmods/data/colorsoft-pro.json
/bin/sh /mnt/us/.eink-sdk/control/run opkg install --force-reinstall /mnt/us/kppmods-colorsoft-pro_1.7.4_kindlehf.ipk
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

## Kindle Stuck on the "Tree" Boot Screen (read this first)

If the device shows the boy-under-the-tree image and never reaches Home, **no
part of this package can run** — not the Toolkit, not `recover.sh`, not the
watchdog. Recovery has to come from your computer. The full procedure is in
**`RECOVERY-STUCK-BOOT.md`** next to this file; the short version:

1. Charge on a **wall charger** for 45-60 minutes, then hold **power 40 s**.
2. Connect by USB. If the storage appears, create an **empty** file named
   `DO_FACTORY_RESTORE` in the **top level** (same level as `documents`, no
   `.txt` extension), eject, and restart. This clears every `/var/local` file
   this package writes and returns the device to stock 5.20.3.
3. If your computer never sees it, reinstall the exact model firmware `.bin`
   from the top level of the storage.
4. If USB never enumerates at all, it is no longer a software problem: try other
   cables and computers, then contact Amazon.

1.7.4 changes the design so this cannot happen again: the native hooks
**disable themselves** after a start that never reaches the UI, and the marker
that does it is a plain file on the USB-visible partition
(`/mnt/us/colorsoft-pro/native-disabled`) — delete it over USB, or use
**Startup Safety → Native Hooks retry**, to try again.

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
