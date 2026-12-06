import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import {
  BottomSheet,
  Button,
  Divider,
  Overlay,
  RadioGroup,
  SettingsRow,
  SettingsToggle,
  Text,
  View as KindleView
} from 'react-kindle';
import { useAction, useEvent, useSetting } from '@kppmods/react';
import {
  CALIBRATION_BLOCKS,
  GRAYSCALE_BLOCKS,
  HIGHLIGHT_SWATCHES,
  JEWEL_TONES,
  THEME_PRESETS,
  resolvePalette
} from './palette';

const NativeButton = 'KPPUnifiedButton';

export function CalibrationStrip({ palette, onFlashRefresh, flashing }) {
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
          style={{ flex: 1, color: '#000000', marginRight: 8 }}
        >
          Colorsoft Calibration Strip (Kaleido 3)
        </Text>
        <Text
          variant="caption"
          size={14}
          style={{ fontWeight: 'bold', color: palette.primaryAccent }}
        >
          RGBCMY + K
        </Text>
      </View>
      <Text size={15} style={{ color: palette.mutedInk, marginBottom: 12 }}>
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
                backgroundColor: block.hex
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
                backgroundColor: step.hex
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
  palette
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
      <Text variant="title" size={18} style={{ color: '#000000', marginBottom: 4 }}>
        Kaleido 3 Highlight Palette Presets
      </Text>
      <Text size={14} style={{ color: palette.mutedInk, marginBottom: 12 }}>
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
                      marginRight: 6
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
                        backgroundColor: isSelected ? '#000000' : swatch.accent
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
            backgroundColor: vividEnabled ? activeSwatch.fill : '#FFFFFF'
          }}
        >
          Sample Passage ({activeSwatch.name}): “Sharp ink edges stay legible over vivid
          Kaleido 3 pigment highlights.”
        </Text>
      </View>
    </View>
  );
}

