import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import {
  Button,
  Divider,
  Image,
  Overlay,
  SettingsRow,
  SettingsToggle,
  Text,
  View as KindleView
} from 'react-kindle';
import { useAction, useEvent, useExtension, useSetting } from '@kppmods/react';
import {
  CALIBRATION_BLOCKS,
  GRAYSCALE_BLOCKS,
  HIGHLIGHT_SWATCHES,
  HOME_BACKGROUNDS,
  JEWEL_TONES,
  RESTART_THEMES,
  THEME_PRESETS,
  UI_FONT_OPTIONS,
  resolvePalette,
  resolveUiFontFamily
} from './palette';

function NativeButton({ onClicked, onPress, type: _type, active: _active, ...rest }) {
  return <Pressable onPress={onPress || onClicked} {...rest} />;
}

function pad2(value) {
  return String(value).padStart(2, '0');
}

const OWNER_NAME_SUGGESTIONS = ['My Kindle', 'Alex', 'Sam', 'Jordan', 'Reading Room'];

function nextOwnerName(current) {
  const idx = OWNER_NAME_SUGGESTIONS.indexOf(current);
  return OWNER_NAME_SUGGESTIONS[(idx + 1) % OWNER_NAME_SUGGESTIONS.length];
}

// Time-of-day greeting for the personalized restart splash.
function resolveGreeting(date) {
  const hour = date.getHours();
  if (hour < 5) return 'Still up reading?';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  if (hour < 22) return 'Good evening';
  return 'Happy late-night reading';
}

