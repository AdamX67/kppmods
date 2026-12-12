#!/bin/sh
# Colorsoft Pro boot watchdog.
#
# KPPMainApp can abort during startup (for example when a native preload or an
# enhancer trips over a firmware change). Upstart then relaunches it, it aborts
# again, and the device shows the Amazon "Application error" dialog until you
# manually restart it. This watchdog watches the first N seconds of every KPP
# start and, after repeated failures, disables the risky parts (the 2026 Carafe
# native preload first, then the 2026 flags) so the stock UI comes back on its
# own.
#
# Usage:
#   watchdog.sh arm            install/re-arm the watchdog (idempotent)
#   watchdog.sh disarm         remove it (leaves flags untouched)
#   watchdog.sh run            blocking loop; normally started detached
#   watchdog.sh status         print current state as JSON
#
# Tunables (env or config file):
#   KPP_WATCHDOG_FAILS   consecutive crashes before acting   (default 2)
#   KPP_WATCHDOG_WINDOW  seconds a start counts as successful (default 90)
#   KPP_WATCHDOG_ARMED   "0" disables arming entirely
#   KPP_WATCHDOG_ROOT    sandbox root for tests (no effect on device)

set -u

HERE=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT="${KPP_WATCHDOG_ROOT:-}"
VAR="${ROOT}/var/local"
STATE_DIR="${VAR}/kppmods"
STATE="${STATE_DIR}/watchdog.state"
LOG="${ROOT}/var/log/kppmods-watchdog.log"
BOOT_FAILS="${VAR}/colorsoft-pro/boot-fails"
KILL_SWITCH="${VAR}/colorsoft-pro/native-disabled"
GRACE="${ROOT}/var/run/colorsoft-pro-watchdog.grace"
ARMED="${ROOT}/var/run/colorsoft-pro-watchdog.armed"
PIDFILE="${ROOT}/var/run/colorsoft-pro-watchdog.pid"
LOCK="${ROOT}/var/run/colorsoft-pro-watchdog.lock"

FAILS_BEFORE_ACT="${KPP_WATCHDOG_FAILS:-}"
SUCCESS_WINDOW="${KPP_WATCHDOG_WINDOW:-}"
SETTINGS_MIRROR="${ROOT}/mnt/us/colorsoft-pro-2026-settings.json"

# Pull the user's watchdog preferences out of the settings mirror when the
# caller did not pass explicit values.
setting_int() {
  key="$1"
  fallback="$2"
  [ -f "$SETTINGS_MIRROR" ] || {
    echo "$fallback"
    return 0
  }
  value=$(grep -o "\"$key\"[[:space:]]*:[[:space:]]*[0-9]*" "$SETTINGS_MIRROR" 2>/dev/null |
    head -1 | grep -o '[0-9]*$')
  case "$value" in
    '' | *[!0-9]*) echo "$fallback" ;;
    *) echo "$value" ;;
  esac
}

[ -n "$FAILS_BEFORE_ACT" ] || FAILS_BEFORE_ACT=$(setting_int watchdogCrashThreshold 2)
[ -n "$SUCCESS_WINDOW" ] || SUCCESS_WINDOW=90

log() {
  mkdir -p "$(dirname "$LOG")" 2>/dev/null || true
  printf '%s %s\n' "$(date '+%Y-%m-%d %H:%M:%S' 2>/dev/null || echo '-')" "$*" \
    >>"$LOG" 2>/dev/null || true
}

json_status() {
  fails=0
  [ -f "$STATE" ] && fails=$(cat "$STATE" 2>/dev/null || echo 0)
  case "$fails" in
    '' | *[!0-9]*) fails=0 ;;
  esac
  armed=0
  [ -f "$ARMED" ] && armed=1
  graced=0
  grace_active >/dev/null 2>&1 && graced=1
  printf '{"armed":%s,"consecutiveFailures":%s,"threshold":%s,"windowSeconds":%s,"grace":%s}\n' \
    "$armed" "$fails" "$FAILS_BEFORE_ACT" "$SUCCESS_WINDOW" "$graced"
}

kpp_pid() {
  pid=$(pidof KPPMainApp 2>/dev/null || true)
  if [ -z "$pid" ]; then
    pid=$(pgrep -f '/app/bin/KPPMainApp' 2>/dev/null | head -1 || true)
  fi
  printf '%s' "$pid"
}

