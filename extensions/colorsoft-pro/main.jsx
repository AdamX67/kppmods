import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import {
  Button,
  Divider,
  KindleProvider,
  RadioGroup,
  SettingsRow,
  SettingsToggle,
  Text,
  View as KindleView
} from 'react-kindle';
import { useAction, useExtension, useSetting } from '@kppmods/react';
import {
  CalibrationStrip,
  ColorsoftSettingsPage,
  CustomRestartSplashOverlay,
  FlashRefreshOverlay,
  HighlightPalettePicker,
  PowerPersonalizationToolkit
} from './VividTools';
import {
  HOME_BACKGROUNDS,
  JEWEL_TONES,
  THEME_PRESETS,
  resolvePalette,
  resolveUiFontFamily
} from './palette';
import { install2026CarafeEnhancements } from './carafe2026';

// Preserve Kindle's private PUA symbol/icon fonts so glyphs never turn into boxes.
function isSymbolFont(family) {
  if (!family) return false;
  return /Symbol|Icon|Mono|Code|Math|Dingbat|Emoji/i.test(String(family));
}

function resolveWallpaperUri(extension, homeBackground) {
  if (!homeBackground || homeBackground === 'none') return null;
  if (homeBackground.indexOf('custom:') === 0) {
    return `file://${homeBackground.slice(7)}`;
  }
  const found = HOME_BACKGROUNDS.find((item) => item.id === homeBackground);
  if (!found || !found.source) return null;
  if (typeof found.source === 'string') return found.source;
  if (found.source && found.source.uri) return found.source.uri;
  return null;
}

// Patch default Kindle React / React Native UI so:
// 1. All stock `ReactNative.Text` components in Home, Library, Quick Settings,
//    Settings, and Chrome menus render in Kalam (or Bookerly) dynamically!
// 2. Stock Kindle Home (`KPP_HOME.renderHomeFeed`) keeps 100% of Amazon's real
//    book opening & layout while layering your custom wallpaper cleanly behind it!
function installDefaultKindleUiEnhancer(extension) {
  const { React, RN } = extension;
  if (!React || !RN) return;

  // 1. Safe React.createElement font enhancer for stock RN.Text
  if (!React.__colorsoftFontPatched) {
    const origCreateElement = React.createElement;
    const NativeText = RN.Text;
    React.__colorsoftFontPatched = true;
    React.createElement = function colorsoftCreateElement(type, props) {
      try {
        const activeFont = extension.settings.get('uiFont', 'kalam');
        const family = resolveUiFontFamily(activeFont);
        if (family && NativeText && type === NativeText) {
          const prevStyle = props && props.style;
          let skip = false;
          if (prevStyle) {
            const flat =
              RN.StyleSheet && typeof RN.StyleSheet.flatten === 'function'
                ? RN.StyleSheet.flatten(prevStyle)
                : prevStyle;
            if (flat && isSymbolFont(flat.fontFamily)) {
              skip = true;
            }
          }
          if (!skip) {
            const nextProps = Object.assign({}, props || {}, {
              style: prevStyle
                ? [prevStyle, { fontFamily: family }]
                : { fontFamily: family }
            });
            const args = [type, nextProps];
            for (let i = 2; i < arguments.length; i += 1) {
              args.push(arguments[i]);
            }
            return origCreateElement.apply(this, args);
          }
        }
      } catch {
        // Always fall through cleanly to stock React.createElement
      }
      return origCreateElement.apply(this, arguments);
    };

    extension.onDispose(() => {
      React.createElement = origCreateElement;
      delete React.__colorsoftFontPatched;
    });
  }

  // 2. Non-destructive Stock Kindle Home Wallpaper Layer (`KPP_HOME.renderHomeFeed`)
  //    Never replaces stock Home — calls `origRenderHomeFeed` directly so stock book
  //    covers, Library, and Whispersync work 100% natively!
  try {
    if (typeof extension.module === 'function') {
      const viewsMod = extension.module(
        'views',
        (m) => m && m.KPPViews && m.KPPViews.KPP_HOME
      );
      const proto =
        viewsMod &&
        viewsMod.KPPViews.KPP_HOME.component &&
        viewsMod.KPPViews.KPP_HOME.component.prototype;
      if (proto && typeof proto.renderHomeFeed === 'function' && !proto.__colorsoftBg) {
        const origRenderHomeFeed = proto.renderHomeFeed;
        proto.__colorsoftBg = true;
        proto.renderHomeFeed = function colorsoftStockHomeFeed() {
          const stockFeed = origRenderHomeFeed.apply(this, arguments);
          const bgId = extension.settings.get('homeBackground', 'none');
          const uri = resolveWallpaperUri(extension, bgId);
          if (!uri || !RN.Image || !RN.View) return stockFeed;
          return React.createElement(
            RN.View,
            { style: { flex: 1 } },
            React.createElement(RN.Image, {
              source: typeof uri === 'string' ? { uri } : uri,
              resizeMode: 'cover',
              style: {
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                width: '100%',
                height: '100%'
              }
            }),
            stockFeed
          );
        };
        extension.onDispose(() => {
          proto.renderHomeFeed = origRenderHomeFeed;
          delete proto.__colorsoftBg;
        });
      }
    }
  } catch {
    // Safe no-op in browser preview (preview handles Home wallpaper directly)
  }
}

