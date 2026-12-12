#!/bin/sh
# Enable, inspect, or cleanly restore Amazon's newest 2026 Carafe UI flags & KFT
# feature files on Kindle firmware 5.20.3 (Colorsoft / Paperwhite / Scribe / 11th Gen).
#
# Local Weblab override files expected by KPPMainAppV2 (`carafe` group):
#   /var/local/ENABLE_KPP_CHROME      -> "T1"  (KINDLE_FEATURE_1454098)
#   /var/local/ENABLE_UX_REFRESH      -> "T1"  (KINDLE_FEATURE_1386484 / 1458395)
#   /var/local/KINDLE_FEATURE_1479342 -> "T1"  (KPP 2026 UI rollout gate)
#
# Optional 2026 UI KFT / local files synced from settings:
#   /var/local/ENABLE_LIBRARY_GENRES
#   /var/local/kft/field_test_toggles/{LibraryGenres,PDOC_THUMBNAILS,BrowseByWidget,
#                                      OpenDictionaryFromInfocard,LinkPreviewSnippet}
#
# Original file contents + uid/gid/mode metadata are backed up to
# /mnt/us/kppmods-2026-ui-backup/ so disabling restores exact stock state.

set -eu

HERE=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT="${KPP_UI2026_ROOT:-}"
VAR="${ROOT}/var/local"
KFT_DIR="${VAR}/kft/field_test_toggles"
BACKUP="${ROOT}/mnt/us/kppmods-2026-ui-backup"
SETTINGS_MIRROR="${ROOT}/mnt/us/colorsoft-pro-2026-settings.json"
CARAFE_FILES="ENABLE_KPP_CHROME ENABLE_UX_REFRESH KINDLE_FEATURE_1479342"
KFT_MANAGED="LibraryGenres PDOC_THUMBNAILS BrowseByWidget OpenDictionaryFromInfocard LinkPreviewSnippet"
FLAG_MODE="664"

group_exists() {
  grep -q "^$1:" /etc/group 2>/dev/null
}

group_gid() {
  awk -F: -v group="$1" '$1 == group { print $3; exit }' /etc/group 2>/dev/null
}

FLAG_GROUP="javausers"
if ! group_exists "$FLAG_GROUP" && group_exists javauser; then
  FLAG_GROUP="javauser"
fi
FLAG_OWNER="framework:${FLAG_GROUP}"

WATCHDOG="${HERE}/watchdog.sh"

# Native crash kill switch: presence means colorsoft_carafe.cpp keeps hands off.
KILL_SWITCH="${VAR}/colorsoft-pro/native-disabled"

watchdog_cmd() {
  [ -f "$WATCHDOG" ] || return 0
  [ -x /bin/sh ] || return 0
  /bin/sh "$WATCHDOG" "$@" >/dev/null 2>&1 || true
}

find_kppmod_bin() {
  for candidate in \
    /var/local/kppmods/current/bin/kppmod \
    /var/run/eink-sdk/usr/bin/kppmod \
    /mnt/us/.eink-sdk/usr/bin/kppmod \
    "$(command -v kppmod 2>/dev/null || true)" \
    /usr/bin/kppmod; do
    if [ -n "$candidate" ] && [ -x "$candidate" ]; then
      printf '%s' "$candidate"
      return 0
    fi
  done
  return 1
}

record_backup() {
  name="$1"
  if [ -e "${VAR}/${name}" ]; then
    cp "${VAR}/${name}" "${BACKUP}/${name}.tmp"
    mv -f "${BACKUP}/${name}.tmp" "${BACKUP}/${name}"
    stat -c '%u %g %a' "${VAR}/${name}" >"${BACKUP}/${name}.meta" 2>/dev/null || echo "0 0 664" >"${BACKUP}/${name}.meta"
    : >"${BACKUP}/${name}.saved"
  else
    : >"${BACKUP}/${name}.absent"
    uid=$(id -u framework 2>/dev/null || echo 0)
    gid=$(group_gid "$FLAG_GROUP")
    [ -n "$gid" ] || gid=0
    echo "$uid $gid $FLAG_MODE" >"${BACKUP}/${name}.meta"
  fi
}