uptime_of() {
  pid="$1"
  [ -n "$pid" ] && [ -r "/proc/$pid/stat" ] || {
    echo 0
    return 0
  }
  start=$(awk '{print $22}' "/proc/$pid/stat" 2>/dev/null || echo 0)
  hz=$(getconf CLK_TCK 2>/dev/null || echo 100)
  now=$(cut -d. -f1 /proc/uptime 2>/dev/null || echo 0)
  echo $((now - start / hz))
}

# Disable the 2026 native preload but keep the flags: this is the smallest step
# that stops a crashing Carafe patch while preserving everything else.
step_down_native() {
  if [ -f "${VAR}/kppmods/state/data/colorsoft-pro.json" ]; then
    log "watchdog: marking ui2026NativeDisabled"
  fi
  mkdir -p "$BOOT_FAILS" "$(dirname "$KILL_SWITCH")" 2>/dev/null || true
  : >"${BOOT_FAILS}/native-disabled" 2>/dev/null || true
  # Kill switch honoured by colorsoft_carafe.cpp (constructor + weblab hooks).
  : >"$KILL_SWITCH" 2>/dev/null || true
}

# Full rollback: restore original /var/local flags so the stock UI is untouched.
step_down_flags() {
  log "watchdog: rolling back 2026 UI flags"
  for script in \
    "${HERE}/enable-2026-ui.sh" \
    "/var/run/eink-sdk/usr/lib/kppmods/extensions/colorsoft-pro/enable-2026-ui.sh" \
    "/var/local/kppmods/current/lib/kppmods/extensions/colorsoft-pro/enable-2026-ui.sh"; do
    [ -f "$script" ] || continue
    /bin/sh "$script" disable >/dev/null 2>&1 && break
  done
  mkdir -p "$BOOT_FAILS" 2>/dev/null || true
  : >"${BOOT_FAILS}/flags-restored" 2>/dev/null || true
  # Drop the quickstepd preload too (it is applied per start, so a plain
  # restart returns to the stock gesture daemon).
  if [ -x /sbin/initctl ]; then
    /sbin/initctl restart quickstepd >/dev/null 2>&1 || true
  fi
}

# Called by the diagnostics UI: pretend one KPP start failed, so the escalation
# path can be verified without crashing a real device.
simulate_failure() {
  record_failure
  json_status
}

# A deliberate UI restart (kppmod reload, "Restart UI", firmware update) looks
# exactly like a crash from the outside: the process disappears and comes back.
# While this marker exists a disappearing process is expected, so the watchdog
# must not count it and must never roll back mid-restart.
grace_begin() {
  mkdir -p "$(dirname "$GRACE")" 2>/dev/null || true
  seconds="${1:-${KPP_WATCHDOG_GRACE:-240}}"
  case "$seconds" in
    '' | *[!0-9]*) seconds=240 ;;
  esac
  printf '%s' "$(( $(cut -d. -f1 /proc/uptime 2>/dev/null || echo 0) + seconds ))" \
    >"$GRACE" 2>/dev/null || true
  log "watchdog: grace window ${seconds}s (deliberate restart)"
  printf '{"graceSeconds":%s}\n' "$seconds"
}

grace_end() {
  rm -f "$GRACE" 2>/dev/null || true
  printf '{"grace":"cleared"}\n'
}

grace_active() {
  [ -f "$GRACE" ] || return 1
  until=$(cat "$GRACE" 2>/dev/null || echo 0)
  case "$until" in
    '' | *[!0-9]*) return 1 ;;
  esac
  now=$(cut -d. -f1 /proc/uptime 2>/dev/null || echo 0)
  if [ "$now" -lt "$until" ]; then
    return 0
  fi
  rm -f "$GRACE" 2>/dev/null || true
  return 1
}

record_failure() {
  mkdir -p "$STATE_DIR" "$(dirname "$BOOT_FAILS")" 2>/dev/null || true
  fails=0
  [ -f "$STATE" ] && fails=$(cat "$STATE" 2>/dev/null || echo 0)
  case "$fails" in
    '' | *[!0-9]*) fails=0 ;;
  esac
  fails=$((fails + 1))
  printf '%s' "$fails" >"$STATE" 2>/dev/null || true
  log "watchdog: KPP start failed (consecutive=$fails)"

  if [ "$fails" -lt "$FAILS_BEFORE_ACT" ]; then
    return 0
  fi
  if [ "$fails" -eq "$FAILS_BEFORE_ACT" ]; then
    step_down_native
    log "watchdog: disabled native 2026 preload after $fails failures"
    return 0
  fi
  if [ "$fails" -eq $((FAILS_BEFORE_ACT + 1)) ]; then
    step_down_flags
    log "watchdog: restored classic 5.20.3 flags after $fails failures"
    return 0
  fi
  log "watchdog: $fails failures, nothing left to roll back"
}