// Small segmented chip used for the Toolkit chapter navigation.
function NativeChip({ label, active, onPress, colors, fontFamily }) {
  const background = active ? '#000000' : '#FFFFFF';
  const foreground = active ? '#FFFFFF' : (colors && colors.ink) || '#000000';
  return (
    <Text
      size={12}
      onPress={onPress}
      accessibilityRole="button"
      suppressHighlighting
      style={{
        borderWidth: 1.5,
        borderColor: '#000000',
        backgroundColor: background,
        color: foreground,
        paddingHorizontal: 10,
        paddingVertical: 5,
        fontWeight: 'bold',
        letterSpacing: 0.4,
        overflow: 'hidden',
        fontFamily
      }}
    >
      {label}
    </Text>
  );
}

function VividQuickStudio() {
  const extension = useExtension();
  const [vividEnabled, setVividEnabled] = useSetting('vividEnabled', true);
  const [themePreset, setThemePreset] = useSetting('themePreset', 'vivid-editorial');
  const [highlightSwatch, setHighlightSwatch] = useSetting(
    'highlightSwatch',
    'sunburst-amber'
  );
  const [uiFont] = useSetting('uiFont', 'kalam');
  const triggerFlashRefresh = useAction('flash-refresh');
  const [flashing, setFlashing] = useState(false);
  const [section, setSection] = useState('all');

  const palette = resolvePalette(vividEnabled, themePreset);
  const fontFamily = resolveUiFontFamily(uiFont);

  function handleFlash() {
    if (flashing) return;
    setFlashing(true);
    Promise.resolve(triggerFlashRefresh()).finally(() => {
      setTimeout(() => setFlashing(false), 420);
    });
  }

  const openHome = () =>
    extension.navigate('app://com.lab126.KPPMainApp/?view=KPP_HOME');
  const openLibrary = () =>
    extension.navigate('app://com.lab126.KPPMainApp/?view=KPP_LIBRARY');
  const openSettings = () =>
    extension.navigate('app://com.lab126.KPPMainApp/?view=KPP_SETTINGS');

  const segmented = [
    { id: 'ui', label: 'Live UI', hint: 'Font · wallpaper' },
    { id: 'carafe', label: '2026 Carafe', hint: 'Sidebar & LaunchPad' },
    { id: 'restart', label: 'Restart & Power', hint: 'Splash · reboot' }
  ];
  const showSection = (id) => section === 'all' || section === id;

  return (
    <KindleProvider
      firmware={extension.firmware}
      applicationId="com.lab126.KPPMainApp"
      presentation="unified"
      fontScale={1}
    >
      <KindleView name="colorsoft-vivid-studio-root" style={{ flex: 1 }}>
        <ScrollView
          style={{ flex: 1, backgroundColor: palette.paper }}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 16,
            paddingBottom: 92,
            backgroundColor: palette.paper
          }}
        >
          <View
            style={{
              width: '100%',
              borderBottomWidth: 2,
              borderColor: '#000000',
              paddingBottom: 12,
              marginBottom: 12
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'flex-start'
              }}
            >
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text
                  size={11}
                  style={{
                    fontWeight: 'bold',
                    color: JEWEL_TONES.royalBlue,
                    letterSpacing: 0.8,
                    marginBottom: 2,
                    fontFamily
                  }}
                >
                  COLORSOFT PRO · FIRMWARE 5.20.3
                </Text>
                <Text
                  variant="title"
                  size={26}
                  style={{ color: '#000000', fontFamily }}
                >
                  Colorsoft Power Toolkit
                </Text>
                <Text size={13} style={{ color: palette.mutedInk, fontFamily }}>
                  Everything lives on your stock Kindle Home — pick a chapter below.
                </Text>
              </View>
            </View>

            {/* Chapter navigation: jump straight to the settings you need */}
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                marginTop: 10,
                marginHorizontal: -3
              }}
            >
              <View style={{ paddingHorizontal: 3, marginBottom: 6 }}>
                <NativeChip
                  label="All"
                  active={section === 'all'}
                  onPress={() => setSection('all')}
                  colors={palette}
                  fontFamily={fontFamily}
                />
              </View>
              {segmented.map((item) => (
                <View key={item.id} style={{ paddingHorizontal: 3, marginBottom: 6 }}>
                  <NativeChip
                    label={item.label}
                    active={section === item.id}
                    onPress={() => setSection(item.id)}
                    colors={palette}
                    fontFamily={fontFamily}
                  />
                </View>
              ))}
            </View>

            {/* Primary destinations, always one tap away */}
            <View style={{ flexDirection: 'row', marginHorizontal: -3 }}>
              {[
                { label: '⌂ Home', onPress: openHome },
                { label: '▤ Library', onPress: openLibrary },
                { label: '⚙ Settings', onPress: openSettings }
              ].map((item) => (
                <View key={item.label} style={{ flex: 1, paddingHorizontal: 3 }}>
                  <Button variant="secondary" onPress={item.onPress}>
                    {item.label}
                  </Button>
                </View>
              ))}
            </View>
          </View>

          {showSection('carafe') || showSection('ui') || showSection('restart') ? (
            <PowerPersonalizationToolkit compact />
          ) : null}

          <View
            style={{
              width: '100%',
              borderWidth: 2,
              borderColor: '#000000',
              backgroundColor: '#FFFFFF',
              paddingHorizontal: 14,
              marginBottom: 16
            }}
          >
            <SettingsRow
              title="Master Colorsoft Vivid UI"
              description="Toggle high-contrast Kaleido 3 theme overrides across stock Kindle UI and dialogs."
              style={{ borderBottomWidth: 0, minHeight: 88, paddingVertical: 14 }}
            >
              <SettingsToggle
                value={vividEnabled}
                onValueChange={(next) => setVividEnabled(next)}
              />
            </SettingsRow>
          </View>

          <View
            style={{
              width: '100%',
              borderWidth: 2,
              borderColor: '#000000',
              backgroundColor: '#FFFFFF',
              padding: 16,
              marginBottom: 16
            }}
          >
            <Text
              variant="title"
              size={19}
              style={{ color: '#000000', marginBottom: 8, fontFamily }}
            >
              Kaleido 3 Color Theme Presets
            </Text>
            <RadioGroup
              disabled={!vividEnabled}
              value={themePreset}
              onValueChange={(next) => setThemePreset(next)}
              options={Object.values(THEME_PRESETS).map((preset) => ({
                value: preset.id,
                label: `${preset.label} — ${preset.subtitle}`
              }))}
            />
          </View>

          <HighlightPalettePicker
            selectedSwatch={highlightSwatch}
            onSelectSwatch={(id) => setHighlightSwatch(id)}
            vividEnabled={vividEnabled}
            palette={palette}
            fontFamily={fontFamily}
          />

          <Divider thickness={2} color="#000000" style={{ marginVertical: 8 }} />
          <CalibrationStrip
            palette={palette}
            onFlashRefresh={handleFlash}
            flashing={flashing}
            fontFamily={fontFamily}
          />

          <CustomRestartSplashOverlay />
          <FlashRefreshOverlay />
        </ScrollView>
      </KindleView>
    </KindleProvider>
  );
}