write_t1_flag() {
  name="$1"
  path="${VAR}/${name}"
  mkdir -p "$VAR"
  if [ -e "$path" ]; then
    printf '%s' 'T1' >"$path"
  else
    printf '%s' 'T1' >"$path"
    chmod "$FLAG_MODE" "$path" 2>/dev/null || true
    chown "$FLAG_OWNER" "$path" 2>/dev/null || true
  fi
}

restore_meta() {
  name="$1"
  meta="${BACKUP}/${name}.meta"
  [ -f "$meta" ] || return 0
  uid=$(cut -d' ' -f1 "$meta")
  gid=$(cut -d' ' -f2 "$meta")
  mode=$(cut -d' ' -f3 "$meta")
  if [ -n "$uid" ] && [ -n "$gid" ]; then
    chown "${uid}:${gid}" "${VAR}/${name}" 2>/dev/null || true
  fi
  if [ -n "$mode" ]; then
    chmod "$mode" "${VAR}/${name}" 2>/dev/null || true
  fi
}

json_has_true() {
  key="$1"
  file="$2"
  [ -f "$file" ] || return 1
  grep -Eq "\"${key}\"[[:space:]]*:[[:space:]]*true" "$file" 2>/dev/null
}

sync_optional_files() {
  enabled_2026=1
  if [ -f "$SETTINGS_MIRROR" ] && grep -Eq '"ui2026Enabled"[[:space:]]*:[[:space:]]*false' "$SETTINGS_MIRROR" 2>/dev/null; then
    enabled_2026=0
  fi

  if [ "$enabled_2026" -eq 0 ]; then
    rm -f "${VAR}/ENABLE_LIBRARY_GENRES"
    for t in $KFT_MANAGED; do
      rm -f "${KFT_DIR}/${t}"
    done
    return 0
  fi

  mkdir -p "$KFT_DIR"

  # Library Genres & Tags
  if [ ! -f "$SETTINGS_MIRROR" ] || json_has_true "ui2026Genres" "$SETTINGS_MIRROR"; then
    : >"${VAR}/ENABLE_LIBRARY_GENRES"
    chmod "$FLAG_MODE" "${VAR}/ENABLE_LIBRARY_GENRES" 2>/dev/null || true
    chown "$FLAG_OWNER" "${VAR}/ENABLE_LIBRARY_GENRES" 2>/dev/null || true
    : >"${KFT_DIR}/LibraryGenres"
  else
    rm -f "${VAR}/ENABLE_LIBRARY_GENRES" "${KFT_DIR}/LibraryGenres"
  fi

  # Personal document cover thumbnails + 2026 Browse-by / LinkPreview / Dictionary helpers
  if [ ! -f "$SETTINGS_MIRROR" ] || json_has_true "ui2026PdocCovers" "$SETTINGS_MIRROR"; then
    : >"${KFT_DIR}/PDOC_THUMBNAILS"
    : >"${KFT_DIR}/BrowseByWidget"
    : >"${KFT_DIR}/OpenDictionaryFromInfocard"
    : >"${KFT_DIR}/LinkPreviewSnippet"
  else
    rm -f "${KFT_DIR}/PDOC_THUMBNAILS" "${KFT_DIR}/BrowseByWidget" \
      "${KFT_DIR}/OpenDictionaryFromInfocard" "${KFT_DIR}/LinkPreviewSnippet"
  fi
}

