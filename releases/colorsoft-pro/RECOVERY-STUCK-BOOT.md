# Colorsoft Pro (1.7.4) — Rescue: Kindle stuck on the "tree" boot screen

You are seeing the boy-under-the-tree image and it never goes away. The device
never reaches the point where it draws the UI, so **nothing inside Colorsoft Pro
can run** — no Toolkit, no `recover.sh`, no watchdog. Recovery happens from your
computer.

Work through these in order. **Stop as soon as one works.** A Colorsoft shows a
thin progress bar under the tree image while booting. A bar that fills and then
freezes or loops means the firmware is starting and something it loads is
failing. A tree with **no bar at all** usually means battery or bootloader,
not software.

## Before anything: rule out power

1. Plug into a **wall charger** — not a computer port, which often delivers
   ~500 mA and cannot revive a deeply discharged cell.
2. Leave it **45-60 minutes**, screen unchanged.
3. With the cable still connected, hold **power for a full 40 seconds**. Count
   it; do not release at 20. The screen may flicker or flash — that is the
   display doing a refresh cycle, and it is a good sign.
4. Release, wait 5 seconds, press power once.

## Step 1 — What does your computer see?

Connect it and wait up to 60 seconds. The Colorsoft is an **MTP** device: no
drive letter on Windows, and the Finder will not mount it on macOS (use
**OpenMTP** or Android File Transfer).

| What you see | Meaning | Go to |
| --- | --- | --- |
| Nothing, no charging light | Battery or hardware | Step 5 |
| A "Kindle" device in Explorer / OpenMTP | Storage is exporting — best case | Step 2 |
| Device appears briefly during boot | Short export window | Step 3 |
| Only an unknown/serial USB device | Bootloader stuck | Step 5 |

## Step 2 — `DO_FACTORY_RESTORE` (try first)

Everything this package writes to `/var/local`:

```
/var/local/ENABLE_KPP_CHROME
/var/local/ENABLE_UX_REFRESH
/var/local/KINDLE_FEATURE_1479342
/var/local/kft/field_test_toggles/*
/var/local/colorsoft-pro/native-disabled
```

`DO_FACTORY_RESTORE` resets the user partition, which clears every one of those
and returns the device to stock 5.20.3 behaviour — while keeping your books.

1. Open the Kindle storage on your computer.
2. In the **top level** — the same level as `documents`, not inside a folder —
   create a new **empty** file named exactly `DO_FACTORY_RESTORE`, with no
   extension. Windows will try to add `.txt`; make sure it does not. From a
   command prompt: `type nul > DO_FACTORY_RESTORE`
3. Safely eject and unplug.
4. Hold **power ~10 seconds** to restart.

The device boots to out-of-box setup: you re-register and the library
re-downloads. That is the expected cost, and far cheaper than a brick.

> If your goal is just a working device, **stop here.**

## Step 3 — The device only appears briefly

Prepare everything **before** plugging in, then act on the first sighting.

1. Have the empty `DO_FACTORY_RESTORE` file ready on your desktop.
2. Plug in and start a 40-second hold.
3. The moment the storage appears, copy the file to the top level.
4. Eject immediately.
5. Restart.

Only do this with the **empty** file. A partially copied firmware `.bin` will
be rejected, or worse.

## Step 4 — Reinstall stock firmware

1. Get the **exact** firmware for your model from a firmware archive
   (KindleModShelf or `ftvdb.com`). Amazon does not publish Colorsoft tethered
   files. **Wrong model = hard brick.** Colorsoft is `kindlehf`.
2. You cannot downgrade below 5.18.1 on this hardware.
3. Copy the `.bin` to the **top level** of the storage. Use a **data** USB
   cable — charge-only cables are the most common cause of "my computer cannot
   see it".
4. Eject, unplug, restart. The bootloader flashes it with a progress bar.

A "could not be updated" error means a truncated copy or a model mismatch:
delete, re-copy, retry.

## Step 5 — Nothing is seen over USB

This is no longer a Colorsoft Pro problem and no script can help.

- **Try 3 cables and 2 computers.** This resolves a surprising share of
  "completely dead" reports.
- **Charge 24 hours** on a wall charger, then repeat Step 1.
- **Amazon support.** A device that shows nothing usually gets a replacement or
  refurbished unit, even out of warranty.
- Hardware-level recovery (i.MX SDP / fastboot) exists for older Kindles, but
  the Colorsoft is a different SoC and there is **no public verified procedure**
  for it. Do not follow Paperwhite instructions.

## If you get a shell — one command undoes everything

```sh
# Restore original /var/local flags, drop the kill switch, disarm the watchdog
/bin/sh /var/run/eink-sdk/usr/lib/kppmods/extensions/colorsoft-pro/recover.sh full

# Or, if the extension directory is gone:
rm -f /var/local/ENABLE_KPP_CHROME /var/local/ENABLE_UX_REFRESH \
      /var/local/KINDLE_FEATURE_1479342 /var/local/ENABLE_LIBRARY_GENRES
rm -rf /var/local/kft/field_test_toggles
touch /var/local/colorsoft-pro/native-disabled
shutdown -r now
```

The originals were backed up to `/mnt/us/kppmods-2026-ui-backup/` on first
enable, and that folder survives the reset above.

## Why this happened, and what changed

Nothing in this package runs before the UI is drawn, so it cannot hang the
bootloader. What it *can* do is leave `/var/local` in a state 5.20.3 startup does
not tolerate — exactly what `DO_FACTORY_RESTORE` clears.

One path was genuinely reckless and is gone: the "last resort" fallback in the
restart ladder called `restart framework`. Stopping and starting the Java
framework mid-boot can leave `cvm` half-initialized, which presents as a
permanent tree screen. As of 1.7.4:

- no restart path ever touches `framework`; a stuck UI escalates to a **full,
  synced reboot** instead;
- the native hooks **disable themselves** after a start that never reaches the
  UI, using a marker on the USB-visible partition
  (`/mnt/us/colorsoft-pro/native-disabled`) that you can delete over USB;
- a deliberate restart is never mistaken for a failed boot (watchdog grace
  marker).

Until you are on 1.7.4: **do not tap any restart button on a device that is
mid-boot.**