export function VividControlSheet({ visible, onClose }) {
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
    <BottomSheet
      visible={visible}
      title="Colorsoft Vivid UI · Reading Color Tools"
      height={640}
      onDismiss={onClose}
    >
      <ScrollView
        style={{ flex: 1, backgroundColor: '#FFFFFF' }}
        contentContainerStyle={{ paddingBottom: 32, backgroundColor: '#FFFFFF' }}
      >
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
            title="Master Vivid UI Overrides"
            description="Replace washed-out grays and translucent overlays with flat 2px Kaleido 3 surfaces."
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
            marginBottom: 14
          }}
        >
          <Text variant="title" size={18} style={{ color: '#000000', marginBottom: 6 }}>
            Theme Preset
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
            padding: 12,
            marginBottom: 14
          }}
        >
          <Text
            size={15}
            style={{
              fontWeight: 'bold',
              color: '#FFFFFF',
              backgroundColor: JEWEL_TONES.royalBlue,
              marginBottom: 8
            }}
          >
            Kaleido 3 Ghosting Recovery
          </Text>
          <Button variant="secondary" disabled={flashing} onPress={handleFlash}>
            {flashing ? 'Clearing Ghosting…' : 'Full Screen Flash Refresh'}
          </Button>
        </View>

        <Button variant="secondary" onPress={onClose}>
          Close Vivid Controls
        </Button>
      </ScrollView>
    </BottomSheet>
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
  Separator,
  hideBookThumbnail,
  onToggleBookThumbnail
}) {
  const [vividEnabled, setVividEnabled] = useSetting('vividEnabled', true);
  const [themePreset, setThemePreset] = useSetting('themePreset', 'vivid-editorial');
  const [highlightSwatch, setHighlightSwatch] = useSetting(
    'highlightSwatch',
    'sunburst-amber'
  );
  const [hideStorefront, setHideStorefront] = useSetting('hideStorefront', true);
  const [gridMode, setGridMode] = useSetting('gridMode', 'gallery');
  const [boldStatusBadges, setBoldStatusBadges] = useSetting('boldStatusBadges', true);
  const [replaceHome, setReplaceHome] = useSetting('replaceHome', false);
  const [hideFloatingBook, setHideFloatingBook] = useSetting('hideFloatingBook', true);
  const triggerFlashRefresh = useAction('flash-refresh');
  const [flashing, setFlashing] = useState(false);

  const palette = resolvePalette(vividEnabled, themePreset);
  const presetOrder = ['vivid-editorial', 'high-contrast-ink', 'warm-sepia'];
  const currentPresetObj =
    THEME_PRESETS[themePreset] || THEME_PRESETS['vivid-editorial'];
  const currentSwatchObj =
    HIGHLIGHT_SWATCHES.find((item) => item.id === highlightSwatch) ||
    HIGHLIGHT_SWATCHES[0];

  const effectiveHideBook =
    hideBookThumbnail !== undefined ? hideBookThumbnail : hideFloatingBook;

  function cyclePreset() {
    const nextIndex = (presetOrder.indexOf(themePreset) + 1) % presetOrder.length;
    setThemePreset(presetOrder[nextIndex]);
  }

  function cycleSwatch() {
    const idx = HIGHLIGHT_SWATCHES.findIndex((item) => item.id === highlightSwatch);
    const next = HIGHLIGHT_SWATCHES[(idx + 1) % HIGHLIGHT_SWATCHES.length];
    setHighlightSwatch(next.id);
  }

  function handleFlash() {
    if (flashing) return;
    setFlashing(true);
    Promise.resolve(triggerFlashRefresh()).finally(() => {
      setTimeout(() => setFlashing(false), 420);
    });
  }

  return (
    <PageContainer testID="settingsapp.kppmods.colorsoft-pro">
      <NavigationRow
        widgetId="colorsoft-pro-banner"
        title="Colorsoft Pro · Firmware 5.20.3 (kindlehf)"
        description="High-contrast Kaleido 3 UI, ColorShelf launcher, highlight presets, and safe native C++ hooks."
        isShowNavigationIcon={false}
      />
      <Separator />

      <ToggleRow
        widgetId="colorsoft-pro-vivid-master"
        title="Colorsoft Vivid UI Overrides"
        description="Enable flat high-contrast surfaces, crisp 2px borders, and jewel-tone accents."
        currentState={vividEnabled}
        onPress={() => setVividEnabled(!vividEnabled)}
      />
      <Separator />

      <NavigationRow
        widgetId="colorsoft-pro-theme-preset"
        title={`Theme Preset: ${currentPresetObj.label}`}
        description={`Tap to cycle (${Object.values(THEME_PRESETS)
          .map((p) => p.label)
          .join(' / ')})`}
        disabled={!vividEnabled}
        onPress={cyclePreset}
      />
      <Separator />

      <NavigationRow
        widgetId="colorsoft-pro-highlight-preset"
        title={`Highlight Swatch: ${currentSwatchObj.name}`}
        description="Tap to cycle Kaleido 3 high-contrast reading highlight presets."
        disabled={!vividEnabled}
        onPress={cycleSwatch}
      />
      <Separator />

      <ToggleRow
        widgetId="colorsoft-pro-hide-storefront"
        title="Hide Amazon Storefront Recommendations"
        description="Strip upsell carousels and keep ColorShelf strictly focused on local books & comics."
        currentState={hideStorefront}
        onPress={() => setHideStorefront(!hideStorefront)}
      />
      <Separator />

      <ToggleRow
        widgetId="colorsoft-pro-hide-floating-book"
        title="Clean Footer Bar (Hide Floating Book Cover)"
        description="Remove the floating center thumbnail over the footer so Home, Library, and ColorShelf never overlap."
        currentState={effectiveHideBook}
        onPress={() =>
          onToggleBookThumbnail
            ? onToggleBookThumbnail(!effectiveHideBook)
            : setHideFloatingBook(!effectiveHideBook)
        }
      />
      <Separator />

      <ToggleRow
        widgetId="colorsoft-pro-replace-home"
        title="Use ColorShelf as Stock Home Feed"
        description="Replace the stock Home feed with storefront-free ColorShelf in addition to the ColorShelf tab."
        currentState={replaceHome}
        onPress={() => setReplaceHome(!replaceHome)}
      />
      <Separator />

      <ToggleRow
        widgetId="colorsoft-pro-gallery-grid"
        title="Gallery Cover Grid (vs. Compact Grid)"
        description={
          gridMode === 'gallery'
            ? 'Active: Large 2-column Colorsoft Gallery cards with full progress bars.'
            : 'Active: Dense 3-column Compact cover grid.'
        }
        currentState={gridMode === 'gallery'}
        onPress={() => setGridMode(gridMode === 'gallery' ? 'compact' : 'gallery')}
      />
      <Separator />

      <ToggleRow
        widgetId="colorsoft-pro-bold-badges"
        title="Bold Jewel-Tone Status Badges"
        description="Render high-contrast saturated READING, UP NEXT, and FINISHED pills on covers."
        currentState={boldStatusBadges}
        onPress={() => setBoldStatusBadges(!boldStatusBadges)}
      />
      <Separator />

      <CalibrationStrip
        palette={palette}
        onFlashRefresh={handleFlash}
        flashing={flashing}
      />
      <Divider thickness={2} color="#000000" />
    </PageContainer>
  );
}