enable_2026_ui() {
  mkdir -p "$BACKUP" "$VAR"
  for name in $CARAFE_FILES; do
    if [ ! -e "${BACKUP}/${name}.saved" ] && [ ! -e "${BACKUP}/${name}.absent" ]; then
      record_backup "$name"
    fi
  done
  for name in $CARAFE_FILES; do
    write_t1_flag "$name"
  done
  sync_optional_files
  # A fresh enable always retries the native hooks, and re-arms the crash
  # watchdog so a startup abort can never strand the device on the Amazon
  # "Application error" dialog.
  rm -f "$KILL_SWITCH" 2>/dev/null || true
  mkdir -p "$(dirname "$KILL_SWITCH")" 2>/dev/null || true
  watchdog_cmd reset
  watchdog_cmd arm
  : >"${BACKUP}/enabled"
  printf '{"status":"enabled","flags":["ENABLE_KPP_CHROME","ENABLE_UX_REFRESH","KINDLE_FEATURE_1479342"]}\n'
}

disable_2026_ui() {
  mkdir -p "$BACKUP"
  for name in $CARAFE_FILES; do
    if [ -e "${BACKUP}/${name}.saved" ]; then
      cp "${BACKUP}/${name}" "${VAR}/${name}"
      restore_meta "$name"
    else
      rm -f "${VAR}/${name}"
    fi
    rm -f "${BACKUP}/${name}.saved" "${BACKUP}/${name}.absent" \
      "${BACKUP}/${name}.meta" "${BACKUP}/${name}.tmp"
  done
  rm -f "${VAR}/ENABLE_LIBRARY_GENRES"
  for t in $KFT_MANAGED; do
    rm -f "${KFT_DIR}/${t}"
  done
  rm -f "${BACKUP}/enabled"
  mkdir -p "$(dirname "$KILL_SWITCH")" 2>/dev/null || true
  : >"$KILL_SWITCH"
  watchdog_cmd disarm
  if [ -x /sbin/initctl ]; then
    /sbin/initctl restart quickstepd >/dev/null 2>&1 || true
  fi
  printf '{"status":"disabled"}\n'
}

status_2026_ui() {
  for name in $CARAFE_FILES; do
    if [ ! -f "${VAR}/${name}" ] || [ "$(cat "${VAR}/${name}" 2>/dev/null || true)" != "T1" ]; then
      echo "disabled"
      return 1
    fi
  done
  echo "enabled"
  return 0
}

write_settings_mirror() {
  payload="${1:-}"
  [ -n "$payload" ] || { echo "missing JSON payload" >&2; exit 2; }
  mkdir -p "$(dirname "$SETTINGS_MIRROR")"
  printf '%s\n' "$payload" >"${SETTINGS_MIRROR}.tmp"
  mv -f "${SETTINGS_MIRROR}.tmp" "$SETTINGS_MIRROR"
  sync_optional_files
  printf '{"mirror":"written"}\n'
}

