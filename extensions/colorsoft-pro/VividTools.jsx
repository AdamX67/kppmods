import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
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

const NativeButton = 'KPPUnifiedButton';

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
  const [activeMode, setActiveMode] = useState(null); // null | 'preview' | 'ui' | 'device'
  const [stepPct, setStepPct] = useState(28);

  const fontFamily = resolveUiFontFamily(uiFont);
  const spec =
    RESTART_THEMES.find((item) => item.id === restartTheme) || RESTART_THEMES[0];

  const startSplash = useCallback(
    (mode) => {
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
            ['/bin/sh', `${extension.root}/system-customizer.sh`, subcmd, restartTheme],
            { timeout: 10 }
          )
          .catch(() => {});
      } else {
        setTimeout(() => setActiveMode(null), 2400);
      }
    },
    [extension, restartTheme]
  );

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
              marginBottom: activeMode === 'preview' ? 14 : 4,
              textAlign: 'center',
              fontFamily
            }}
          >
            {restartQuote}
          </Text>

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

export function PowerPersonalizationToolkit({ compact = false }) {
  const extension = useExtension();
  const [uiFont, setUiFont] = useSetting('uiFont', 'kalam');
  const [homeBackground, setHomeBackground] = useSetting('homeBackground', 'none');
  const [restartTheme, setRestartTheme] = useSetting('restartTheme', 'editorial');
  const [restartQuote, setRestartQuote] = useSetting(
    'restartQuote',
    '“Every page in full Kaleido 3 color.”'
  );
  const [vividEnabled, setVividEnabled] = useSetting('vividEnabled', true);
  const [customWallpapers, setCustomWallpapers] = useState([]);
  const [syncStatus, setSyncStatus] = useState('');

  const triggerFlashRefresh = useAction('flash-refresh');
  const fontFamily = resolveUiFontFamily(uiFont);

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

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>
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
                backgroundColor: uiFont === 'kalam' ? JEWEL_TONES.royalBlue : '#FFFFFF',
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
                {uiFont === 'kalam' ? '✓ Kalam Default UI ON' : 'Aa Use Kalam UI Font'}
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
          Hooks Pango & React Native text directly inside stock `KPPMainApp` and Status
          Bar — zero custom launcher required.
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
          Layers a custom Kaleido 3 wallpaper behind your real stock Kindle Home feed
          (books open 100% natively). Drop any `.png`/`.jpg` into `/mnt/us/wallpapers/`.
        </Text>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>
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

        <View style={{ flexDirection: 'row', marginHorizontal: -4, marginBottom: 10 }}>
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
      </View>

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
  const [homeBackground, setHomeBackground] = useSetting('homeBackground', 'none');
  const [restartTheme, setRestartTheme] = useSetting('restartTheme', 'editorial');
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
      <NavigationRow
        widgetId="colorsoft-pro-open-toolkit"
        title="Open Colorsoft Power Toolkit →"
        description="Visual picker for Default Kindle UI Font (Kalam), Stock Home Wallpapers, and Custom Restart Splash."
        onPress={() =>
          extension.navigate(
            'app://com.lab126.KPPMainApp/?view=KPP_MOD_COLORSOFT_PRO_VIVID_STUDIO'
          )
        }
      />
      <Separator />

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
