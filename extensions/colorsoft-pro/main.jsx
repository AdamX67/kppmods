import { useState } from 'react';
import {
  Button,
  Divider,
  KindleProvider,
  RadioGroup,
  ScrollView,
  SettingsRow,
  SettingsToggle,
  Text,
  View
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
      <ScrollView
        mode="controlled"
        style={{ flex: 1, backgroundColor: palette.paper }}
        contentContainerStyle={{ padding: 20, backgroundColor: palette.paper }}
      >
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottomWidth: 2,
            borderColor: palette.border,
            paddingBottom: 14,
            marginBottom: 16
          }}
        >
          <View>
            <Text variant="title" size={26} style={{ color: palette.ink }}>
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
            Back to ColorShelf
          </Button>
        </View>

        <View
          style={{
            borderWidth: 2,
            borderColor: palette.border,
            backgroundColor: palette.surface,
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
            borderWidth: 2,
            borderColor: palette.border,
            backgroundColor: palette.cardSurface,
            padding: 14,
            marginBottom: 16
          }}
        >
          <Text
            variant="title"
            size={18}
            style={{ color: palette.ink, marginBottom: 6 }}
          >
            Theme Preset Selector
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
            borderWidth: 2,
            borderColor: '#000000',
            backgroundColor: JEWEL_TONES.amber,
            padding: 14,
            marginBottom: 16
          }}
        >
          <Text
            size={16}
            style={{
              fontWeight: 'bold',
              color: '#FFFFFF',
              backgroundColor: JEWEL_TONES.amber,
              marginBottom: 8
            }}
          >
            One-Tap Residual Color Ghosting Clear
          </Text>
          <Button disabled={flashing} onPress={handleFlash}>
            {flashing ? 'Flashing Full Panel…' : 'Full Screen Flash Refresh'}
          </Button>
        </View>

        <Divider thickness={2} color={palette.border} style={{ marginBottom: 8 }} />
        <CalibrationStrip
          palette={palette}
          onFlashRefresh={handleFlash}
          flashing={flashing}
        />

        <FlashRefreshOverlay />
      </ScrollView>
    </KindleProvider>
  );
}

export function activate(extension) {
  extension.icons.add({ id: 'vivid-off', path: 'assets/vivid-off.svg' });
  extension.icons.add({ id: 'vivid-on', path: 'assets/vivid-on.svg' });
  extension.icons.add({ id: 'flash-refresh', path: 'assets/flash-refresh.svg' });
  extension.icons.add({ id: 'colorshelf', path: 'assets/colorshelf.svg' });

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

  // Sync stock Home feed replacement when `replaceHome` + `hideStorefront` are active
  function syncHomeReplacement() {
    extension.home.remove('colorshelf-home');
    if (extension.settings.get('replaceHome', true)) {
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

  // 3. Quick Settings control tiles:
  // Primary "Colorsoft Vivid UI" master toggle tile + Vivid Studio / Flash Refresh tiles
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

  // Preset quick-selector slider in Quick Settings (0 = Vivid Editorial, 1 = High-Contrast Ink, 2 = Warm Sepia)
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
  });

  extension.log('Colorsoft Pro activated for firmware 5.20.3 (kindlehf)');
}