apply_quickstepd_shim() {
  # Only run when 2026 UI is active and /sbin/initctl + quickstepd exist
  status_2026_ui >/dev/null 2>&1 || exit 0
  [ -x /sbin/initctl ] || exit 0

  qsd_lib=""
  for candidate in \
    "${HERE}/lib/libkppmods-colorsoft-qsd.so" \
    "/var/local/kppmods/current/lib/kppmods/extensions/colorsoft-pro/lib/libkppmods-colorsoft-qsd.so" \
    "/var/run/eink-sdk/usr/lib/kppmods/extensions/colorsoft-pro/lib/libkppmods-colorsoft-qsd.so"; do
    if [ -f "$candidate" ]; then
      qsd_lib="$candidate"
      break
    fi
  done
  [ -n "$qsd_lib" ] || exit 0

  quickstepd_pid() {
    pid=$(pidof quickstepd 2>/dev/null || true)
    if [ -z "$pid" ]; then
      pid=$(pgrep -f /usr/bin/quickstepd 2>/dev/null | head -1 || true)
    fi
    printf '%s' "$pid"
  }

  has_qsd_shim() {
    p="$1"
    [ -n "$p" ] && [ -r "/proc/$p/maps" ] &&
      grep -q "libkppmods-colorsoft-qsd.so" "/proc/$p/maps" 2>/dev/null
  }

  cur_pid=$(quickstepd_pid)
  if has_qsd_shim "$cur_pid"; then
    printf '{"quickstepd":"already-shimmed","pid":"%s"}\n' "$cur_pid"
    exit 0
  fi

  lock="/var/run/colorsoft-2026-qsd.lock"
  mkdir "$lock" 2>/dev/null || exit 0
  trap 'rmdir "$lock" 2>/dev/null || true' EXIT HUP INT TERM

  # Wait until KPPMainApp has initialized TaskSwitcherDataProvider (or >=45s uptime)
  i=0
  while [ "$i" -lt 35 ]; do
    kpp_pid=$(pgrep -f /app/bin/KPPMainApp 2>/dev/null | head -1 || true)
    if [ -n "$kpp_pid" ] && [ -r "/proc/$kpp_pid/stat" ]; then
      start_ticks=$(awk '{print $22}' "/proc/$kpp_pid/stat" 2>/dev/null || echo 0)
      hz=$(getconf CLK_TCK 2>/dev/null || echo 100)
      up=$(cut -d. -f1 /proc/uptime 2>/dev/null || echo 0)
      age=$((up - start_ticks / hz))
      if [ "$age" -ge 45 ] && tail -n 1000 /var/log/messages 2>/dev/null | grep -a -q "TaskSwitcherDataProvider"; then
        break
      fi
    fi
    sleep 2
    i=$((i + 1))
  done

  /sbin/initctl stop quickstepd >/dev/null 2>&1 || true
  j=0
  while [ -n "$(quickstepd_pid)" ] && [ "$j" -lt 8 ]; do
    sleep 1
    j=$((j + 1))
  done

  /sbin/initctl start quickstepd \
    LD_PRELOAD="$qsd_lib" \
    KPPMOD_PROCESS=quickstepd \
    KPPMOD_CONFIG=/var/local/kppmods/state/config.json >/dev/null 2>&1 || true

  j=0
  while [ "$j" -lt 15 ]; do
    new_pid=$(quickstepd_pid)
    if has_qsd_shim "$new_pid"; then
      printf '{"quickstepd":"shimmed","pid":"%s"}\n' "$new_pid"
      exit 0
    fi
    sleep 1
    j=$((j + 1))
  done
  exit 1
}

reload_kpp_ui() {
  # Tell the boot watchdog this restart is deliberate so it never counts the
  # process swap as a crash and never rolls back with an "application error".
  if [ -f "$WATCHDOG" ]; then
    /bin/sh "$WATCHDOG" grace "${KPP_WATCHDOG_GRACE:-240}" >/dev/null 2>&1 || true
  fi
  kppmod_bin=$(find_kppmod_bin || true)
  # Run the reload detached, then verify the UI actually came back. The old
  # versions only fired `kppmod reload` and hoped for the best, so a wedged
  # runtime left the device with no UI.
  if [ -n "$kppmod_bin" ]; then
    if command -v setsid >/dev/null 2>&1; then
      setsid /bin/sh -c "sleep 1; exec '$kppmod_bin' reload" >/dev/null 2>&1 &
    else
      nohup /bin/sh -c "sleep 1; exec '$kppmod_bin' reload" >/dev/null 2>&1 &
    fi
  fi
  if [ -x /sbin/initctl ]; then
    (
      # Give the graceful reload ~35s to produce a KPPMainApp process.
      i=0
      while [ "$i" -lt 35 ]; do
        pidof KPPMainApp >/dev/null 2>&1 && exit 0
        sleep 1
        i=$((i + 1))
      done
      /sbin/initctl restart kppmainapp >/dev/null 2>&1 || true
      sleep 3
      if ! pidof KPPMainApp >/dev/null 2>&1; then
        # Hard fallback: restore the stock 2026-off state and reboot the device
        # properly. NEVER `restart framework` here: stopping/starting the Java
        # framework mid-boot can leave cvm half-initialized, which presents as a
        # permanent "tree" splash with no way back in.
        if [ -f "$WATCHDOG" ]; then
          /bin/sh "$WATCHDOG" ungrace >/dev/null 2>&1 || true
        fi
        disable_2026_ui >/dev/null 2>&1 || true
        if ! pidof KPPMainApp >/dev/null 2>&1; then
          sync
          eips -c >/dev/null 2>&1 || true
          /sbin/reboot >/dev/null 2>&1 || reboot >/dev/null 2>&1 || true
        fi
      fi
    ) >/dev/null 2>&1 &
  fi
  printf '{"reloading":true}\n'
}