// Section caption for Settings pages: keeps related rows visually grouped
// without needing a stock section-list widget.
export function GroupHeader({ title, hint }) {
  return (
    <View
      style={{
        width: '100%',
        paddingTop: 10,
        paddingBottom: 6
      }}
    >
      <Text
        size={12}
        style={{
          fontWeight: 'bold',
          color: '#000000',
          letterSpacing: 0.7
        }}
      >
        {String(title).toUpperCase()}
      </Text>
      {hint ? (
        <Text size={11} style={{ color: '#666666', marginTop: 1 }}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

// Small grouped section header used to restructure the Toolkit into readable
// chapters instead of one long undifferentiated scroll.
export function ToolkitSectionHeader({ title, hint, accent, fontFamily }) {
  return (
    <View style={{ width: '100%', marginBottom: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View
          style={{
            width: 10,
            height: 22,
            backgroundColor: accent || JEWEL_TONES.royalBlue,
            borderWidth: 2,
            borderColor: '#000000',
            marginRight: 8
          }}
        />
        <Text
          size={15}
          style={{
            flex: 1,
            fontWeight: 'bold',
            color: '#000000',
            letterSpacing: 0.6,
            fontFamily
          }}
        >
          {String(title).toUpperCase()}
        </Text>
      </View>
      {hint ? (
        <Text size={12} style={{ color: '#555555', marginTop: 2, fontFamily }}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

export function Carafe2026FeatureCard({ fontFamily, onTriggerRestart }) {
  const extension = useExtension();
  const [ui2026Enabled, setUi2026Enabled] = useSetting('ui2026Enabled', true);
  const [ui2026HomeLaunchpad, setUi2026HomeLaunchpad] = useSetting(
    'ui2026HomeLaunchpad',
    true
  );
  const [ui2026Genres, setUi2026Genres] = useSetting('ui2026Genres', true);
  const [ui2026PdocCovers, setUi2026PdocCovers] = useSetting('ui2026PdocCovers', true);
  const [ui2026Workspace, setUi2026Workspace] = useSetting('ui2026Workspace', false);
  const [ui2026SearchWeblabs, setUi2026SearchWeblabs] = useSetting(
    'ui2026SearchWeblabs',
    false
  );
  const [ui2026CloudWeblabs, setUi2026CloudWeblabs] = useSetting(
    'ui2026CloudWeblabs',
    false
  );
  const [ui2026ExitFix, setUi2026ExitFix] = useSetting('ui2026ExitFix', true);
  const [flagDiskStatus, setFlagDiskStatus] = useState('checking');
  const [applyBanner, setApplyBanner] = useState('');

  const refreshDiskStatus = useCallback(() => {
    if (typeof extension.exec !== 'function') {
      setFlagDiskStatus(ui2026Enabled ? 'enabled' : 'disabled');
      return;
    }
    extension
      .exec(['/bin/sh', `${extension.root}/enable-2026-ui.sh`, 'status'], {
        timeout: 6
      })
      .then((res) => {
        const out = String((res && res.stdout) || '').trim();
        setFlagDiskStatus(out === 'enabled' ? 'enabled' : 'disabled');
      })
      .catch(() => {
        setFlagDiskStatus('disabled');
      });
  }, [extension, ui2026Enabled]);

  useEffect(() => {
    refreshDiskStatus();
  }, [refreshDiskStatus]);

  function sync2026SettingsAndFlags(overrides = {}, andReload = false) {
    const nextPayload = {
      ui2026Enabled:
        overrides.ui2026Enabled !== undefined ? overrides.ui2026Enabled : ui2026Enabled,
      ui2026HomeLaunchpad:
        overrides.ui2026HomeLaunchpad !== undefined
          ? overrides.ui2026HomeLaunchpad
          : ui2026HomeLaunchpad,
      ui2026Genres:
        overrides.ui2026Genres !== undefined ? overrides.ui2026Genres : ui2026Genres,
      ui2026PdocCovers:
        overrides.ui2026PdocCovers !== undefined
          ? overrides.ui2026PdocCovers
          : ui2026PdocCovers,
      ui2026Workspace:
        overrides.ui2026Workspace !== undefined
          ? overrides.ui2026Workspace
          : ui2026Workspace,
      ui2026SearchWeblabs:
        overrides.ui2026SearchWeblabs !== undefined
          ? overrides.ui2026SearchWeblabs
          : ui2026SearchWeblabs,
      ui2026CloudWeblabs:
        overrides.ui2026CloudWeblabs !== undefined
          ? overrides.ui2026CloudWeblabs
          : ui2026CloudWeblabs,
      watchdogEnabled:
        overrides.watchdogEnabled !== undefined
          ? overrides.watchdogEnabled
          : extension.settings.get('watchdogEnabled', true),
      watchdogCrashThreshold:
        overrides.watchdogCrashThreshold !== undefined
          ? overrides.watchdogCrashThreshold
          : extension.settings.get('watchdogCrashThreshold', 2)
    };

    if (typeof extension.exec !== 'function') {
      setFlagDiskStatus(nextPayload.ui2026Enabled ? 'enabled' : 'disabled');
      setApplyBanner(
        nextPayload.ui2026Enabled
          ? '2026 Carafe UI enabled (ENABLE_KPP_CHROME=T1, ENABLE_UX_REFRESH=T1, KINDLE_FEATURE_1479342=T1 + Library Rearch).'
          : '2026 Carafe UI disabled — reverted to Classic 5.20.3 Chrome.'
      );
      if (andReload && typeof onTriggerRestart === 'function') {
        onTriggerRestart('ui');
      }
      return;
    }

    const scriptPath = `${extension.root}/enable-2026-ui.sh`;
    extension
      .exec(['/bin/sh', scriptPath, 'write-settings', JSON.stringify(nextPayload)], {
        timeout: 8
      })
      .then(() =>
        extension.exec(
          ['/bin/sh', scriptPath, nextPayload.ui2026Enabled ? 'enable' : 'disable'],
          { timeout: 10 }
        )
      )
      .then(() => {
        setFlagDiskStatus(nextPayload.ui2026Enabled ? 'enabled' : 'disabled');
        setApplyBanner(
          andReload
            ? 'Applying 2026 Carafe UI flags & reloading KPPMainApp...'
            : nextPayload.ui2026Enabled
              ? '2026 Carafe UI flags written! Tap "Apply & Reload 2026 UI" to activate.'
              : 'Classic UI restored on disk! Tap "Apply & Reload 2026 UI" to switch back.'
        );
        if (andReload) {
          if (typeof onTriggerRestart === 'function') {
            onTriggerRestart('ui');
          } else {
            extension
              .exec(['/bin/sh', scriptPath, 'reload'], { timeout: 6 })
              .catch(() => {});
          }
        }
      })
      .catch(() => {
        setApplyBanner('Could not write /var/local flags — check root permissions.');
      });
  }

  function toggleMaster2026(nextVal) {
    setUi2026Enabled(nextVal);
    sync2026SettingsAndFlags({ ui2026Enabled: nextVal }, false);
  }

  const featurePills = [
    {
      key: 'ui2026HomeLaunchpad',
      label: 'Jump Back In + Recently Added',
      tag: 'HOME V2',
      value: ui2026HomeLaunchpad,
      setter: setUi2026HomeLaunchpad
    },
    {
      key: 'ui2026Genres',
      label: 'Library Genres & Tags',
      tag: 'TAGS',
      value: ui2026Genres,
      setter: setUi2026Genres
    },
    {
      key: 'ui2026PdocCovers',
      label: 'Personal Doc Covers + Infocards',
      tag: 'COVERS',
      value: ui2026PdocCovers,
      setter: setUi2026PdocCovers
    },
    {
      key: 'ui2026Workspace',
      label: 'Workspaces Tab (Experimental)',
      tag: 'LABS',
      value: ui2026Workspace,
      setter: setUi2026Workspace
    },
    {
      key: 'ui2026SearchWeblabs',
      label: '2026 Semantic Search Weblabs',
      tag: 'SEARCH',
      value: ui2026SearchWeblabs,
      setter: setUi2026SearchWeblabs
    },
    {
      key: 'ui2026CloudWeblabs',
      label: 'Cloud Import Filters (Drive/OneDrive)',
      tag: 'CLOUD',
      value: ui2026CloudWeblabs,
      setter: setUi2026CloudWeblabs
    }
  ];

  const isLiveOnDisk = flagDiskStatus === 'enabled';

  return (
    <View
      style={{
        width: '100%',
        borderWidth: 2,
        borderColor: '#000000',
        backgroundColor: '#FFFFFF',
        padding: 14,
        marginBottom: 14
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 4
        }}
      >
        <Text
          variant="title"
          size={19}
          style={{ flex: 1, color: '#000000', marginRight: 8, fontFamily }}
        >
          Newest 2026 Kindle UI (“Carafe” · 5.20.3)
        </Text>
        <View
          style={{
            backgroundColor: isLiveOnDisk ? JEWEL_TONES.emerald : '#222222',
            borderWidth: 2,
            borderColor: '#000000',
            paddingHorizontal: 8,
            paddingVertical: 2
          }}
        >
          <Text
            size={11}
            style={{
              fontWeight: 'bold',
              color: '#FFFFFF',
              backgroundColor: isLiveOnDisk ? JEWEL_TONES.emerald : '#222222',
              fontFamily
            }}
          >
            {isLiveOnDisk ? '2026 UI ACTIVE' : 'CLASSIC CHROME'}
          </Text>
        </View>
      </View>

      <Text size={13} style={{ color: '#333333', marginBottom: 10, fontFamily }}>
        Unlocks Amazon’s server-gated 2026 Carafe navigation sidebar, Swipe-Up Task
        Switcher, Jump Back In Home cards, and Library Tags/Genres already built into
        firmware 5.20.3 — completely reversible with automatic `/var/local` backup.
      </Text>

      <View
        style={{
          borderWidth: 2,
          borderColor: '#000000',
          backgroundColor: '#F8F8F8',
          paddingHorizontal: 12,
          marginBottom: 10
        }}
      >
        <SettingsRow
          title="Enable 2026 Carafe UI & Swipe-Up Task Switcher"
          description="Sets ENABLE_KPP_CHROME=T1, ENABLE_UX_REFRESH=T1, KINDLE_FEATURE_1479342=T1 + Library Rearch gates."
          style={{ borderBottomWidth: 0, minHeight: 74, paddingVertical: 8 }}
        >
          <SettingsToggle
            value={ui2026Enabled}
            onValueChange={(next) => toggleMaster2026(next)}
          />
        </SettingsRow>
        <View
          style={{ height: 1.5, backgroundColor: '#000000', marginHorizontal: 12 }}
        />
        <SettingsRow
          title="Collection Escape Fix (back button + keeps sidebar)"
          description="Adds a Back control and keeps the Carafe sidebar visible inside collections and book collections, so you can always leave them."
          style={{ borderBottomWidth: 0, minHeight: 82, paddingVertical: 8 }}
        >
          <SettingsToggle
            value={ui2026ExitFix}
            onValueChange={(next) => {
              setUi2026ExitFix(next);
              setApplyBanner(
                next
                  ? 'Collection Escape Fix on — reopen a collection to see the Back button.'
                  : 'Collection Escape Fix off — stock collection chrome restored.'
              );
            }}
          />
        </SettingsRow>
      </View>

      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          marginHorizontal: -4,
          marginBottom: 10
        }}
      >
        {featurePills.map((item) => {
          const active = Boolean(item.value) && ui2026Enabled;
          const bg = active ? JEWEL_TONES.royalBlue : '#FFFFFF';
          const fg = active ? '#FFFFFF' : '#000000';
          return (
            <View
              key={item.key}
              style={{ width: '50%', paddingHorizontal: 4, marginBottom: 8 }}
            >
              <NativeButton
                accessibilityRole="button"
                accessibilityLabel={item.label}
                onPress={() => {
                  const nextVal = !item.value;
                  item.setter(nextVal);
                  sync2026SettingsAndFlags({ [item.key]: nextVal }, false);
                }}
                style={{
                  width: '100%',
                  borderWidth: 2,
                  borderColor: '#000000',
                  backgroundColor: bg,
                  paddingHorizontal: 10,
                  paddingVertical: 8
                }}
              >
                <Text
                  size={10}
                  style={{
                    fontWeight: 'bold',
                    color: active ? '#FFE066' : JEWEL_TONES.crimson,
                    backgroundColor: bg,
                    marginBottom: 2,
                    fontFamily
                  }}
                >
                  {active ? `✓ ${item.tag} ON` : `${item.tag} OFF`}
                </Text>
                <Text
                  size={12}
                  numberOfLines={1}
                  style={{
                    fontWeight: 'bold',
                    color: fg,
                    backgroundColor: bg,
                    fontFamily
                  }}
                >
                  {item.label}
                </Text>
              </NativeButton>
            </View>
          );
        })}
      </View>

      <View style={{ flexDirection: 'row', marginHorizontal: -4 }}>
        <View style={{ width: '62%', paddingHorizontal: 4 }}>
          <NativeButton
            accessibilityRole="button"
            accessibilityLabel="Apply 2026 UI and Reload Kindle UI"
            onPress={() => sync2026SettingsAndFlags({ ui2026Enabled: true }, true)}
            style={{
              width: '100%',
              borderWidth: 2,
              borderColor: '#000000',
              backgroundColor: JEWEL_TONES.emerald,
              paddingVertical: 10,
              paddingHorizontal: 8,
              alignItems: 'center'
            }}
          >
            <Text
              size={13}
              style={{
                fontWeight: 'bold',
                color: '#FFFFFF',
                backgroundColor: JEWEL_TONES.emerald,
                fontFamily
              }}
            >
              ✦ Apply & Reload 2026 UI
            </Text>
          </NativeButton>
        </View>

        <View style={{ width: '38%', paddingHorizontal: 4 }}>
          <NativeButton
            accessibilityRole="button"
            accessibilityLabel="Restore Classic Kindle UI"
            onPress={() => {
              setUi2026Enabled(false);
              sync2026SettingsAndFlags({ ui2026Enabled: false }, true);
            }}
            style={{
              width: '100%',
              borderWidth: 2,
              borderColor: '#000000',
              backgroundColor: '#FFFFFF',
              paddingVertical: 10,
              paddingHorizontal: 8,
              alignItems: 'center'
            }}
          >
            <Text
              size={13}
              style={{
                fontWeight: 'bold',
                color: '#000000',
                backgroundColor: '#FFFFFF',
                fontFamily
              }}
            >
              Revert Classic
            </Text>
          </NativeButton>
        </View>
      </View>

      {applyBanner ? (
        <Text
          size={12}
          style={{
            color: JEWEL_TONES.royalBlue,
            fontWeight: 'bold',
            marginTop: 8,
            fontFamily
          }}
        >
          {applyBanner}
        </Text>
      ) : null}
    </View>
  );
}

// Startup safety: surfaces the boot watchdog so an "Application error" loop is
// visible and one tap away from being fixed, without reflashing anything.
export function StartupSafetyCard({ fontFamily }) {
  const extension = useExtension();
  const [state, setState] = useState(null);
  const [nativeState, setNativeState] = useState('unknown');
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');

  const run = useCallback(
    (cmd, label) => {
      if (typeof extension.exec !== 'function') {
        setMessage('Shell actions are only available on the Kindle.');
        return;
      }
      setBusy(label);
      extension
        .exec(['/bin/sh', `${extension.root}/enable-2026-ui.sh`, cmd], { timeout: 10 })
        .then((res) => {
          const text = String((res && res.stdout) || '').trim();
          if (text) {
            try {
              setState(JSON.parse(text));
            } catch {
              // Command returned something other than watchdog JSON.
            }
          }
        })
        .catch(() => {})
        .finally(() => setBusy(''));
    },
    [extension]
  );

  const refresh = useCallback(() => {
    run('watchdog-status', 'status');
    if (typeof extension.exec !== 'function') return;
    extension
      .exec(['/bin/sh', `${extension.root}/enable-2026-ui.sh`, 'native-status'], {
        timeout: 6
      })
      .then((res) => {
        const text = String((res && res.stdout) || '').trim();
        if (!text) return;
        try {
          const parsed = JSON.parse(text);
          setNativeState(parsed.native === 'enabled' ? 'enabled' : 'disabled');
        } catch {
          // Non-JSON output; leave the previous state.
        }
      })
      .catch(() => {});
  }, [run, extension]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const armed = Boolean(state && state.armed);
  const failures = (state && state.consecutiveFailures) || 0;
  const threshold = (state && state.threshold) || 2;
  const healthy = failures === 0;

  return (
    <View
      style={{
        width: '100%',
        borderWidth: 2,
        borderColor: '#000000',
        backgroundColor: '#FFFFFF',
        padding: 14,
        marginBottom: 14
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 4
        }}
      >
        <Text
          variant="title"
          size={19}
          style={{ flex: 1, color: '#000000', marginRight: 8, fontFamily }}
        >
          Startup Safety · Crash Watchdog
        </Text>
        <View
          style={{
            backgroundColor: healthy ? JEWEL_TONES.emerald : JEWEL_TONES.crimson,
            borderWidth: 2,
            borderColor: '#000000',
            paddingHorizontal: 8,
            paddingVertical: 2
          }}
        >
          <Text
            size={11}
            style={{
              fontWeight: 'bold',
              color: '#FFFFFF',
              backgroundColor: healthy ? JEWEL_TONES.emerald : JEWEL_TONES.crimson,
              fontFamily
            }}
          >
            {healthy ? 'HEALTHY' : `${failures} CRASH${failures === 1 ? '' : 'ES'}`}
          </Text>
        </View>
      </View>

      <Text size={13} style={{ color: '#333333', marginBottom: 10, fontFamily }}>
        Watches the first{' '}
        {state && state.windowSeconds ? `${state.windowSeconds} seconds` : '90 seconds'}{' '}
        of every Kindle UI start. After {threshold} failed starts it turns the 2026
        native hooks off by itself, then restores the classic 5.20.3 UI — so an
        “Application error” never needs a manual restart again.
      </Text>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>
        <View style={{ width: '50%', paddingHorizontal: 4, marginBottom: 8 }}>
          <NativeButton
            accessibilityRole="button"
            accessibilityLabel="Re-arm the crash watchdog"
            onPress={() => {
              run('arm-watchdog', 'arm');
              setMessage('Watchdog armed — it will guard the next Kindle UI start.');
            }}
            style={{
              width: '100%',
              borderWidth: 2,
              borderColor: '#000000',
              backgroundColor: armed ? JEWEL_TONES.emerald : '#FFFFFF',
              paddingVertical: 9,
              alignItems: 'center'
            }}
          >
            <Text
              size={13}
              style={{
                fontWeight: 'bold',
                color: armed ? '#FFFFFF' : '#000000',
                backgroundColor: armed ? JEWEL_TONES.emerald : '#FFFFFF',
                fontFamily
              }}
            >
              {armed ? '✓ Watchdog Armed' : 'Arm Watchdog'}
            </Text>
          </NativeButton>
        </View>

        <View style={{ width: '50%', paddingHorizontal: 4, marginBottom: 8 }}>
          <NativeButton
            accessibilityRole="button"
            accessibilityLabel="Reset the crash counter"
            onPress={() => {
              run('watchdog-reset', 'reset');
              setMessage('Crash counter reset to zero.');
            }}
            style={{
              width: '100%',
              borderWidth: 2,
              borderColor: '#000000',
              backgroundColor: '#FFFFFF',
              paddingVertical: 9,
              alignItems: 'center'
            }}
          >
            <Text
              size={13}
              style={{ fontWeight: 'bold', color: '#000000', fontFamily }}
            >
              ↺ Reset Counter
            </Text>
          </NativeButton>
        </View>

        <View style={{ width: '100%', paddingHorizontal: 4 }}>
          <NativeButton
            accessibilityRole="button"
            accessibilityLabel="Retry the native 2026 hooks"
            onPress={() => {
              run('native-retry', 'native-retry');
              setNativeState('enabled');
              setMessage(
                'Native 2026 hooks re-enabled. Restart the UI once to apply them.'
              );
            }}
            style={{
              width: '100%',
              borderWidth: 2,
              borderColor: '#000000',
              backgroundColor:
                nativeState === 'disabled' ? JEWEL_TONES.amber : '#FFFFFF',
              paddingVertical: 9,
              alignItems: 'center'
            }}
          >
            <Text
              size={13}
              style={{
                fontWeight: 'bold',
                color: '#000000',
                backgroundColor:
                  nativeState === 'disabled' ? JEWEL_TONES.amber : '#FFFFFF',
                fontFamily
              }}
            >
              {nativeState === 'disabled'
                ? 'Native Hooks OFF — tap to retry'
                : 'Native Hooks ON (retry)'}
            </Text>
          </NativeButton>
        </View>

        <View style={{ width: '50%', paddingHorizontal: 4 }}>
          <NativeButton
            accessibilityRole="button"
            accessibilityLabel="Disable the 2026 native hooks only"
            onPress={() => {
              run('kill-native', 'kill');
              setMessage(
                'Native 2026 hooks disabled. Flags stay; restart the UI to test the classic hooks.'
              );
            }}
            style={{
              width: '100%',
              borderWidth: 2,
              borderColor: '#000000',
              backgroundColor: '#FFFFFF',
              paddingVertical: 9,
              alignItems: 'center'
            }}
          >
            <Text
              size={12}
              style={{ fontWeight: 'bold', color: '#000000', fontFamily }}
            >
              ⚠ Native Off
            </Text>
          </NativeButton>
        </View>

        <View style={{ width: '50%', paddingHorizontal: 4 }}>
          <NativeButton
            accessibilityRole="button"
            accessibilityLabel="Re-enable the 2026 native hooks"
            onPress={() => {
              run('revive-native', 'revive');
              setMessage('Native 2026 hooks re-enabled.');
            }}
            style={{
              width: '100%',
              borderWidth: 2,
              borderColor: '#000000',
              backgroundColor: '#FFFFFF',
              paddingVertical: 9,
              alignItems: 'center'
            }}
          >
            <Text
              size={12}
              style={{ fontWeight: 'bold', color: '#000000', fontFamily }}
            >
              ✦ Native On
            </Text>
          </NativeButton>
        </View>
      </View>

      {busy ? (
        <Text
          size={12}
          style={{ color: JEWEL_TONES.royalBlue, fontWeight: 'bold', fontFamily }}
        >
          Working: {busy}…
        </Text>
      ) : null}
      {message ? (
        <Text size={12} style={{ color: '#333333', marginTop: 4, fontFamily }}>
          {message}
        </Text>
      ) : null}
    </View>
  );
}

export function CalibrationStrip({ palette, onFlashRefresh, flashing, fontFamily }) {
  return (
    <View
      style={{
        width: '100%',
        borderWidth: 2,
        borderColor: '#000000',
        backgroundColor: '#FFFFFF',
        padding: 16,
        marginTop: 12,
        marginBottom: 16
      }}
    >
      <View
        style={{
          width: '100%',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 8
        }}
      >
        <Text
          variant="title"
          size={18}
          style={{ flex: 1, color: '#000000', marginRight: 8, fontFamily }}
        >
          Colorsoft Calibration Strip (Kaleido 3)
        </Text>
        <Text
          variant="caption"
          size={14}
          style={{ fontWeight: 'bold', color: palette.primaryAccent, fontFamily }}
        >
          RGBCMY + K
        </Text>
      </View>
      <Text size={15} style={{ color: palette.mutedInk, marginBottom: 12, fontFamily }}>
        Inspect pure RGBCMY primary saturation and neutral K-ramp steps for ghosting on
        firmware 5.20.3.
      </Text>

      <View
        style={{
          width: '100%',
          flexDirection: 'row',
          borderWidth: 2,
          borderColor: '#000000',
          marginBottom: 10
        }}
      >
        {CALIBRATION_BLOCKS.map((block, index) => (
          <View
            key={block.code}
            style={{
              flex: 1,
              height: 54,
              backgroundColor: block.hex,
              borderRightWidth: index < CALIBRATION_BLOCKS.length - 1 ? 2 : 0,
              borderColor: '#000000',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Text
              size={16}
              style={{
                fontWeight: 'bold',
                color: block.fg,
                backgroundColor: block.hex,
                fontFamily
              }}
            >
              {block.code}
            </Text>
          </View>
        ))}
      </View>

      <View
        style={{
          width: '100%',
          flexDirection: 'row',
          borderWidth: 2,
          borderColor: '#000000',
          marginBottom: 14
        }}
      >
        {GRAYSCALE_BLOCKS.map((step, index) => (
          <View
            key={step.code}
            style={{
              flex: 1,
              height: 40,
              backgroundColor: step.hex,
              borderRightWidth: index < GRAYSCALE_BLOCKS.length - 1 ? 2 : 0,
              borderColor: '#000000',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Text
              size={13}
              style={{
                fontWeight: 'bold',
                color: step.fg,
                backgroundColor: step.hex,
                fontFamily
              }}
            >
              {step.code}
            </Text>
          </View>
        ))}
      </View>

      {onFlashRefresh ? (
        <Button variant="secondary" disabled={flashing} onPress={onFlashRefresh}>
          {flashing ? 'Flashing Full Panel…' : 'Run Full Screen Flash Refresh'}
        </Button>
      ) : null}
    </View>
  );
}

export function HighlightPalettePicker({
  selectedSwatch,
  onSelectSwatch,
  vividEnabled,
  palette,
  fontFamily
}) {
  const activeSwatch =
    HIGHLIGHT_SWATCHES.find((item) => item.id === selectedSwatch) ||
    HIGHLIGHT_SWATCHES[0];

  return (
    <View
      style={{
        width: '100%',
        borderWidth: 2,
        borderColor: '#000000',
        backgroundColor: '#FFFFFF',
        padding: 14,
        marginBottom: 14
      }}
    >
      <Text
        variant="title"
        size={18}
        style={{ color: '#000000', marginBottom: 4, fontFamily }}
      >
        Kaleido 3 Highlight Palette Presets
      </Text>
      <Text size={14} style={{ color: palette.mutedInk, marginBottom: 12, fontFamily }}>
        High-luminance swatches keep 300 PPI black book text crisp without muddy gray
        washout.
      </Text>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>
        {HIGHLIGHT_SWATCHES.map((swatch) => {
          const isSelected = swatch.id === activeSwatch.id;
          return (
            <View
              key={swatch.id}
              style={{ width: '50%', paddingHorizontal: 4, marginBottom: 8 }}
            >
              <NativeButton
                accessibilityRole="button"
                accessibilityLabel={swatch.name}
                disabled={!vividEnabled}
                type={0}
                active={false}
                onClicked={() => onSelectSwatch(swatch.id)}
                style={{
                  width: '100%',
                  borderWidth: 2,
                  borderColor: isSelected ? '#000000' : swatch.border,
                  backgroundColor: vividEnabled ? swatch.fill : '#FFFFFF',
                  paddingVertical: 10,
                  paddingHorizontal: 10,
                  alignItems: 'stretch',
                  justifyContent: 'center'
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    width: '100%',
                    backgroundColor: vividEnabled ? swatch.fill : '#FFFFFF'
                  }}
                >
                  <Text
                    size={15}
                    numberOfLines={1}
                    style={{
                      flex: 1,
                      fontWeight: 'bold',
                      color: '#000000',
                      backgroundColor: vividEnabled ? swatch.fill : '#FFFFFF',
                      marginRight: 6,
                      fontFamily
                    }}
                  >
                    {swatch.name}
                  </Text>
                  <View
                    style={{
                      paddingHorizontal: 6,
                      paddingVertical: 2,
                      borderWidth: 2,
                      borderColor: '#000000',
                      backgroundColor: isSelected ? '#000000' : swatch.accent
                    }}
                  >
                    <Text
                      size={11}
                      style={{
                        fontWeight: 'bold',
                        color: '#FFFFFF',
                        backgroundColor: isSelected ? '#000000' : swatch.accent,
                        fontFamily
                      }}
                    >
                      {isSelected ? 'ACTIVE' : swatch.tag}
                    </Text>
                  </View>
                </View>
              </NativeButton>
            </View>
          );
        })}
      </View>

      <View
        style={{
          width: '100%',
          marginTop: 6,
          padding: 12,
          borderWidth: 2,
          borderColor: '#000000',
          backgroundColor: vividEnabled ? activeSwatch.fill : '#FFFFFF'
        }}
      >
        <Text
          size={16}
          style={{
            color: '#000000',
            fontWeight: 'bold',
            backgroundColor: vividEnabled ? activeSwatch.fill : '#FFFFFF',
            fontFamily
          }}
        >
          Sample Passage ({activeSwatch.name}): “Sharp ink edges stay legible over vivid
          Kaleido 3 pigment highlights.”
        </Text>
      </View>
    </View>
  );
}

export function CustomRestartSplashOverlay() {
  const extension = useExtension();
  const [restartTheme] = useSetting('restartTheme', 'editorial');
  const [restartQuote] = useSetting(
    'restartQuote',
    '“Every page in full Kaleido 3 color.”'
  );
  const [uiFont] = useSetting('uiFont', 'kalam');
  const [ownerName] = useSetting('restartOwnerName', 'My Kindle');
  const [showGreeting] = useSetting('restartShowGreeting', true);
  const [activeMode, setActiveMode] = useState(null); // null | 'preview' | 'ui' | 'device'
  const [stepPct, setStepPct] = useState(28);
  const [now, setNow] = useState(() => new Date());

  const fontFamily = resolveUiFontFamily(uiFont);
  const spec =
    RESTART_THEMES.find((item) => item.id === restartTheme) || RESTART_THEMES[0];
  const greeting = resolveGreeting(now);
  const clockLabel = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
  const dateLabel = now.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  });

  useEffect(() => {
    if (!activeMode) return undefined;
    const timer = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(timer);
  }, [activeMode]);

  const startSplash = useCallback(
    (mode) => {
      setNow(new Date());
      setActiveMode(mode);
      setStepPct(28);
      setTimeout(() => setStepPct(66), 450);
      setTimeout(() => setStepPct(94), 950);

      if (mode === 'preview') {
        setTimeout(() => setActiveMode(null), 2200);
        return;
      }

      if (typeof extension.exec === 'function') {
        const subcmd = mode === 'device' ? 'reboot-device' : 'restart-ui';
        extension
          .exec(
            [
              '/bin/sh',
              `${extension.root}/system-customizer.sh`,
              subcmd,
              restartTheme,
              ownerName || 'My Kindle',
              showGreeting ? '1' : '0'
            ],
            { timeout: 10 }
          )
          .catch(() => {
            // The restart command itself failed, so nothing is coming back on
            // its own. Drop the splash instead of trapping the user behind it.
            setActiveMode(null);
          });
      } else {
        setTimeout(() => setActiveMode(null), 2400);
      }
    },
    [extension, restartTheme, ownerName, showGreeting]
  );

  // Escape hatch: if the UI never comes back the splash would otherwise cover
  // a dead screen forever. Hide it after a generous window so the device stays
  // usable (the Toolkit's "Repair restart" action can then recover it).
  useEffect(() => {
    if (activeMode !== 'ui' && activeMode !== 'device') return undefined;
    const timer = setTimeout(() => setActiveMode(null), 90000);
    return () => clearTimeout(timer);
  }, [activeMode]);

  useEvent('colorsoft:trigger-restart-screen', (payload) => {
    const requestedMode = payload && payload.mode ? payload.mode : 'ui';
    startSplash(requestedMode);
  });

  if (!activeMode) return null;

  return (
    <Overlay
      visible={true}
      style={{
        backgroundColor: '#FFFFFF',
        padding: 24,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 4,
        borderColor: '#000000'
      }}
    >
      <KindleView name="colorsoft-custom-restart-splash">
        <View
          style={{
            width: '100%',
            borderWidth: 3,
            borderColor: '#000000',
            backgroundColor: '#FFFFFF',
            padding: 20,
            alignItems: 'center'
          }}
        >
          <View
            style={{
              width: '100%',
              flexDirection: 'row',
              height: 10,
              borderWidth: 2,
              borderColor: '#000000',
              marginBottom: 16
            }}
          >
            <View style={{ flex: 1, backgroundColor: JEWEL_TONES.royalBlue }} />
            <View style={{ flex: 1, backgroundColor: JEWEL_TONES.crimson }} />
            <View style={{ flex: 1, backgroundColor: JEWEL_TONES.emerald }} />
            <View style={{ flex: 1, backgroundColor: JEWEL_TONES.amber }} />
          </View>

          {spec.artwork ? (
            <Image
              source={spec.artwork}
              resizeMode="contain"
              invertInDarkMode={false}
              style={{ width: 320, height: 204, marginBottom: 14 }}
            />
          ) : null}

          <View
            style={{
              backgroundColor: spec.accent,
              borderWidth: 2,
              borderColor: '#000000',
              paddingHorizontal: 10,
              paddingVertical: 3,
              marginBottom: 10
            }}
          >
            <Text
              size={12}
              style={{
                fontWeight: 'bold',
                color: '#FFFFFF',
                backgroundColor: spec.accent,
                fontFamily
              }}
            >
              {activeMode === 'device'
                ? 'FULL SYSTEM REBOOT'
                : activeMode === 'preview'
                  ? 'CUSTOM RESTART SCREEN PREVIEW'
                  : 'FAST KINDLE UI RESTART'}
            </Text>
          </View>

          {showGreeting ? (
            <Text
              size={17}
              style={{
                fontWeight: 'bold',
                color: spec.accent,
                marginBottom: 2,
                textAlign: 'center',
                fontFamily
              }}
            >
              {greeting}, {ownerName || 'Kindle'}.
            </Text>
          ) : null}

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 8
            }}
          >
            <View
              style={{
                borderWidth: 2,
                borderColor: '#000000',
                backgroundColor: '#FFFFFF',
                paddingHorizontal: 8,
                paddingVertical: 2,
                marginRight: 6
              }}
            >
              <Text
                size={13}
                style={{ fontWeight: 'bold', color: '#000000', fontFamily }}
              >
                {clockLabel}
              </Text>
            </View>
            <Text size={13} style={{ color: '#333333', fontFamily }}>
              {dateLabel}
            </Text>
          </View>

          <Text
            variant="title"
            size={26}
            style={{
              color: '#000000',
              marginBottom: 6,
              textAlign: 'center',
              fontFamily
            }}
          >
            {spec.headline}
          </Text>

          <Text
            size={15}
            style={{
              color: '#222222',
              marginBottom: 14,
              textAlign: 'center',
              fontFamily
            }}
          >
            {spec.caption}
          </Text>

          <View
            style={{
              width: 280,
              height: 14,
              borderWidth: 2,
              borderColor: '#000000',
              backgroundColor: '#EAEAEA',
              flexDirection: 'row',
              marginBottom: 12
            }}
          >
            <View
              style={{
                width: `${stepPct}%`,
                height: '100%',
                backgroundColor: spec.accent
              }}
            />
          </View>

          <Text
            size={14}
            style={{
              fontWeight: 'bold',
              color: '#000000',
              marginBottom: 10,
              textAlign: 'center',
              fontFamily
            }}
          >
            {restartQuote}
          </Text>

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              marginBottom: activeMode === 'preview' ? 14 : 4
            }}
          >
            <View
              style={{
                width: 7,
                height: 7,
                backgroundColor: spec.accent,
                marginRight: 6
              }}
            />
            <Text size={11} style={{ color: '#444444', fontFamily }}>
              COLORSOFT PRO · KALEIDO 3 · FIRMWARE 5.20.3
            </Text>
          </View>

          {activeMode === 'preview' ? (
            <Button variant="secondary" onPress={() => setActiveMode(null)}>
              Close Preview
            </Button>
          ) : null}
        </View>
      </KindleView>
    </Overlay>
  );
}

// `section` lets the Toolkit page render one chapter at a time ('quick',
// 'carafe', 'ui', 'restart') or every chapter ('all').
export function PowerPersonalizationToolkit({ compact = false, section = 'all' }) {
  const extension = useExtension();
  const [uiFont, setUiFont] = useSetting('uiFont', 'kalam');
  const [homeBackground, setHomeBackground] = useSetting('homeBackground', 'none');
  const [restartTheme, setRestartTheme] = useSetting('restartTheme', 'editorial');
  const [restartQuote, setRestartQuote] = useSetting(
    'restartQuote',
    '“Every page in full Kaleido 3 color.”'
  );
  const [restartOwnerName, setRestartOwnerName] = useSetting(
    'restartOwnerName',
    'My Kindle'
  );
  const [restartShowGreeting, setRestartShowGreeting] = useSetting(
    'restartShowGreeting',
    true
  );
  const [vividEnabled, setVividEnabled] = useSetting('vividEnabled', true);
  const [customWallpapers, setCustomWallpapers] = useState([]);
  const [syncStatus, setSyncStatus] = useState('');

  const triggerFlashRefresh = useAction('flash-refresh');
  const fontFamily = resolveUiFontFamily(uiFont);

  const show = (id) => section === 'all' || section === id;
  const sectionHeader = (title, hint, accent) => (
    <ToolkitSectionHeader
      title={title}
      hint={hint}
      accent={accent}
      fontFamily={fontFamily}
    />
  );

  const scanWallpapers = useCallback(() => {
    if (typeof extension.exec !== 'function') return;
    extension
      .exec(['/bin/sh', `${extension.root}/system-customizer.sh`, 'scan-wallpapers'], {
        timeout: 8
      })
      .then((res) => {
        if (!res || !res.stdout) return;
        try {
          const parsed = JSON.parse(res.stdout.trim());
          if (Array.isArray(parsed)) setCustomWallpapers(parsed);
        } catch {
          // Ignore
        }
      })
      .catch(() => {});
  }, [extension]);

  useEffect(() => {
    scanWallpapers();
  }, [scanWallpapers]);

  function selectUiFont(nextFontId) {
    setUiFont(nextFontId);
    if (typeof extension.exec === 'function') {
      extension
        .exec(['/bin/sh', `${extension.root}/system-customizer.sh`, 'install-fonts'], {
          timeout: 8
        })
        .then(() => {
          setSyncStatus(
            nextFontId === 'kalam'
              ? 'Default Kindle UI font set to Kalam! Tap ↻ Restart UI below so already-cached stock tabs redraw in Kalam.'
              : `Default Kindle UI font set to ${nextFontId === 'bookerly' ? 'Bookerly' : 'Amazon Ember'}.`
          );
        })
        .catch(() => {});
    } else {
      setSyncStatus(
        nextFontId === 'kalam'
          ? 'Default Kindle UI font set to Kalam (applied live across Home, Library & tabs)!'
          : `Default Kindle UI font set to ${nextFontId === 'bookerly' ? 'Bookerly' : 'Amazon Ember'}!`
      );
    }
  }

  function cycleQuote() {
    const quotes = [
      '“Every page in full Kaleido 3 color.”',
      '“Default Kindle UI · Handcrafted in Kalam.”',
      '“Take a breath — reloading your Kindle.”',
      '“Colorsoft Toolkit · Firmware 5.20.3”'
    ];
    const idx = quotes.indexOf(restartQuote);
    setRestartQuote(quotes[(idx + 1) % quotes.length]);
  }

  function emitRestartScreen(mode) {
    extension.events.emit('colorsoft:trigger-restart-screen', { mode });
  }

  // "It fails to restart" escape hatch: diagnose the runtime/Upstart job and
  // force the Kindle UI back up without asking the user to reboot by hand.
  function repairRestart() {
    if (typeof extension.exec !== 'function') {
      setSyncStatus('Repair restart needs the device runtime (preview only).');
      return;
    }
    setSyncStatus('Checking the Kindle UI job…');
    extension
      .exec(['/bin/sh', `${extension.root}/recover.sh`, 'restart'], {
        timeout: 60
      })
      .then((res) => {
        const out = (res && res.stdout ? res.stdout : '').trim();
        const lastLine = out ? out.split('\n').filter(Boolean).pop() : '';
        setSyncStatus(
          lastLine
            ? `Repair restart: ${lastLine}`
            : 'Repair restart finished — the Kindle UI should be back.'
        );
      })
      .catch(() => {
        setSyncStatus(
          'Repair restart could not run. Run recover.sh restart from a shell, or hold power for 40s.'
        );
      });
  }

  const allWallpapers = [
    ...HOME_BACKGROUNDS,
    ...customWallpapers.map((cw) => ({
      id: cw.id,
      label: cw.label,
      tag: 'CUSTOM',
      source: cw.uri,
      paperFallback: '#FFFFFF',
      accent: JEWEL_TONES.crimson
    }))
  ];

  return (
    <View style={{ width: '100%' }}>
      {show('quick')
        ? sectionHeader(
            'Quick Actions',
            'Instant, no-launcher changes to the live stock Kindle UI',
            JEWEL_TONES.crimson
          )
        : null}
      {show('quick') ? (
        <>
          {/* 1. Fast One-Tap Quick Actions Bar */}
          <View
            style={{
              width: '100%',
              borderWidth: 2,
              borderColor: '#000000',
              backgroundColor: '#FFFFFF',
              padding: 12,
              marginBottom: 14
            }}
          >
            <Text
              size={12}
              style={{
                fontWeight: 'bold',
                color: JEWEL_TONES.royalBlue,
                marginBottom: 8,
                fontFamily
              }}
            >
              DEFAULT KINDLE UI · INSTANT ACTIONS (NO EXTRA LAUNCHER)
            </Text>

            <View
              style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}
            >
              <View style={{ width: '50%', paddingHorizontal: 4, marginBottom: 8 }}>
                <NativeButton
                  accessibilityRole="button"
                  accessibilityLabel="Toggle Kalam UI Font"
                  type={0}
                  active={false}
                  onClicked={() => selectUiFont(uiFont === 'kalam' ? 'ember' : 'kalam')}
                  style={{
                    width: '100%',
                    borderWidth: 2,
                    borderColor: '#000000',
                    backgroundColor:
                      uiFont === 'kalam' ? JEWEL_TONES.royalBlue : '#FFFFFF',
                    paddingVertical: 10,
                    paddingHorizontal: 10,
                    alignItems: 'center'
                  }}
                >
                  <Text
                    size={14}
                    style={{
                      fontWeight: 'bold',
                      color: uiFont === 'kalam' ? '#FFFFFF' : '#000000',
                      backgroundColor:
                        uiFont === 'kalam' ? JEWEL_TONES.royalBlue : '#FFFFFF',
                      fontFamily: 'Kalam'
                    }}
                  >
                    {uiFont === 'kalam'
                      ? '✓ Kalam Default UI ON'
                      : 'Aa Use Kalam UI Font'}
                  </Text>
                </NativeButton>
              </View>

              <View style={{ width: '50%', paddingHorizontal: 4, marginBottom: 8 }}>
                <NativeButton
                  accessibilityRole="button"
                  accessibilityLabel="Flash Refresh Screen"
                  type={0}
                  active={false}
                  onClicked={() => triggerFlashRefresh()}
                  style={{
                    width: '100%',
                    borderWidth: 2,
                    borderColor: '#000000',
                    backgroundColor: '#FFFFFF',
                    paddingVertical: 10,
                    paddingHorizontal: 10,
                    alignItems: 'center'
                  }}
                >
                  <Text
                    size={14}
                    style={{ fontWeight: 'bold', color: '#000000', fontFamily }}
                  >
                    ⚡ Clear Ghosting
                  </Text>
                </NativeButton>
              </View>

              <View style={{ width: '50%', paddingHorizontal: 4 }}>
                <NativeButton
                  accessibilityRole="button"
                  accessibilityLabel="Return to Stock Kindle Home"
                  type={0}
                  active={false}
                  onClicked={() =>
                    extension.navigate('app://com.lab126.KPPMainApp/?view=KPP_HOME')
                  }
                  style={{
                    width: '100%',
                    borderWidth: 2,
                    borderColor: '#000000',
                    backgroundColor: '#FFFFFF',
                    paddingVertical: 10,
                    paddingHorizontal: 10,
                    alignItems: 'center'
                  }}
                >
                  <Text
                    size={14}
                    style={{ fontWeight: 'bold', color: '#000000', fontFamily }}
                  >
                    ⌂ Back to Kindle Home
                  </Text>
                </NativeButton>
              </View>

              <View style={{ width: '50%', paddingHorizontal: 4 }}>
                <NativeButton
                  accessibilityRole="button"
                  accessibilityLabel="Fast Restart Kindle UI"
                  type={0}
                  active={false}
                  onClicked={() => emitRestartScreen('ui')}
                  style={{
                    width: '100%',
                    borderWidth: 2,
                    borderColor: '#000000',
                    backgroundColor: JEWEL_TONES.crimson,
                    paddingVertical: 10,
                    paddingHorizontal: 10,
                    alignItems: 'center'
                  }}
                >
                  <Text
                    size={14}
                    style={{
                      fontWeight: 'bold',
                      color: '#FFFFFF',
                      backgroundColor: JEWEL_TONES.crimson,
                      fontFamily
                    }}
                  >
                    ↻ Apply & Restart UI
                  </Text>
                </NativeButton>
              </View>
            </View>

            {syncStatus ? (
              <Text
                size={13}
                style={{
                  color: JEWEL_TONES.emerald,
                  fontWeight: 'bold',
                  marginTop: 8,
                  fontFamily
                }}
              >
                {syncStatus}
              </Text>
            ) : null}
          </View>
        </>
      ) : null}

      {show('carafe')
        ? sectionHeader(
            'Newest 2026 Kindle UI',
            'Carafe navigation, LaunchPad home cards & library organization',
            JEWEL_TONES.royalBlue
          )
        : null}
      {show('carafe') ? (
        <>
          {/* 1.5 Newest 2026 Kindle UI ("Carafe" · 5.20.3) */}
          <Carafe2026FeatureCard
            fontFamily={fontFamily}
            onTriggerRestart={(mode) => emitRestartScreen(mode)}
          />
        </>
      ) : null}

      {show('ui')
        ? sectionHeader(
            'Look & Feel',
            'Typography, stock Home wallpapers and reading color',
            JEWEL_TONES.emerald
          )
        : null}
      {show('ui') ? (
        <>
          {/* 2. Default Kindle UI Font Engine (Kalam / Bookerly / Stock Ember) */}
          <View
            style={{
              width: '100%',
              borderWidth: 2,
              borderColor: '#000000',
              backgroundColor: '#FFFFFF',
              padding: 14,
              marginBottom: 14
            }}
          >
            <Text
              variant="title"
              size={19}
              style={{ color: '#000000', marginBottom: 4, fontFamily }}
            >
              Default Kindle UI Font (Stock Home, Library & Menus)
            </Text>
            <Text size={13} style={{ color: '#333333', marginBottom: 10, fontFamily }}>
              Hooks Pango & React Native text directly inside stock `KPPMainApp` and
              Status Bar — zero custom launcher required.
            </Text>

            <View style={{ flexDirection: 'row', marginHorizontal: -4 }}>
              {UI_FONT_OPTIONS.map((opt) => {
                const active = uiFont === opt.id;
                const bg = active ? '#000000' : '#FFFFFF';
                const fg = active ? '#FFFFFF' : '#000000';
                return (
                  <View key={opt.id} style={{ width: '33.333%', paddingHorizontal: 4 }}>
                    <NativeButton
                      accessibilityRole="button"
                      accessibilityLabel={`Select font ${opt.label}`}
                      type={0}
                      active={false}
                      onClicked={() => selectUiFont(opt.id)}
                      style={{
                        width: '100%',
                        borderWidth: 2,
                        borderColor: '#000000',
                        backgroundColor: bg,
                        padding: 10,
                        alignItems: 'flex-start'
                      }}
                    >
                      <Text
                        size={20}
                        style={{
                          fontWeight: 'bold',
                          color: fg,
                          backgroundColor: bg,
                          fontFamily: opt.family,
                          marginBottom: 2
                        }}
                      >
                        Aa Bb
                      </Text>
                      <Text
                        size={13}
                        numberOfLines={1}
                        style={{
                          fontWeight: 'bold',
                          color: fg,
                          backgroundColor: bg,
                          fontFamily: opt.family
                        }}
                      >
                        {opt.label}
                      </Text>
                    </NativeButton>
                  </View>
                );
              })}
            </View>
          </View>

          {/* 3. Custom Wallpaper for Stock Kindle Home Screen */}
          <View
            style={{
              width: '100%',
              borderWidth: 2,
              borderColor: '#000000',
              backgroundColor: '#FFFFFF',
              padding: 14,
              marginBottom: 14
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 4
              }}
            >
              <Text variant="title" size={19} style={{ color: '#000000', fontFamily }}>
                Stock Kindle Home Screen Background
              </Text>
              <NativeButton
                accessibilityRole="button"
                accessibilityLabel="Rescan /mnt/us/wallpapers"
                type={0}
                active={false}
                onClicked={scanWallpapers}
                style={{
                  borderWidth: 2,
                  borderColor: '#000000',
                  backgroundColor: '#FFFFFF',
                  paddingHorizontal: 8,
                  paddingVertical: 3
                }}
              >
                <Text
                  size={12}
                  style={{ fontWeight: 'bold', color: '#000000', fontFamily }}
                >
                  ↻ Scan /mnt/us/wallpapers
                </Text>
              </NativeButton>
            </View>
            <Text size={13} style={{ color: '#333333', marginBottom: 10, fontFamily }}>
              Layers a custom Kaleido 3 wallpaper behind your real stock Kindle Home
              feed (books open 100% natively). Drop any `.png`/`.jpg` into
              `/mnt/us/wallpapers/`.
            </Text>

            <View
              style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}
            >
              {allWallpapers.map((wp) => {
                const active = homeBackground === wp.id;
                const pillBg = active ? '#000000' : wp.accent;
                return (
                  <View
                    key={wp.id}
                    style={{ width: '50%', paddingHorizontal: 4, marginBottom: 8 }}
                  >
                    <NativeButton
                      accessibilityRole="button"
                      accessibilityLabel={`Wallpaper ${wp.label}`}
                      type={0}
                      active={false}
                      onClicked={() => setHomeBackground(wp.id)}
                      style={{
                        width: '100%',
                        borderWidth: active ? 3 : 2,
                        borderColor: '#000000',
                        backgroundColor: '#FFFFFF',
                        alignItems: 'stretch'
                      }}
                    >
                      <View
                        style={{
                          width: '100%',
                          height: 64,
                          backgroundColor: wp.paperFallback,
                          borderBottomWidth: 2,
                          borderColor: '#000000',
                          overflow: 'hidden',
                          justifyContent: 'center',
                          alignItems: 'center'
                        }}
                      >
                        {wp.source ? (
                          <Image
                            source={wp.source}
                            resizeMode="cover"
                            invertInDarkMode={false}
                            style={{ width: '100%', height: 64 }}
                          />
                        ) : (
                          <Text
                            size={12}
                            style={{ fontWeight: 'bold', color: '#333333', fontFamily }}
                          >
                            Stock White Surface
                          </Text>
                        )}
                      </View>
                      <View
                        style={{
                          paddingHorizontal: 8,
                          paddingVertical: 6,
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center'
                        }}
                      >
                        <Text
                          size={13}
                          numberOfLines={1}
                          style={{
                            flex: 1,
                            fontWeight: 'bold',
                            color: '#000000',
                            marginRight: 6,
                            fontFamily
                          }}
                        >
                          {wp.label}
                        </Text>
                        <View
                          style={{
                            backgroundColor: pillBg,
                            paddingHorizontal: 6,
                            paddingVertical: 2
                          }}
                        >
                          <Text
                            size={10}
                            style={{
                              fontWeight: 'bold',
                              color: '#FFFFFF',
                              backgroundColor: pillBg,
                              fontFamily
                            }}
                          >
                            {active ? 'ON' : wp.tag}
                          </Text>
                        </View>
                      </View>
                    </NativeButton>
                  </View>
                );
              })}
            </View>
          </View>
        </>
      ) : null}

      {show('restart')
        ? sectionHeader(
            'Restart & Power',
            'Personalized splash screen plus fast UI reload and full reboot',
            JEWEL_TONES.amber
          )
        : null}
      {show('restart') ? (
        <>
          {/* 4. Customized Restart Screen Designer & Power Controls */}
          <View
            style={{
              width: '100%',
              borderWidth: 2,
              borderColor: '#000000',
              backgroundColor: '#FFFFFF',
              padding: 14,
              marginBottom: 14
            }}
          >
            <Text
              variant="title"
              size={19}
              style={{ color: '#000000', marginBottom: 4, fontFamily }}
            >
              Customized Restart Screen & Power Controls
            </Text>
            <Text size={13} style={{ color: '#333333', marginBottom: 10, fontFamily }}>
              Customize your Kindle restart splash (or place
              `/mnt/us/wallpapers/restart.png` for custom `eips` boot art).
            </Text>

            <View
              style={{ flexDirection: 'row', marginHorizontal: -4, marginBottom: 10 }}
            >
              {RESTART_THEMES.map((rt) => {
                const active = restartTheme === rt.id;
                const bg = active ? rt.accent : '#FFFFFF';
                const fg = active ? '#FFFFFF' : '#000000';
                return (
                  <View key={rt.id} style={{ width: '33.333%', paddingHorizontal: 4 }}>
                    <NativeButton
                      accessibilityRole="button"
                      accessibilityLabel={`Restart screen ${rt.label}`}
                      type={0}
                      active={false}
                      onClicked={() => setRestartTheme(rt.id)}
                      style={{
                        width: '100%',
                        borderWidth: 2,
                        borderColor: '#000000',
                        backgroundColor: bg,
                        padding: 8,
                        alignItems: 'center'
                      }}
                    >
                      <Text
                        size={12}
                        numberOfLines={1}
                        style={{
                          fontWeight: 'bold',
                          color: fg,
                          backgroundColor: bg,
                          fontFamily
                        }}
                      >
                        {active ? `✓ ${rt.label}` : rt.label}
                      </Text>
                    </NativeButton>
                  </View>
                );
              })}
            </View>

            <NativeButton
              accessibilityRole="button"
              accessibilityLabel="Cycle restart screen motto"
              type={0}
              active={false}
              onClicked={cycleQuote}
              style={{
                width: '100%',
                borderWidth: 2,
                borderColor: '#000000',
                backgroundColor: '#F8F8F8',
                paddingHorizontal: 10,
                paddingVertical: 8,
                marginBottom: 10,
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
            >
              <Text
                size={13}
                numberOfLines={1}
                style={{
                  flex: 1,
                  fontWeight: 'bold',
                  color: '#000000',
                  backgroundColor: '#F8F8F8',
                  marginRight: 8,
                  fontFamily
                }}
              >
                Splash Quote: {restartQuote}
              </Text>
              <Text
                size={12}
                style={{
                  fontWeight: 'bold',
                  color: JEWEL_TONES.royalBlue,
                  backgroundColor: '#F8F8F8',
                  fontFamily
                }}
              >
                Tap to change ›
              </Text>
            </NativeButton>

            <View
              style={{
                borderWidth: 2,
                borderColor: '#000000',
                backgroundColor: '#F8F8F8',
                padding: 10,
                marginBottom: 10
              }}
            >
              <Text
                size={12}
                style={{
                  fontWeight: 'bold',
                  color: JEWEL_TONES.royalBlue,
                  backgroundColor: '#F8F8F8',
                  marginBottom: 6,
                  fontFamily
                }}
              >
                PERSONALIZE YOUR RESTART SCREEN
              </Text>
              <View
                style={{ flexDirection: 'row', marginHorizontal: -4, marginBottom: 4 }}
              >
                <View style={{ width: '50%', paddingHorizontal: 4 }}>
                  <NativeButton
                    accessibilityRole="button"
                    accessibilityLabel="Change the name shown on the restart screen"
                    onPress={() => setRestartOwnerName(nextOwnerName(restartOwnerName))}
                    style={{
                      width: '100%',
                      borderWidth: 2,
                      borderColor: '#000000',
                      backgroundColor: '#FFFFFF',
                      paddingHorizontal: 8,
                      paddingVertical: 7
                    }}
                  >
                    <Text size={11} style={{ color: '#555555', fontFamily }}>
                      Signed by
                    </Text>
                    <Text
                      size={14}
                      numberOfLines={1}
                      style={{ fontWeight: 'bold', color: '#000000', fontFamily }}
                    >
                      {restartOwnerName || 'My Kindle'} ›
                    </Text>
                  </NativeButton>
                </View>
                <View style={{ width: '50%', paddingHorizontal: 4 }}>
                  <NativeButton
                    accessibilityRole="button"
                    accessibilityLabel="Toggle the time-of-day greeting"
                    onPress={() => setRestartShowGreeting(!restartShowGreeting)}
                    style={{
                      width: '100%',
                      borderWidth: 2,
                      borderColor: '#000000',
                      backgroundColor: restartShowGreeting
                        ? JEWEL_TONES.emerald
                        : '#FFFFFF',
                      paddingHorizontal: 8,
                      paddingVertical: 7
                    }}
                  >
                    <Text
                      size={11}
                      style={{
                        color: restartShowGreeting ? '#FFFFFF' : '#555555',
                        backgroundColor: restartShowGreeting
                          ? JEWEL_TONES.emerald
                          : '#FFFFFF',
                        fontFamily
                      }}
                    >
                      Greeting
                    </Text>
                    <Text
                      size={14}
                      numberOfLines={1}
                      style={{
                        fontWeight: 'bold',
                        color: restartShowGreeting ? '#FFFFFF' : '#000000',
                        backgroundColor: restartShowGreeting
                          ? JEWEL_TONES.emerald
                          : '#FFFFFF',
                        fontFamily
                      }}
                    >
                      {restartShowGreeting ? '✓ On' : 'Off'}
                    </Text>
                  </NativeButton>
                </View>
              </View>
              <Text
                size={12}
                style={{ color: '#333333', backgroundColor: '#F8F8F8', fontFamily }}
              >
                Splash shows “{resolveGreeting(new Date())},{' '}
                {restartOwnerName || 'My Kindle'}.”, the live clock &amp; today’s date.
              </Text>
            </View>

            <View style={{ flexDirection: 'row', marginHorizontal: -4 }}>
              <View style={{ width: '33.333%', paddingHorizontal: 4 }}>
                <NativeButton
                  accessibilityRole="button"
                  accessibilityLabel="Preview Restart Screen"
                  type={0}
                  active={false}
                  onClicked={() => emitRestartScreen('preview')}
                  style={{
                    width: '100%',
                    borderWidth: 2,
                    borderColor: '#000000',
                    backgroundColor: '#FFFFFF',
                    paddingVertical: 10,
                    alignItems: 'center'
                  }}
                >
                  <Text
                    size={13}
                    style={{ fontWeight: 'bold', color: '#000000', fontFamily }}
                  >
                    👁 Preview
                  </Text>
                </NativeButton>
              </View>

              <View style={{ width: '33.333%', paddingHorizontal: 4 }}>
                <NativeButton
                  accessibilityRole="button"
                  accessibilityLabel="Fast Restart UI"
                  type={0}
                  active={false}
                  onClicked={() => emitRestartScreen('ui')}
                  style={{
                    width: '100%',
                    borderWidth: 2,
                    borderColor: '#000000',
                    backgroundColor: JEWEL_TONES.royalBlue,
                    paddingVertical: 10,
                    alignItems: 'center'
                  }}
                >
                  <Text
                    size={13}
                    style={{
                      fontWeight: 'bold',
                      color: '#FFFFFF',
                      backgroundColor: JEWEL_TONES.royalBlue,
                      fontFamily
                    }}
                  >
                    ↻ Restart UI
                  </Text>
                </NativeButton>
              </View>

              <View style={{ width: '33.333%', paddingHorizontal: 4 }}>
                <NativeButton
                  accessibilityRole="button"
                  accessibilityLabel="Full Reboot Kindle"
                  type={0}
                  active={false}
                  onClicked={() => emitRestartScreen('device')}
                  style={{
                    width: '100%',
                    borderWidth: 2,
                    borderColor: '#000000',
                    backgroundColor: '#000000',
                    paddingVertical: 10,
                    alignItems: 'center'
                  }}
                >
                  <Text
                    size={13}
                    style={{
                      fontWeight: 'bold',
                      color: '#FFFFFF',
                      backgroundColor: '#000000',
                      fontFamily
                    }}
                  >
                    ⏻ Reboot Kindle
                  </Text>
                </NativeButton>
              </View>
            </View>

            <NativeButton
              accessibilityRole="button"
              accessibilityLabel="Repair Failed Restart"
              type={0}
              active={false}
              onClicked={repairRestart}
              style={{
                width: '100%',
                borderWidth: 2,
                borderColor: '#000000',
                backgroundColor: JEWEL_TONES.amber,
                paddingVertical: 10,
                marginTop: 8,
                alignItems: 'center'
              }}
            >
              <Text
                size={13}
                style={{
                  fontWeight: 'bold',
                  color: '#000000',
                  fontFamily
                }}
              >
                ⚒ Kindle UI didn't come back? Repair Restart
              </Text>
            </NativeButton>

            {syncStatus ? (
              <Text
                size={12}
                style={{
                  color: '#333333',
                  marginTop: 6,
                  textAlign: 'center',
                  fontFamily
                }}
              >
                {syncStatus}
              </Text>
            ) : null}
          </View>
        </>
      ) : null}

      {!compact ? <StartupSafetyCard fontFamily={fontFamily} /> : null}

      {!compact ? (
        <View
          style={{
            width: '100%',
            borderWidth: 2,
            borderColor: '#000000',
            backgroundColor: '#FFFFFF',
            paddingHorizontal: 14,
            marginBottom: 14
          }}
        >
          <SettingsRow
            title="Master Colorsoft Vivid UI"
            description="High-contrast 2px Kaleido borders and zero gray washout across stock Kindle dialogs."
            style={{ borderBottomWidth: 0, minHeight: 82, paddingVertical: 12 }}
          >
            <SettingsToggle
              value={vividEnabled}
              onValueChange={(next) => setVividEnabled(next)}
            />
          </SettingsRow>
        </View>
      ) : null}
    </View>
  );
}

export function FlashRefreshOverlay() {
  const [phase, setPhase] = useState('idle');

  useEvent('colorsoft:flash-waveform', () => {
    setPhase('black');
    setTimeout(() => setPhase('white'), 140);
    setTimeout(() => setPhase('idle'), 280);
  });

  if (phase === 'idle') return null;
  const inverted = phase === 'black';

  return (
    <Overlay
      visible={true}
      style={{
        backgroundColor: inverted ? '#000000' : '#FFFFFF',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 4,
        borderColor: inverted ? '#FFFFFF' : '#000000'
      }}
    >
      <KindleView name="colorsoft-flash-banner">
        <Text
          variant="title"
          size={24}
          style={{
            color: inverted ? '#FFFFFF' : '#000000',
            backgroundColor: inverted ? '#000000' : '#FFFFFF',
            fontWeight: 'bold'
          }}
        >
          KALEIDO 3 FULL WAVEFORM REFRESH
        </Text>
      </KindleView>
    </Overlay>
  );
}

export function ColorsoftSettingsPage({
  NavigationRow,
  ToggleRow,
  PageContainer,
  Separator
}) {
  const extension = useExtension();
  const [vividEnabled, setVividEnabled] = useSetting('vividEnabled', true);
  const [themePreset, setThemePreset] = useSetting('themePreset', 'vivid-editorial');
  const [highlightSwatch, setHighlightSwatch] = useSetting(
    'highlightSwatch',
    'sunburst-amber'
  );
  const [uiFont, setUiFont] = useSetting('uiFont', 'kalam');
  const [ui2026Enabled, setUi2026Enabled] = useSetting('ui2026Enabled', true);
  const [ui2026ExitFix, setUi2026ExitFix] = useSetting('ui2026ExitFix', true);
  const [homeBackground, setHomeBackground] = useSetting('homeBackground', 'none');
  const [restartTheme, setRestartTheme] = useSetting('restartTheme', 'editorial');
  const [restartShowGreeting, setRestartShowGreeting] = useSetting(
    'restartShowGreeting',
    true
  );
  const triggerFlashRefresh = useAction('flash-refresh');
  const [flashing, setFlashing] = useState(false);

  const palette = resolvePalette(vividEnabled, themePreset);
  const presetOrder = ['vivid-editorial', 'high-contrast-ink', 'warm-sepia'];
  const fontOrder = ['kalam', 'bookerly', 'ember'];
  const bgOrder = ['none', 'bauhaus-grid', 'botanical-cream', 'kyoto-horizon'];
  const restartOrder = ['editorial', 'kyoto', 'minimal'];

  const currentPresetObj =
    THEME_PRESETS[themePreset] || THEME_PRESETS['vivid-editorial'];
  const currentSwatchObj =
    HIGHLIGHT_SWATCHES.find((item) => item.id === highlightSwatch) ||
    HIGHLIGHT_SWATCHES[0];
  const currentFontObj =
    UI_FONT_OPTIONS.find((item) => item.id === uiFont) || UI_FONT_OPTIONS[0];
  const currentBgObj =
    HOME_BACKGROUNDS.find((item) => item.id === homeBackground) || HOME_BACKGROUNDS[0];
  const currentRestartObj =
    RESTART_THEMES.find((item) => item.id === restartTheme) || RESTART_THEMES[0];

  function handleFlash() {
    if (flashing) return;
    setFlashing(true);
    Promise.resolve(triggerFlashRefresh()).finally(() => {
      setTimeout(() => setFlashing(false), 420);
    });
  }

  return (
    <PageContainer testID="settingsapp.kppmods.colorsoft-pro">
      <GroupHeader
        title="Colorsoft Power Toolkit"
        hint="Live stock Kindle Home, Library & menus — no launcher needed"
      />
      <NavigationRow
        widgetId="colorsoft-pro-open-toolkit"
        title="Open Colorsoft Power Toolkit →"
        description="Chaptered picker for the 2026 Carafe UI, Kalam UI font, Home wallpapers, restart splash and Kaleido presets."
        onPress={() =>
          extension.navigate(
            'app://com.lab126.KPPMainApp/?view=KPP_MOD_COLORSOFT_PRO_VIVID_STUDIO'
          )
        }
      />
      <Separator />

      <GroupHeader
        title="2026 Carafe UI"
        hint="Firmware 5.20.3 · reversible with automatic /var/local backup"
      />
      <ToggleRow
        widgetId="colorsoft-pro-2026-ui"
        title="Newest 2026 Kindle UI (“Carafe” · 5.20.3)"
        description="Unlocks Carafe Left Sidebar, Swipe-Up Task Switcher, Jump Back In Home cards, and Library Genres/Tags."
        currentState={ui2026Enabled}
        onPress={() => {
          const next = !ui2026Enabled;
          setUi2026Enabled(next);
          if (typeof extension.exec === 'function') {
            const scriptPath = `${extension.root}/enable-2026-ui.sh`;
            extension
              .exec(
                [
                  '/bin/sh',
                  scriptPath,
                  'write-settings',
                  JSON.stringify({ ui2026Enabled: next })
                ],
                { timeout: 8 }
              )
              .then(() =>
                extension.exec(
                  [
                    '/bin/sh',
                    scriptPath,
                    next ? 'enable-and-reload' : 'disable-and-reload'
                  ],
                  { timeout: 10 }
                )
              )
              .catch(() => {});
          }
        }}
      />
      <Separator />
      <ToggleRow
        widgetId="colorsoft-pro-2026-exit-fix"
        title="Collection Escape Fix"
        description="Back button + visible Carafe sidebar inside collections and book collections, so you can always leave them."
        currentState={ui2026ExitFix}
        onPress={() => setUi2026ExitFix(!ui2026ExitFix)}
      />
      <Separator />

      <GroupHeader
        title="Typography & Home"
        hint="Applied instantly to the live stock Kindle UI"
      />
      <NavigationRow
        widgetId="colorsoft-pro-ui-font"
        title={`Default Kindle UI Font: ${currentFontObj.label}`}
        description="Tap to cycle Kalam (Handcrafted), Bookerly Serif, and Amazon Ember across stock Kindle UI."
        onPress={() =>
          setUiFont(fontOrder[(fontOrder.indexOf(uiFont) + 1) % fontOrder.length])
        }
      />
      <Separator />
      <NavigationRow
        widgetId="colorsoft-pro-home-bg"
        title={`Stock Home Wallpaper: ${currentBgObj.label}`}
        description="Tap to cycle built-in Kaleido 3 wallpapers behind stock Kindle Home (or pick /mnt/us/wallpapers in Toolkit)."
        onPress={() =>
          setHomeBackground(
            bgOrder[(bgOrder.indexOf(homeBackground) + 1) % bgOrder.length]
          )
        }
      />
      <Separator />

      <GroupHeader
        title="Restart Screen"
        hint="Personalized splash greeting, quote and art"
      />
      <NavigationRow
        widgetId="colorsoft-pro-restart-theme"
        title={`Custom Restart Screen: ${currentRestartObj.label}`}
        description="Tap to cycle custom restart & reboot screen artwork."
        onPress={() =>
          setRestartTheme(
            restartOrder[(restartOrder.indexOf(restartTheme) + 1) % restartOrder.length]
          )
        }
      />
      <Separator />
      <ToggleRow
        widgetId="colorsoft-pro-restart-greeting"
        title="Time-of-day Greeting on Splash"
        description="Shows a personal greeting, the live clock and today’s date while Kindle restarts."
        currentState={restartShowGreeting}
        onPress={() => setRestartShowGreeting(!restartShowGreeting)}
      />
      <Separator />

      <GroupHeader
        title="Color & Calibration"
        hint="Kaleido 3 Vivid presets, reading highlights and ghosting checks"
      />
      <ToggleRow
        widgetId="colorsoft-pro-vivid-master"
        title="Colorsoft Vivid UI Overrides"
        description="Enable flat high-contrast surfaces, crisp 2px borders, and jewel-tone accents across stock dialogs."
        currentState={vividEnabled}
        onPress={() => setVividEnabled(!vividEnabled)}
      />
      <Separator />

      <NavigationRow
        widgetId="colorsoft-pro-theme-preset"
        title={`Theme Preset: ${currentPresetObj.label}`}
        description="Tap to cycle Vivid Editorial, High-Contrast Ink, and Warm Sepia."
        disabled={!vividEnabled}
        onPress={() =>
          setThemePreset(
            presetOrder[(presetOrder.indexOf(themePreset) + 1) % presetOrder.length]
          )
        }
      />
      <Separator />

      <NavigationRow
        widgetId="colorsoft-pro-highlight-preset"
        title={`Highlight Swatch: ${currentSwatchObj.name}`}
        description="Tap to cycle Kaleido 3 high-contrast reading highlight presets."
        disabled={!vividEnabled}
        onPress={() => {
          const idx = HIGHLIGHT_SWATCHES.findIndex(
            (item) => item.id === highlightSwatch
          );
          setHighlightSwatch(
            HIGHLIGHT_SWATCHES[(idx + 1) % HIGHLIGHT_SWATCHES.length].id
          );
        }}
      />
      <Separator />

      <CalibrationStrip
        palette={palette}
        onFlashRefresh={handleFlash}
        flashing={flashing}
        fontFamily={resolveUiFontFamily(uiFont)}
      />
      <Divider thickness={2} color="#000000" />
    </PageContainer>
  );
}
