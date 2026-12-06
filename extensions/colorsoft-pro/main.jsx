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
import ColorShelf from './ColorShelf';
import {
  CalibrationStrip,
  ColorsoftSettingsPage,
  FlashRefreshOverlay,
  HighlightPalettePicker
} from './VividTools';
import { JEWEL_TONES, THEME_PRESETS, resolvePalette } from './palette';

function VividQuickStudio() {
  const extension = useExtension();
  const [vividEnabled, setVividEnabled] = useSetting('vividEnabled', true);
  const [themePreset, setThemePreset] = useSetting('themePreset', 'vivid-editorial');
  const [highlightSwatch, setHighlightSwatch] = useSetting(
    'highlightSwatch',
    'sunburst-amber'
  );
  const triggerFlashRefresh = useAction('flash-refresh');
  const [flashing, setFlashing] = useState(false);

  const palette = resolvePalette(vividEnabled, themePreset);

  function handleFlash() {
    if (flashing) return;
    setFlashing(true);
    Promise.resolve(triggerFlashRefresh()).finally(() => {
      setTimeout(() => setFlashing(false), 420);
    });
  }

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
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderBottomWidth: 2,
              borderColor: '#000000',
              paddingBottom: 14,
              marginBottom: 16
            }}
          >
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text variant="title" size={26} style={{ color: '#000000' }}>
                Colorsoft Vivid UI
              </Text>
              <Text size={14} style={{ color: palette.mutedInk }}>
                Quick Settings Studio · Firmware 5.20.3 (kindlehf)
              </Text>
            </View>
            <Button
              variant="secondary"
              onPress={() =>
                extension.navigate(
                  'app://com.lab126.KPPMainApp/?view=KPP_MOD_COLORSOFT_PRO_COLORSHELF'
                )
              }
            >
              ColorShelf
            </Button>
          </View>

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
              description="Toggle high-contrast Kaleido 3 theme overrides across launcher and native dialogs."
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
              padding: 14,
              marginBottom: 16
            }}
          >
            <Text
              variant="title"
              size={18}
              style={{ color: '#000000', marginBottom: 6 }}
            >
              Colorsoft Theme Preset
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
          />

          <View
            style={{
              width: '100%',
              borderWidth: 2,
              borderColor: '#000000',
              backgroundColor: JEWEL_TONES.royalBlue,
              padding: 14,
              marginBottom: 16
            }}
          >
            <Text
              variant="title"
              size={18}
              style={{
                color: '#FFFFFF',
                backgroundColor: JEWEL_TONES.royalBlue,
                marginBottom: 4
              }}
            >
              Clear Residual Kaleido 3 Color Ghosting
            </Text>
            <Text
              size={14}
              style={{
                color: '#FFFFFF',
                backgroundColor: JEWEL_TONES.royalBlue,
                marginBottom: 10
              }}
            >
              Triggers a full-panel waveform flash refresh (`eips -f -c` + `winmgr`) to
              purge CFA pigment remnants after comics or graphic novels.
            </Text>
            <Button variant="secondary" disabled={flashing} onPress={handleFlash}>
              {flashing ? 'Refreshing Panel…' : 'Full Screen Flash Refresh'}
            </Button>
          </View>

          <Divider thickness={2} color="#000000" style={{ marginVertical: 8 }} />
          <CalibrationStrip
            palette={palette}
            onFlashRefresh={handleFlash}
            flashing={flashing}
          />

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
  extension.icons.add({ id: 'colorshelf', path: 'assets/colorshelf.svg' });

  // Hide the floating center book cover over the footer when `hideFloatingBook` is on
  // so 3+ footer tabs (Home | Library | ColorShelf) never collide with the thumbnail!
  function syncFloatingBookHide() {
    extension.tabs.remove('hide-chrome.lastBook.button');
    if (extension.settings.get('hideFloatingBook', true)) {
      extension.tabs.hide('chrome.lastBook.button');
    }
  }
  syncFloatingBookHide();

  // 1. Register storefront-free ColorShelf launcher tab in the main Kindle nav bar
  const colorShelfTabId = extension.tabs.add({
    id: 'colorshelf',
    title: extension.options.tabTitle || 'ColorShelf',
    component: ColorShelf,
    order: 5
  });
  const colorShelfRoute =
    'app://com.lab126.KPPMainApp/?view=KPP_MOD_' +
    colorShelfTabId.replace(/[^a-zA-Z0-9]/g, '_').toUpperCase();

  // Hidden route for the rich Quick Settings Vivid UI studio
  const studioTabId = extension.tabs.add({
    id: 'vivid-studio',
    title: 'Colorsoft Vivid UI',
    component: VividQuickStudio,
    footer: false
  });
  const studioRoute =
    'app://com.lab126.KPPMainApp/?view=KPP_MOD_' +
    studioTabId.replace(/[^a-zA-Z0-9]/g, '_').toUpperCase();

  // Sync stock Home feed replacement when `replaceHome` is active
  function syncHomeReplacement() {
    extension.home.remove('colorshelf-home');
    if (extension.settings.get('replaceHome', false)) {
      extension.home.add({
        id: 'colorshelf-home',
        component: ColorShelf,
        order: 0
      });
    }
  }
  syncHomeReplacement();

  // 2. Register JavaScript actions for Quick Settings & UI buttons
  extension.actions.add({
    id: 'toggle-vivid-ui',
    run: async () => {
      const next = !extension.settings.get('vividEnabled', true);
      await extension.settings.set('vividEnabled', next);
      return { vividEnabled: next };
    }
  });

  extension.actions.add({
    id: 'open-vivid-studio',
    run: async () => {
      await extension.events.emit('colorsoft:open-vivid-sheet', {
        timestamp: Date.now()
      });
      extension.navigate(studioRoute);
      return { opened: studioRoute };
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
        // Safe fallback in browser preview or restricted environments
      }
      return { refreshed: true };
    }
  });

  // 3. Quick Settings control tiles
  extension.quickSettings.add({
    id: 'vivid-ui',
    title: 'Colorsoft Vivid UI',
    icon: 'colorsoft-pro:vivid-off',
    iconOn: 'colorsoft-pro:vivid-on',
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
    id: 'vivid-master-toggle',
    title: 'Vivid Theme',
    icon: 'colorsoft-pro:vivid-off',
    iconOn: 'colorsoft-pro:vivid-on',
    action: 'toggle-vivid-ui',
    close: false,
    order: 2,
    value: () => !!extension.settings.get('vividEnabled', true),
    subscribe: (listener) =>
      extension.settings.subscribe(({ key }) => {
        if (key === 'vividEnabled') listener();
      })
  });

  extension.quickSettings.add({
    id: 'flash-refresh',
    title: 'Flash Refresh',
    icon: 'colorsoft-pro:flash-refresh',
    iconOn: 'colorsoft-pro:flash-refresh',
    action: 'flash-refresh',
    close: true,
    order: 3,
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

  // 4. Settings -> Extensions -> Colorsoft Pro submenu + three-dot menu shortcut
  extension.settingsPages.add({
    id: 'settings',
    title: 'Colorsoft Pro',
    parent: 'mod-manager:mods',
    component: ColorsoftSettingsPage,
    order: 1
  });

  extension.menuItems.add({
    id: 'vivid-studio-menu',
    title: 'Colorsoft Vivid UI Tools',
    uri: studioRoute,
    order: 5
  });

  extension.menuItems.add({
    id: 'colorshelf-menu',
    title: 'Open ColorShelf',
    uri: colorShelfRoute,
    order: 6
  });

  extension.settings.subscribe(({ key }) => {
    if (key === 'replaceHome') syncHomeReplacement();
    if (key === 'hideFloatingBook') syncFloatingBookHide();
  });

  extension.log('Colorsoft Pro v1.4.0 activated for firmware 5.20.3 (kindlehf)');
}