case "${1:-status}" in
  status)
    status_2026_ui
    ;;
  enable)
    enable_2026_ui
    ;;
  disable)
    disable_2026_ui
    ;;
  write-settings)
    shift
    write_settings_mirror "${1:-}"
    ;;
  apply-quickstepd)
    apply_quickstepd_shim
    ;;
  reload)
    reload_kpp_ui
    ;;
  arm-watchdog)
    watchdog_cmd arm
    ;;
  disarm-watchdog)
    watchdog_cmd disarm
    ;;
  watchdog-reset)
    watchdog_cmd reset
    ;;
  watchdog-grace)
    shift
    if [ -f "$WATCHDOG" ]; then
      /bin/sh "$WATCHDOG" grace "${1:-240}"
    else
      printf '{"grace":0,"reason":"watchdog missing"}\n'
    fi
    ;;
  watchdog-ungrace)
    watchdog_cmd ungrace
    ;;
  native-retry)
    # Clear every "native hooks are off" lever so the next KPPMainApp start
    # patches again. This is the recovery path after safe mode kicked in, and it
    # is safe to run from the Toolkit because it touches no flag files.
    rm -f "$KILL_SWITCH" \
      "${ROOT}/mnt/us/colorsoft-pro/native-disabled" \
      "${ROOT}/mnt/us/colorsoft-pro/boot-pending" \
      "${ROOT}/var/local/colorsoft-pro/boot-fails/native-disabled" 2>/dev/null || true
    mkdir -p "${ROOT}/mnt/us/colorsoft-pro" 2>/dev/null || true
    : >"${ROOT}/mnt/us/colorsoft-pro/boot-ok" 2>/dev/null || true
    watchdog_cmd reset
    printf '{"native":"enabled","retry":true}\n'
    ;;
  native-status)
    if [ -f "$KILL_SWITCH" ] ||
      [ -f "${ROOT}/mnt/us/colorsoft-pro/native-disabled" ]; then
      printf '{"native":"disabled"}\n'
    else
      printf '{"native":"enabled"}\n'
    fi
    ;;
  watchdog-status)
    if [ -f "$WATCHDOG" ]; then
      /bin/sh "$WATCHDOG" status
    else
      printf '{"armed":0,"reason":"watchdog missing"}\n'
    fi
    ;;
  kill-native)
    # Emergency: stop the 2026 native hooks now (flags stay as they are).
    mkdir -p "$(dirname "$KILL_SWITCH")" 2>/dev/null || true
    : >"$KILL_SWITCH"
    printf '{"native":"disabled"}\n'
    ;;
  revive-native)
    rm -f "$KILL_SWITCH" 2>/dev/null || true
    printf '{"native":"enabled"}\n'
    ;;
  enable-and-reload)
    enable_2026_ui
    reload_kpp_ui
    ;;
  disable-and-reload)
    disable_2026_ui
    reload_kpp_ui
    ;;
  *)
    echo "usage: $0 {status|enable|disable|write-settings JSON|apply-quickstepd|reload|enable-and-reload|disable-and-reload|arm-watchdog|disarm-watchdog|watchdog-status|watchdog-reset|watchdog-grace|watchdog-ungrace|kill-native|revive-native}" >&2
    exit 2
    ;;
esac
