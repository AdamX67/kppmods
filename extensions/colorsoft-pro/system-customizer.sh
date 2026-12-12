#!/bin/sh
# Colorsoft Power Toolkit helper:
#   scan-wallpapers           -> JSON array of user wallpapers in /mnt/us/wallpapers & /mnt/us/colorsoft-wallpapers
#   install-fonts             -> Copies bundled Kalam-Regular.ttf & Kalam-Bold.ttf to /mnt/us/fonts and runs fc-cache
#   restart-ui [theme] [owner] [greeting 0|1] -> Draws the personalized Kaleido 3 restart screen via eips & restarts KPP UI
#   reboot-device [theme] [owner] [greeting 0|1] -> Draws the personalized reboot screen via eips & reboots Kindle

cmd="${1:-scan-wallpapers}"
HERE=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
theme="${2:-editorial}"
owner="${3:-My Kindle}"
greeting="${4:-1}"
pkg_root="${KPPMOD_PACKAGE_ROOT:-/var/run/eink-sdk/usr/lib/kppmods/extensions/colorsoft-pro}"

esc() {
  printf '%s' "$1" | tr '\r\n\t' '   ' | sed 's/\\/\\\\/g; s/"/\\"/g'
}

# Short plain-text string for `eips` (strips quotes/backslashes, caps length).
eips_safe() {
  printf '%s' "$1" | tr -d '"\\' | cut -c1-"${2:-32}"
}

# "Good morning" style greeting line for the on-device splash, matching the
# in-app splash overlay.
greeting_line() {
  [ "$greeting" = "1" ] || return 0
  hour=$(date +%H 2>/dev/null || echo 12)
  case "$hour" in
    0[0-4]*) lead="Still up reading" ;;
    0[5-9]*|1[01]*) lead="Good morning" ;;
    1[2-6]*) lead="Good afternoon" ;;
    1[7-9]*|2[01]*) lead="Good evening" ;;
    *) lead="Happy late-night reading" ;;
  esac
  printf '%s, %s.' "$lead" "$(eips_safe "$owner" 20)"
}

today_label() {
  date '+%A, %B %-d' 2>/dev/null || date '+%B %d' 2>/dev/null || echo "Kindle"
}

draw_restart_banner() {
  mode_label="$1"
  style_id="$2"

  if command -v eips >/dev/null 2>&1; then
    # Full screen flash clear so zero ghosting remains during restart
    eips -c >/dev/null 2>&1 || true
    eips -f -c >/dev/null 2>&1 || true

    # Custom user splash PNG override if dropped in /mnt/us/wallpapers/restart.png
    for splash in \
      "/mnt/us/wallpapers/restart.png" \
      "/mnt/us/colorsoft-wallpapers/restart.png"
    do
      if [ -f "$splash" ]; then
        eips -g "$splash" >/dev/null 2>&1 && return 0
      fi
    done

    if [ "$greeting" = "1" ]; then
      hello=$(greeting_line)
    else
      hello=""
    fi
    today=$(today_label)

    case "$style_id" in
      kyoto|cyber)
        eips 6 6  "  ${hello}                              " >/dev/null 2>&1 || true
        eips 6 7  "  ${today}                              " >/dev/null 2>&1 || true
        eips 6 8  "========================================" >/dev/null 2>&1 || true
        eips 6 10 "      KINDLE COLORSOFT  //  KYOTO       " >/dev/null 2>&1 || true
        eips 6 12 "========================================" >/dev/null 2>&1 || true
        eips 6 16 "   ${mode_label}                        " >/dev/null 2>&1 || true
        eips 6 19 "   Kaleido 3 CFA + Font Engine Syncing  " >/dev/null 2>&1 || true
        eips 6 22 "   [################........]  68%      " >/dev/null 2>&1 || true
        ;;
      minimal)
        eips 8 10 "${hello}                                " >/dev/null 2>&1 || true
        eips 8 12 "Kindle Colorsoft                        " >/dev/null 2>&1 || true
        eips 8 15 "${mode_label}                           " >/dev/null 2>&1 || true
        eips 8 18 "Please wait a moment...                 " >/dev/null 2>&1 || true
        ;;
      *)
        eips 5 5  "  ${hello}                              " >/dev/null 2>&1 || true
        eips 5 6  "  ${today}                              " >/dev/null 2>&1 || true
        eips 5 7  "+--------------------------------------+" >/dev/null 2>&1 || true
        eips 5 9  "|     COLORSOFT PRO · EDITION          |" >/dev/null 2>&1 || true
        eips 5 11 "+--------------------------------------+" >/dev/null 2>&1 || true
        eips 5 15 "  ${mode_label}                         " >/dev/null 2>&1 || true
        eips 5 18 "  Applying UI Font, Wallpaper & Theme   " >/dev/null 2>&1 || true
        eips 5 21 "  [####################....]  Ready     " >/dev/null 2>&1 || true
        eips 5 25 "  Firmware 5.20.3 · Storefront-Free UI " >/dev/null 2>&1 || true
        ;;
    esac
  fi
}

