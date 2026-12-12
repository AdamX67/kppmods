#!/bin/sh
# Colorsoft Pro emergency recovery.
#
# Run this over SSH when Kindle firmware 5.20.3 keeps showing the Amazon
# "Application error" dialog and you have to restart manually. It stops the
# restart loop with the least invasive step first and reports what it did.
#
# Usage (on the Kindle, as root):
#   sh /mnt/us/kppmods-recover.sh            full recovery, classic UI back
#   sh /mnt/us/kppmods-recover.sh soft       only disable the 2026 native hooks
#   sh /mnt/us/kppmods-recover.sh report     print diagnostics only, change nothing
#   sh /mnt/us/kppmods-recover.sh restart    diagnose + force the UI back up

set -u

HERE=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
EXT="${KPP_COLORSOFT_EXT:-}"
if [ -z "$EXT" ]; then
  if [ -f "${HERE}/enable-2026-ui.sh" ]; then
    EXT="$HERE"
  elif [ -d "/var/run/eink-sdk/usr/lib/kppmods/extensions/colorsoft-pro" ]; then
    EXT="/var/run/eink-sdk/usr/lib/kppmods/extensions/colorsoft-pro"
  else
    EXT="/var/local/kppmods/current/lib/kppmods/extensions/colorsoft-pro"
  fi
fi
ROOT="${KPP_UI2026_ROOT:-}"

MODE="${1:-full}"
KILL="${ROOT}/var/local/colorsoft-pro/native-disabled"
LOG="${ROOT}/var/log/kppmods-recover.log"

say() {
  printf '%s\n' "$*"
  printf '%s %s\n' "$(date '+%Y-%m-%d %H:%M:%S' 2>/dev/null || echo '-')" "$*" \
    >>"$LOG" 2>/dev/null || true
}

sh_compat() {
  # Prefer the extension copy so recovery still works if the runtime is broken.
  for candidate in "$EXT/enable-2026-ui.sh" \
    "/var/run/eink-sdk/usr/lib/kppmods/extensions/colorsoft-pro/enable-2026-ui.sh"; do
    [ -f "$candidate" ] || continue
    /bin/sh "$candidate" "$@" && return 0
  done
  return 1
}

report() {
  say "== Colorsoft Pro recovery report =="
  say "extension: $EXT"
  if [ -f "$EXT/manifest.json" ]; then
    version=$(sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' \
      "$EXT/manifest.json" | head -1)
    say "version:   ${version:-unknown}"
  else
    say "version:   (extension not found)"
  fi
  for f in ENABLE_KPP_CHROME ENABLE_UX_REFRESH KINDLE_FEATURE_1479342; do
    if [ -f "$ROOT/var/local/$f" ]; then
      say "flag $f = $(cat "$ROOT/var/local/$f" 2>/dev/null)"
    else
      say "flag $f = (missing)"
    fi
  done
  if [ -f "$KILL" ]; then
    say "native hooks: DISABLED (kill switch present)"
  else
    say "native hooks: enabled"
  fi
  if [ -f "$EXT/watchdog.sh" ]; then
    say "watchdog: $(/bin/sh "$EXT/watchdog.sh" status 2>/dev/null)"
  fi
  pid=$(pidof KPPMainApp 2>/dev/null || echo none)
  say "KPPMainApp pid: $pid"
  if [ "$pid" != "none" ] && [ -r "/proc/$pid/maps" ]; then
    if grep -q "colorsoft-carafe" "/proc/$pid/maps" 2>/dev/null; then
      say "carafe preload: LOADED"
    else
      say "carafe preload: not loaded"
    fi
  fi
  say "recent kppmods log lines:"
  (tail -n 20 /var/log/messages 2>/dev/null | grep -a "kppmods" | tail -n 8) || true
}

soft_recover() {
  say "Disabling the 2026 native hooks (flags untouched)…"
  mkdir -p "$(dirname "$KILL")" 2>/dev/null || true
  : >"$KILL" 2>/dev/null || true
  sh_compat disarm-watchdog || true
  if [ -x /sbin/initctl ]; then
    /sbin/initctl restart quickstepd >/dev/null 2>&1 || true
  fi
  restart_ui
  say "Done. The classic 2026 flags are still set, only the RAM patches are off."
}

restart_ui() {
  if [ -x /var/local/kppmods/current/bin/kppmod ]; then
    /var/local/kppmods/current/bin/kppmod reload >/dev/null 2>&1 && return 0
  fi
  /sbin/initctl restart kppmainapp >/dev/null 2>&1 || true
}

full_recover() {
  say "Restoring the stock 5.20.3 UI (flags + native hooks)…"
  sh_compat disable 2>/dev/null || true
  sh_compat disable-and-reload 2>/dev/null || sh_compat reload 2>/dev/null || restart_ui
  say "Classic Kindle UI restored. Re-enable 2026 UI from Colorsoft Toolkit when ready."
}

# A "failed restart" is usually one of three things: the runtime lock is stale,
# KPPMainApp is missing after the reload, or Upstart holds a half-stopped job.
restart_repair() {
  say "== Restart diagnostics =="
  state=$(/sbin/initctl status kppmainapp 2>/dev/null || echo "initctl unavailable")
  say "kppmainapp: $state"
  say "KPPMainApp pid: $(pidof KPPMainApp 2>/dev/null || echo none)"
  say "runtime lock:   $([ -e /var/run/kppmods.lock ] && echo present || echo clear)"

  # 1. Release a watchdog grace window and a stale run lock.
  if [ -f "$EXT/watchdog.sh" ]; then
    /bin/sh "$EXT/watchdog.sh" ungrace >/dev/null 2>&1 || true
  fi
  rm -f /var/run/kppmods.lock 2>/dev/null || true

  # 2. If the job is wedged, force a clean stop then start.
  if /sbin/initctl status kppmainapp 2>/dev/null | grep -q "start/running"; then
    if ! pidof KPPMainApp >/dev/null 2>&1; then
      say "Job reports running but no process exists — restarting."
      /sbin/initctl stop kppmainapp >/dev/null 2>&1 || true
      sleep 2
    fi
  fi
  /sbin/initctl start kppmainapp >/dev/null 2>&1 || \
    /sbin/initctl restart kppmainapp >/dev/null 2>&1 || true

  # 3. Wait for the UI, then fall back to the stock UI if it never appears.
  i=0
  while [ "$i" -lt 20 ]; do
    pidof KPPMainApp >/dev/null 2>&1 && break
    sleep 1
    i=$((i + 1))
  done
  if pidof KPPMainApp >/dev/null 2>&1; then
    say "Kindle UI is back up (pid $(pidof KPPMainApp))."
  else
    say "UI still down — restoring the classic UI, then rebooting cleanly."
    sh_compat disable >/dev/null 2>&1 || true
    sync
    eips -c >/dev/null 2>&1 || true
    # A framework restart is the one action that can leave cvm half-started and
    # strand the device on the tree logo. A full reboot always recovers.
    /sbin/reboot >/dev/null 2>&1 || reboot >/dev/null 2>&1 || true
    say "Rebooting. The Kindle UI will return on its own."
  fi
}

case "$MODE" in
  restart)
    report
    restart_repair
    ;;
  report)
    report
    ;;
  soft)
    report
    soft_recover
    ;;
  full | *)
    report
    full_recover
    ;;
esac