export function activate(extension) {
  extension.icons.add({ id: 'vivid-off', path: 'assets/vivid-off.svg' });
  extension.icons.add({ id: 'vivid-on', path: 'assets/vivid-on.svg' });
  extension.icons.add({ id: 'flash-refresh', path: 'assets/flash-refresh.svg' });
  extension.icons.add({ id: 'restart', path: 'assets/restart.svg' });
  extension.icons.add({ id: 'toolkit', path: 'assets/toolkit.svg' });

  // Mirror bundled Kalam TTF fonts to /mnt/us/fonts on startup & launch post-ready
  // quickstepd UX-refresh shim when 2026 Carafe UI is enabled!
  if (typeof extension.exec === 'function') {
    // Reaching activate() proves the UI came up, so the native preload's
    // boot-attempt guard can clear its "pending" marker. Without this the
    // preload would assume the next boot is also failing and stay disabled.
    extension
      .exec(
        [
          '/bin/sh',
          '-c',
          'mkdir -p /mnt/us/colorsoft-pro && : > /mnt/us/colorsoft-pro/boot-ok'
        ],
        { timeout: 5 }
      )
      .catch(() => {});
    // Boot watchdog: if KPPMainApp ever aborts during startup, roll the 2026
    // hooks back automatically instead of leaving the device on the Amazon
    // "Application error" dialog until a manual restart.
    extension
      .exec(['/bin/sh', `${extension.root}/watchdog.sh`, 'arm'], { timeout: 6 })
      .catch(() => {});
    extension
      .exec(['/bin/sh', `${extension.root}/system-customizer.sh`, 'install-fonts'], {
        timeout: 8
      })
      .catch(() => {});

    if (extension.settings.get('ui2026Enabled', true)) {
      const ui2026Script = `${extension.root}/enable-2026-ui.sh`;
      const mirrorPayload = JSON.stringify({
        ui2026Enabled: extension.settings.get('ui2026Enabled', true),
        ui2026HomeLaunchpad: extension.settings.get('ui2026HomeLaunchpad', true),
        ui2026Genres: extension.settings.get('ui2026Genres', true),
        ui2026PdocCovers: extension.settings.get('ui2026PdocCovers', true),
        ui2026Workspace: extension.settings.get('ui2026Workspace', false),
        ui2026SearchWeblabs: extension.settings.get('ui2026SearchWeblabs', false),
        ui2026CloudWeblabs: extension.settings.get('ui2026CloudWeblabs', false),
        watchdogEnabled: extension.settings.get('watchdogEnabled', true),
        watchdogCrashThreshold: extension.settings.get('watchdogCrashThreshold', 2)
      });
      extension
        .exec(['/bin/sh', ui2026Script, 'write-settings', mirrorPayload], {
          timeout: 8
        })
        .catch(() => {});
      // Background post-ready quickstepd shim (waits 45s + TaskSwitcherDataProvider)
      extension
        .exec(
          [
            '/bin/sh',
            '-c',
            `nohup /bin/sh '${ui2026Script}' apply-quickstepd >/dev/null 2>&1 &`
          ],
          { timeout: 5 }
        )
        .catch(() => {});
    }
  }

  // Enhance stock Kindle UI in-place (keeps 100% default stock Home & Library!)
  installDefaultKindleUiEnhancer(extension);

  // Hidden route for the Power Toolkit & Vivid Studio (opened from Quick Settings,
  // Carafe Left Sidebar, Status Bar icon, three-dot menu, or Settings -> Extensions)
  const studioTabId = extension.tabs.add({
    id: 'vivid-studio',
    title: 'Colorsoft Toolkit',
    component: VividQuickStudio,
    footer: false
  });
  const studioRoute =
    'app://com.lab126.KPPMainApp/?view=KPP_MOD_' +
    studioTabId.replace(/[^a-zA-Z0-9]/g, '_').toUpperCase();

  // Inject 2026 Carafe Sidebar button, Quick Actions shortcuts, & V2 Home title guard
  install2026CarafeEnhancements(extension, studioRoute);

  // 1-Tap Status Bar icon right next to Wi-Fi & Battery (only when org.kppmods.statusbar is installed)
  try {
    const installedIds = (extension.packages() || []).map((p) => p.id);
    if (installedIds.indexOf('org.kppmods.statusbar') >= 0) {
      extension.status.add({
        id: 'toolkit-status',
        title: 'Colorsoft Toolkit',
        icon: 'colorsoft-pro:toolkit',
        uri: studioRoute
      });
    }
  } catch {
    // Safe if org.kppmods.statusbar is not active
  }

  // Actions for Quick Settings tiles
  extension.actions.add({
    id: 'toggle-vivid-ui',
    run: async () => {
      const next = !extension.settings.get('vividEnabled', true);
      await extension.settings.set('vividEnabled', next);
      return { vividEnabled: next };
    }
  });

  extension.actions.add({
    id: 'toggle-kalam-font',
    run: async () => {
      const cur = extension.settings.get('uiFont', 'kalam');
      const next = cur === 'kalam' ? 'ember' : 'kalam';
      await extension.settings.set('uiFont', next);
      return { uiFont: next };
    }
  });

  extension.actions.add({
    id: 'open-vivid-studio',
    run: async () => {
      extension.navigate(studioRoute);
      return { opened: studioRoute };
    }
  });

  extension.actions.add({
    id: 'custom-restart-ui',
    run: async () => {
      extension.navigate(studioRoute);
      setTimeout(() => {
        extension.events.emit('colorsoft:trigger-restart-screen', { mode: 'ui' });
      }, 150);
      return { restarting: true };
    }
  });

  extension.actions.add({
    id: 'flash-refresh',
    run: async () => {
      await extension.events.emit('colorsoft:flash-waveform', {
        timestamp: Date.now()
      });
      try {
        await extension.execute('device-flash-refresh');
      } catch {
        // Safe fallback in browser preview
      }
      return { refreshed: true };
    }
  });

  // Quick Settings control tiles (1 swipe from top anywhere in stock Kindle UI!)
  extension.quickSettings.add({
    id: 'vivid-ui',
    title: 'Colorsoft Toolkit',
    icon: 'colorsoft-pro:toolkit',
    iconOn: 'colorsoft-pro:toolkit',
    action: 'open-vivid-studio',
    close: true,
    order: 1,
    value: () => !!extension.settings.get('vividEnabled', true),
    subscribe: (listener) =>
      extension.settings.subscribe(({ key }) => {
        if (key === 'vividEnabled' || key === 'themePreset') listener();
      })
  });

  extension.quickSettings.add({
    id: 'kalam-font-toggle',
    title: 'Kalam UI Font',
    icon: 'colorsoft-pro:vivid-off',
    iconOn: 'colorsoft-pro:vivid-on',
    action: 'toggle-kalam-font',
    close: false,
    order: 2,
    value: () => extension.settings.get('uiFont', 'kalam') === 'kalam',
    subscribe: (listener) =>
      extension.settings.subscribe(({ key }) => {
        if (key === 'uiFont') listener();
      })
  });

  extension.quickSettings.add({
    id: 'custom-restart-tile',
    title: 'Fast Restart',
    icon: 'colorsoft-pro:restart',
    iconOn: 'colorsoft-pro:restart',
    action: 'custom-restart-ui',
    close: true,
    order: 3,
    value: () => false
  });

  extension.quickSettings.add({
    id: 'flash-refresh',
    title: 'Flash Refresh',
    icon: 'colorsoft-pro:flash-refresh',
    iconOn: 'colorsoft-pro:flash-refresh',
    action: 'flash-refresh',
    close: true,
    order: 4,
    value: () => false
  });

  const presetIds = ['vivid-editorial', 'high-contrast-ink', 'warm-sepia'];
  extension.sliders.add({
    id: 'vivid-preset-slider',
    title: 'Colorsoft Preset (0 Editorial · 1 Ink · 2 Sepia)',
    min: 0,
    max: 2,
    order: 1,
    get: () => {
      const idx = presetIds.indexOf(
        extension.settings.get('themePreset', 'vivid-editorial')
      );
      return idx >= 0 ? idx : 0;
    },
    set: (index) => {
      const clamped = Math.max(0, Math.min(presetIds.length - 1, Math.round(index)));
      return extension.settings.set('themePreset', presetIds[clamped]);
    },
    subscribe: (listener) =>
      extension.settings.subscribe(({ key }) => {
        if (key === 'themePreset') listener();
      })
  });

  // Settings -> Extensions -> Colorsoft Pro + stock three-dot menu shortcut
  extension.settingsPages.add({
    id: 'settings',
    title: 'Colorsoft Pro',
    parent: 'mod-manager:mods',
    component: ColorsoftSettingsPage,
    order: 1
  });

  extension.menuItems.add({
    id: 'vivid-studio-menu',
    title: 'Colorsoft Power Toolkit',
    uri: studioRoute,
    order: 5
  });

  extension.log(
    'Colorsoft Pro v1.7.0 activated (2026 Carafe UI + Kalam UI font + wallpaper + custom restart)'
  );
}