case "$cmd" in
  install-fonts)
    mkdir -p /mnt/us/fonts /mnt/us/wallpapers 2>/dev/null || true
    if [ -d "$pkg_root/assets/fonts" ]; then
      cp -f "$pkg_root/assets/fonts/"*.ttf /mnt/us/fonts/ 2>/dev/null || true
    fi
    if command -v fc-cache >/dev/null 2>&1; then
      fc-cache -f /mnt/us/fonts >/dev/null 2>&1 || true
    fi
    printf '{"installed":true,"fontDir":"/mnt/us/fonts"}\n'
    exit 0
    ;;

  scan-wallpapers)
    mkdir -p /mnt/us/wallpapers 2>/dev/null || true
    printf '['
    first=1
    for dir in /mnt/us/wallpapers /mnt/us/colorsoft-wallpapers /mnt/us/screensaver; do
      [ -d "$dir" ] || continue
      for img in "$dir"/*.png "$dir"/*.jpg "$dir"/*.jpeg; do
        [ -f "$img" ] || continue
        base=$(basename "$img")
        [ "$base" = "restart.png" ] && continue
        stem="${base%.*}"
        if [ "$first" -eq 0 ]; then
          printf ','
        fi
        first=0
        printf '{"id":"custom:%s","label":"%s","uri":"file://%s"}' \
          "$(esc "$img")" "$(esc "$stem")" "$(esc "$img")"
      done
    done
    printf ']\n'
    exit 0
    ;;

  restart-ui)
    mkdir -p /mnt/us/fonts 2>/dev/null || true
    # Declare a deliberate restart so the crash watchdog does not mistake the
    # process swap for a failure and roll itself back mid-restart.
    if [ -f "${HERE}/watchdog.sh" ]; then
      /bin/sh "${HERE}/watchdog.sh" grace 240 >/dev/null 2>&1 || true
    fi
    if [ -d "$pkg_root/assets/fonts" ]; then
      cp -f "$pkg_root/assets/fonts/"*.ttf /mnt/us/fonts/ 2>/dev/null || true
    fi
    (
      sleep 1
      draw_restart_banner "Restarting Kindle UI (Fast Reload)..." "$theme"
      reload_ok=0
      if [ -x /var/local/kppmods/current/bin/kppmod ]; then
        /var/local/kppmods/current/bin/kppmod reload >/dev/null 2>&1 && reload_ok=1
      elif [ -x /var/run/eink-sdk/usr/bin/kppmods-start ]; then
        /bin/sh /mnt/us/.eink-sdk/control/run /var/run/eink-sdk/usr/bin/kppmods-start >/dev/null 2>&1 && reload_ok=1
      fi
      # `kppmod reload` only swaps the runtime; it does not guarantee that a
      # fresh KPPMainApp appears, so fall through to Upstart when it did not.
      if [ "$reload_ok" -ne 1 ]; then
        /sbin/initctl restart kppmainapp >/dev/null 2>&1 && reload_ok=1
      fi

      # The stock UI must always come back: wait for KPPMainApp, and if the
      # graceful reload never produced a process, fall back to the plain Upstart
      # restart and finally to a framework restart so the splash is never left
      # covering a dead UI.
      waited=0
      while [ "$waited" -lt 25 ]; do
        pidof KPPMainApp >/dev/null 2>&1 && break
        sleep 1
        waited=$((waited + 1))
      done
      if ! pidof KPPMainApp >/dev/null 2>&1; then
        /sbin/initctl restart kppmainapp >/dev/null 2>&1 || true
        sleep 3
      fi
      if ! pidof KPPMainApp >/dev/null 2>&1; then
        # Last resort: restore the stock UI, then reboot the device cleanly.
        # `restart framework` is deliberately never used: a half-started cvm
        # leaves the Kindle on the tree logo with no way to reach the UI.
        [ -f "${HERE}/enable-2026-ui.sh" ] &&
          /bin/sh "${HERE}/enable-2026-ui.sh" disable >/dev/null 2>&1 || true
        sync
        eips -c >/dev/null 2>&1 || true
        /sbin/reboot >/dev/null 2>&1 || reboot >/dev/null 2>&1 || true
        exit 0
      fi
      # Clear any leftover splash so the user never sees a frozen restart screen.
      eips -c >/dev/null 2>&1 || true
    ) >/dev/null 2>&1 &
    printf '{"restarting":"ui"}\n'
    exit 0
    ;;

  reboot-device)
    if [ -f "${HERE}/watchdog.sh" ]; then
      /bin/sh "${HERE}/watchdog.sh" grace 240 >/dev/null 2>&1 || true
    fi
    (
      sleep 1
      draw_restart_banner "Rebooting Kindle Colorsoft..." "$theme"
      sync
      /sbin/reboot >/dev/null 2>&1 || reboot >/dev/null 2>&1 || true
    ) >/dev/null 2>&1 &
    printf '{"restarting":"device"}\n'
    exit 0
    ;;
esac

printf '{"ok":true}\n'
exit 0