run_loop() {
  log "watchdog: started (threshold=$FAILS_BEFORE_ACT, window=${SUCCESS_WINDOW}s)"
  last_pid=""
  while [ -f "$ARMED" ]; do
    pid=$(kpp_pid)
    if [ -z "$pid" ]; then
      sleep 2
      continue
    fi
    if [ "$pid" != "$last_pid" ]; then
      # A fresh process: watch it until it survives the startup window.
      deadline=$(( $(cut -d. -f1 /proc/uptime) + SUCCESS_WINDOW ))
      while [ -f "$ARMED" ]; do
        if [ -z "$(kpp_pid)" ]; then
          if grace_active; then
            log "watchdog: KPP restarting inside grace window, not counted"
          else
            record_failure
          fi
          break
        fi
        if [ "$(cut -d. -f1 /proc/uptime)" -ge "$deadline" ]; then
          if [ "$(cat "$STATE" 2>/dev/null || echo 0)" != "0" ]; then
            printf '0' >"$STATE" 2>/dev/null || true
            log "watchdog: KPP started cleanly, counter reset"
          fi
          break
        fi
        sleep 3
      done
      last_pid=$pid
    fi
    sleep 2
  done
  log "watchdog: stopped"
}

setting_bool() {
  key="$1"
  fallback="$2"
  [ -f "$SETTINGS_MIRROR" ] || {
    echo "$fallback"
    return 0
  }
  if grep -Eq "\"$key\"[[:space:]]*:[[:space:]]*false" "$SETTINGS_MIRROR" 2>/dev/null; then
    echo 0
  elif grep -Eq "\"$key\"[[:space:]]*:[[:space:]]*true" "$SETTINGS_MIRROR" 2>/dev/null; then
    echo 1
  else
    echo "$fallback"
  fi
}

arm() {
  if [ "${KPP_WATCHDOG_ARMED:-1}" = "0" ]; then
    printf '{"armed":false,"reason":"disabled by environment"}\n'
    return 0
  fi
  if [ "$(setting_bool watchdogEnabled 1)" = "0" ]; then
    disarm
    printf '{"armed":false,"reason":"disabled in settings"}\n'
    return 0
  fi
  mkdir -p "$(dirname "$ARMED")" "${ROOT}/var/log" "$STATE_DIR" 2>/dev/null || true
  : >"$ARMED"
  if [ ! -f "$STATE" ]; then
    printf '0' >"$STATE" 2>/dev/null || true
  fi
  # Single instance; the loop exits by itself once the arm file disappears.
  if [ -f "$PIDFILE" ] && kill -0 "$(cat "$PIDFILE" 2>/dev/null)" 2>/dev/null; then
    printf '{"armed":true,"alreadyRunning":true}\n'
    return 0
  fi
  if [ -d "$LOCK" ]; then
    rmdir "$LOCK" 2>/dev/null || true
  fi
  if mkdir "$LOCK" 2>/dev/null; then
    (
      /bin/sh "$0" run >/dev/null 2>&1 &
      printf '%s' "$!" >"$PIDFILE"
      sleep 0.2
      rmdir "$LOCK" 2>/dev/null || true
    ) >/dev/null 2>&1
  fi
  printf '{"armed":true}\n'
}

disarm() {
  rm -f "$ARMED" "$PIDFILE" 2>/dev/null || true
  printf '{"armed":false}\n'
}

case "${1:-status}" in
  arm) arm ;;
  disarm) disarm ;;
  run) run_loop ;;
  status) json_status ;;
  grace)
    shift
    grace_begin "${1:-}"
    ;;
  ungrace) grace_end ;;
  simulate-failure) simulate_failure ;;
  reset)
    printf '0' >"$STATE" 2>/dev/null || true
    json_status
    ;;
  *)
    echo "usage: $0 {arm|disarm|run|status|reset|simulate-failure|grace [SECONDS]|ungrace}" >&2
    exit 2
    ;;
esac
