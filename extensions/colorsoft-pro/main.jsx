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
  CustomRestartSplashOverlay,
  FlashRefreshOverlay,
  HighlightPalettePicker,
  PowerPersonalizationToolkit
} from './VividTools';
import { THEME_PRESETS, resolvePalette, resolveUiFontFamily } from './palette';

function VividQuickStudio() {
  const extension = useExtension();
  const [vividEnabled, setVividEnabled] = useSetting('vividEnabled', true);
  const [themePreset, setThemePreset] = useSetting('themePreset', 'vivid-editorial');
  const [highlightSwatch, setHighlightSwatch] = useSetting(
    'highlightSwatch',
    'sunburst-amber'
  );
  const [uiFont] = useSetting('uiFont', 'ember');
  const triggerFlashRefresh = useAction('flash-refresh');
  const [flashing, setFlashing] = useState(false);

  const palette = resolvePalette(vividEnabled, themePreset);
  const fontFamily = resolveUiFontFamily(uiFont);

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
              <Text variant="title" size={26} style={{ color: '#000000', fontFamily }}>
                Colorsoft Power Toolkit
              </Text>
              <Text size={14} style={{ color: palette.mutedInk, fontFamily }}>
                UI Font · Home Wallpapers · Custom Restart · Firmware 5.20.3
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

          <PowerPersonalizationToolkit compact />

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
  extension.icons.add({ id: 'colorshelf', path: 'assets/colorshelf.svg' });
  extension.icons.add({ id: 'restart', path: 'assets/restart.svg' });
  extension.icons.add({ id: 'toolkit', path: 'assets/toolkit.svg' });

  // Ensure bundled Kalam TTF fonts are mirrored to /mnt/us/fonts on boot
  if (typeof extension.exec === 'function') {
    extension
      .exec(['/bin/sh', `${extension.root}/system-customizer.sh`, 'install-fonts'], {
        timeout: 8
      })
      .catch(() => {});
  }

  function syncFloatingBookHide() {
    extension.tabs.remove('hide-chrome.lastBook.button');
    if (extension.settings.get('hideFloatingBook', true)) {
      extension.tabs.hide('chrome.lastBook.button');
    }
  }
  syncFloatingBookHide();

  // 1. Register ColorShelf launcher tab in the main Kindle nav bar
  const colorShelfTabId = extension.tabs.add({
    id: 'colorshelf',
    title: extension.options.tabTitle || 'ColorShelf',
    component: ColorShelf,
    order: 5
  });
  const colorShelfRoute =
    'app://com.lab126.KPPMainApp/?view=KPP_MOD_' +
    colorShelfTabId.replace(/[^a-zA-Z0-9]/g, '_').toUpperCase();

  // Dedicated Power Toolkit & Vivid Studio route
  const studioTabId = extension.tabs.add({
    id: 'vivid-studio',
    title: 'Colorsoft Power Toolkit',
    component: VividQuickStudio,
    footer: false
  });
  const studioRoute =
    'app://com.lab126.KPPMainApp/?view=KPP_MOD_' +
    studioTabId.replace(/[^a-zA-Z0-9]/g, '_').toUpperCase();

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
    id: 'toggle-kalam-font',
    run: async () => {
      const cur = extension.settings.get('uiFont', 'ember');
      const next = cur === 'kalam' ? 'ember' : 'kalam';
      await extension.settings.set('uiFont', next);
      return { uiFont: next };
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
        // Safe fallback in browser preview or restricted environments
      }
      return { refreshed: true };
    }
  });

  // 3. Quick Settings control tiles (1-swipe access from anywhere on Kindle!)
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
    value: () => extension.settings.get('uiFont', 'ember') === 'kalam',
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

  // 4. Settings -> Extensions -> Colorsoft Pro + top-bar & three-dot shortcuts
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

  extension.log('Colorsoft Pro v1.5.0 activated for firmware 5.20.3 (kindlehf)');
}
