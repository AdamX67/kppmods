import { useState } from 'react';
import {
  Button,
  Divider,
  Image,
  KindleProvider,
  ProgressBar,
  ScrollView,
  TabBar,
  Text,
  View
} from 'react-kindle';
import { useAction, useEvent, useExtension, useSetting } from '@kppmods/react';
import {
  HIGHLIGHT_SWATCHES,
  JEWEL_TONES,
  LIBRARY_BOOKS,
  QUICK_FILTERS,
  STATUS_STYLES,
  resolvePalette
} from './palette';
import { FlashRefreshOverlay, VividControlSheet } from './VividTools';

const NativeButton = 'KPPUnifiedButton';

function StatusPill({ status, bold, vividEnabled }) {
  const spec = STATUS_STYLES[status] || STATUS_STYLES.Reading;
  const bg = vividEnabled ? spec.bg : '#000000';
  const fg = '#FFFFFF';
  return (
    <View
      style={{
        backgroundColor: bg,
        borderWidth: 2,
        borderColor: '#000000',
        paddingHorizontal: bold ? 10 : 8,
        paddingVertical: bold ? 4 : 2,
        alignSelf: 'flex-start'
      }}
    >
      <Text
        size={bold ? 13 : 12}
        style={{
          fontWeight: 'bold',
          color: fg,
          backgroundColor: bg
        }}
      >
        {spec.label}
      </Text>
    </View>
  );
}

function BoldProgressBar({ value, accent, vividEnabled }) {
  const clamped = Math.max(0, Math.min(100, value));
  const barColor = vividEnabled ? accent : '#000000';
  return (
    <View>
      <View
        style={{
          height: 12,
          width: '100%',
          borderWidth: 2,
          borderColor: '#000000',
          backgroundColor: '#FFFFFF',
          flexDirection: 'row'
        }}
      >
        {clamped > 0 ? (
          <View
            style={{
              width: `${clamped}%`,
              height: '100%',
              backgroundColor: barColor
            }}
          />
        ) : null}
      </View>
      <ProgressBar
        value={clamped}
        style={{ width: '100%', height: 0, borderWidth: 0, opacity: 0 }}
      />
    </View>
  );
}

function ContinueReadingHero({
  book,
  palette,
  vividEnabled,
  boldStatusBadges,
  highlightObj,
  onOpenBook,
  onOpenVividSheet
}) {
  const heroAccent = vividEnabled ? palette.heroBorder : '#000000';
  const swatchBg = vividEnabled ? highlightObj.fill : '#FFFFFF';

  return (
    <View
      style={{
        borderWidth: 2,
        borderColor: palette.border,
        backgroundColor: palette.heroSurface,
        padding: 16,
        marginBottom: 18
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 12
        }}
      >
        <View
          style={{
            backgroundColor: heroAccent,
            borderWidth: 2,
            borderColor: '#000000',
            paddingHorizontal: 10,
            paddingVertical: 4
          }}
        >
          <Text
            size={13}
            style={{
              fontWeight: 'bold',
              color: '#FFFFFF',
              backgroundColor: heroAccent
            }}
          >
            CONTINUE READING
          </Text>
        </View>
        <StatusPill
          status={book.status}
          bold={boldStatusBadges}
          vividEnabled={vividEnabled}
        />
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'stretch' }}>
        <View
          style={{
            width: 112,
            height: 162,
            borderWidth: 2,
            borderColor: '#000000',
            backgroundColor: '#FFFFFF',
            marginRight: 16
          }}
        >
          <Image
            source={book.cover}
            resizeMode="cover"
            invertInDarkMode={false}
            accessibilityLabel={book.title}
            style={{ width: '100%', height: '100%' }}
          />
        </View>

        <View style={{ flex: 1, justifyContent: 'space-between' }}>
          <View>
            <Text
              variant="title"
              size={22}
              numberOfLines={2}
              style={{ color: palette.ink, marginBottom: 4 }}
            >
              {book.title}
            </Text>
            <Text size={16} style={{ color: palette.mutedInk, marginBottom: 6 }}>
              {book.author}
            </Text>
            <Text
              size={14}
              style={{
                fontWeight: 'bold',
                color: vividEnabled ? book.accent : palette.ink,
                marginBottom: 8
              }}
            >
              {book.chapter} · {book.progress}%
            </Text>
          </View>

          <View>
            <BoldProgressBar
              value={book.progress}
              accent={book.accent}
              vividEnabled={vividEnabled}
            />
            <Text size={13} style={{ color: palette.mutedInk, marginTop: 4 }}>
              {book.pagesLeft}
            </Text>
          </View>
        </View>
      </View>

      <View
        style={{
          marginTop: 12,
          paddingVertical: 8,
          paddingHorizontal: 10,
          borderWidth: 2,
          borderColor: '#000000',
          backgroundColor: swatchBg,
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}
      >
        <Text
          size={14}
          style={{
            fontWeight: 'bold',
            color: '#000000',
            backgroundColor: swatchBg
          }}
        >
          Active Highlight Preset: {highlightObj.name}
        </Text>
        <Text
          size={12}
          style={{
            fontWeight: 'bold',
            color: '#000000',
            backgroundColor: swatchBg
          }}
        >
          {highlightObj.tag}
        </Text>
      </View>

      <View style={{ flexDirection: 'row', marginTop: 14 }}>
        <View style={{ flex: 1, marginRight: 8 }}>
          <Button onPress={() => onOpenBook(book)}>Resume Book</Button>
        </View>
        <View style={{ flex: 1, marginLeft: 8 }}>
          <Button variant="secondary" onPress={onOpenVividSheet}>
            Vivid Color Tools
          </Button>
        </View>
      </View>
    </View>
  );
}

function BookCoverCard({
  book,
  compact,
  palette,
  vividEnabled,
  boldStatusBadges,
  onOpenBook
}) {
  const widthPct = compact ? '33.333%' : '50%';
  const coverHeight = compact ? 168 : 228;
  const topStripe = vividEnabled ? book.accent : '#000000';

  return (
    <View style={{ width: widthPct, paddingHorizontal: 6, marginBottom: 14 }}>
      <NativeButton
        accessibilityRole="button"
        accessibilityLabel={`${book.title} by ${book.author}`}
        type={0}
        active={false}
        onClicked={() => onOpenBook(book)}
        style={{
          width: '100%',
          borderWidth: 2,
          borderColor: palette.border,
          backgroundColor: palette.cardSurface,
          alignItems: 'stretch',
          justifyContent: 'flex-start'
        }}
      >
        <View
          style={{
            height: 8,
            width: '100%',
            backgroundColor: topStripe,
            borderBottomWidth: 2,
            borderColor: '#000000'
          }}
        />
        <View
          style={{ padding: compact ? 8 : 12, backgroundColor: palette.cardSurface }}
        >
          <View
            style={{
              width: '100%',
              height: coverHeight,
              borderWidth: 2,
              borderColor: '#000000',
              backgroundColor: '#FFFFFF',
              marginBottom: 10
            }}
          >
            <Image
              source={book.cover}
              resizeMode="cover"
              invertInDarkMode={false}
              accessibilityLabel=""
              style={{ width: '100%', height: '100%' }}
            />
          </View>

          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 8
            }}
          >
            <StatusPill
              status={book.status}
              bold={boldStatusBadges}
              vividEnabled={vividEnabled}
            />
            {book.category === 'comics' ? (
              <View
                style={{
                  borderWidth: 2,
                  borderColor: '#000000',
                  backgroundColor: vividEnabled ? JEWEL_TONES.crimson : '#FFFFFF',
                  paddingHorizontal: 6,
                  paddingVertical: 2
                }}
              >
                <Text
                  size={11}
                  style={{
                    fontWeight: 'bold',
                    color: vividEnabled ? '#FFFFFF' : '#000000',
                    backgroundColor: vividEnabled ? JEWEL_TONES.crimson : '#FFFFFF'
                  }}
                >
                  COMICS
                </Text>
              </View>
            ) : null}
          </View>

          <Text
            variant="title"
            size={compact ? 15 : 18}
            numberOfLines={2}
            style={{ color: palette.ink, marginBottom: 4 }}
          >
            {book.title}
          </Text>
          <Text
            size={compact ? 13 : 15}
            numberOfLines={1}
            style={{ color: palette.mutedInk, marginBottom: 10 }}
          >
            {book.author}
          </Text>

          <BoldProgressBar
            value={book.progress}
            accent={book.accent}
            vividEnabled={vividEnabled}
          />
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              marginTop: 6
            }}
          >
            <Text size={12} style={{ fontWeight: 'bold', color: palette.ink }}>
              {book.progress}%
            </Text>
            {!compact ? (
              <Text size={12} numberOfLines={1} style={{ color: palette.mutedInk }}>
                {book.pagesLeft}
              </Text>
            ) : null}
          </View>
        </View>
      </NativeButton>
    </View>
  );
}

export default function ColorShelf() {
  const extension = useExtension();
  const [vividEnabled] = useSetting('vividEnabled', true);
  const [themePreset] = useSetting('themePreset', 'vivid-editorial');
  const [highlightSwatch] = useSetting('highlightSwatch', 'sunburst-amber');
  const [hideStorefront] = useSetting('hideStorefront', true);
  const [gridMode, setGridMode] = useSetting('gridMode', 'gallery');
  const [boldStatusBadges] = useSetting('boldStatusBadges', true);

  const [filter, setFilter] = useState('all');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [bannerNote, setBannerNote] = useState('');
  const triggerFlashRefresh = useAction('flash-refresh');

  useEvent('colorsoft:open-vivid-sheet', () => {
    setSheetOpen(true);
  });

  const palette = resolvePalette(vividEnabled, themePreset);
  const highlightObj =
    HIGHLIGHT_SWATCHES.find((item) => item.id === highlightSwatch) ||
    HIGHLIGHT_SWATCHES[0];

  const heroBook =
    LIBRARY_BOOKS.find((item) => item.status === 'Reading') || LIBRARY_BOOKS[0];

  const filteredBooks = LIBRARY_BOOKS.filter((book) => {
    if (filter === 'reading') return book.status === 'Reading';
    if (filter === 'unread') return book.status === 'Up Next' || book.progress === 0;
    if (filter === 'comics') return book.category === 'comics';
    return true;
  });

  function openBook(book) {
    setBannerNote(`Opening “${book.title}”…`);
    try {
      extension.navigate(book.uri);
    } catch {
      // Preview or non-reader environment captures navigation in inspector.
    }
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
        {/* Top Masthead */}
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
          <View style={{ flex: 1, paddingRight: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text variant="title" size={28} style={{ color: palette.ink }}>
                ColorShelf
              </Text>
              <View
                style={{
                  marginLeft: 10,
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                  borderWidth: 2,
                  borderColor: '#000000',
                  backgroundColor: vividEnabled ? JEWEL_TONES.emerald : '#000000'
                }}
              >
                <Text
                  size={12}
                  style={{
                    fontWeight: 'bold',
                    color: '#FFFFFF',
                    backgroundColor: vividEnabled ? JEWEL_TONES.emerald : '#000000'
                  }}
                >
                  5.20.3 KALEIDO 3
                </Text>
              </View>
            </View>
            <Text size={14} style={{ color: palette.mutedInk, marginTop: 2 }}>
              {hideStorefront
                ? 'Storefront-Free Local Library · Flat 2px High-Contrast Mode'
                : 'Local Library + Recommendations'}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <NativeButton
              accessibilityRole="button"
              accessibilityLabel="Toggle Gallery or Compact Grid"
              type={0}
              active={false}
              onClicked={() =>
                setGridMode(gridMode === 'gallery' ? 'compact' : 'gallery')
              }
              style={{
                borderWidth: 2,
                borderColor: '#000000',
                backgroundColor: palette.cardSurface,
                paddingHorizontal: 12,
                paddingVertical: 8,
                marginRight: 8
              }}
            >
              <Text size={14} style={{ fontWeight: 'bold', color: palette.ink }}>
                {gridMode === 'gallery' ? 'Gallery' : 'Compact'}
              </Text>
            </NativeButton>

            <NativeButton
              accessibilityRole="button"
              accessibilityLabel="Flash Refresh Screen"
              type={0}
              active={false}
              onClicked={() => triggerFlashRefresh()}
              style={{
                borderWidth: 2,
                borderColor: '#000000',
                backgroundColor: vividEnabled ? JEWEL_TONES.amber : '#000000',
                paddingHorizontal: 12,
                paddingVertical: 8
              }}
            >
              <Text
                size={14}
                style={{
                  fontWeight: 'bold',
                  color: '#FFFFFF',
                  backgroundColor: vividEnabled ? JEWEL_TONES.amber : '#000000'
                }}
              >
                Flash
              </Text>
            </NativeButton>
          </View>
        </View>

        {bannerNote ? (
          <View
            style={{
              borderWidth: 2,
              borderColor: '#000000',
              backgroundColor: vividEnabled ? JEWEL_TONES.royalBlue : '#000000',
              padding: 10,
              marginBottom: 14,
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}
          >
            <Text
              size={14}
              style={{
                color: '#FFFFFF',
                fontWeight: 'bold',
                backgroundColor: vividEnabled ? JEWEL_TONES.royalBlue : '#000000'
              }}
            >
              {bannerNote}
            </Text>
            <NativeButton
              accessibilityRole="button"
              accessibilityLabel="Dismiss banner"
              type={0}
              active={false}
              onClicked={() => setBannerNote('')}
              style={{
                borderWidth: 2,
                borderColor: '#FFFFFF',
                backgroundColor: '#000000',
                paddingHorizontal: 8,
                paddingVertical: 2
              }}
            >
              <Text size={12} style={{ color: '#FFFFFF', fontWeight: 'bold' }}>
                OK
              </Text>
            </NativeButton>
          </View>
        ) : null}

        {/* Continue Reading Hero Card */}
        <ContinueReadingHero
          book={heroBook}
          palette={palette}
          vividEnabled={vividEnabled}
          boldStatusBadges={boldStatusBadges}
          highlightObj={highlightObj}
          onOpenBook={openBook}
          onOpenVividSheet={() => setSheetOpen(true)}
        />

        {/* Quick-Filter Pills + TabBar */}
        <View style={{ marginBottom: 16 }}>
          <View
            style={{
              borderWidth: 2,
              borderColor: '#000000',
              backgroundColor: '#FFFFFF',
              marginBottom: 10
            }}
          >
            <TabBar
              tabs={QUICK_FILTERS}
              value={filter}
              onValueChange={setFilter}
              style={{ backgroundColor: '#FFFFFF' }}
            />
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {QUICK_FILTERS.map((pill) => {
              const active = filter === pill.value;
              const pillBg = active
                ? vividEnabled
                  ? palette.primaryAccent
                  : '#000000'
                : palette.cardSurface;
              const pillFg = active ? '#FFFFFF' : palette.ink;
              return (
                <NativeButton
                  key={pill.value}
                  accessibilityRole="button"
                  accessibilityLabel={`Filter ${pill.label}`}
                  type={0}
                  active={false}
                  onClicked={() => setFilter(pill.value)}
                  style={{
                    borderWidth: 2,
                    borderColor: '#000000',
                    backgroundColor: pillBg,
                    paddingHorizontal: 14,
                    paddingVertical: 6,
                    marginRight: 8,
                    marginBottom: 6
                  }}
                >
                  <Text
                    size={14}
                    style={{
                      fontWeight: 'bold',
                      color: pillFg,
                      backgroundColor: pillBg
                    }}
                  >
                    {pill.label}
                  </Text>
                </NativeButton>
              );
            })}
          </View>
        </View>

        <Divider thickness={2} color={palette.border} style={{ marginBottom: 16 }} />

        {/* Book Cover Grid */}
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 12
          }}
        >
          <Text variant="title" size={20} style={{ color: palette.ink }}>
            Your Shelf ({filteredBooks.length})
          </Text>
          <Text size={14} style={{ fontWeight: 'bold', color: palette.primaryAccent }}>
            Preset: {palette.label}
          </Text>
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 }}>
          {filteredBooks.map((book) => (
            <BookCoverCard
              key={book.id}
              book={book}
              compact={gridMode === 'compact'}
              palette={palette}
              vividEnabled={vividEnabled}
              boldStatusBadges={boldStatusBadges}
              onOpenBook={openBook}
            />
          ))}
        </View>

        {!hideStorefront ? (
          <View
            style={{
              borderWidth: 2,
              borderColor: '#000000',
              backgroundColor: palette.surface,
              padding: 14,
              marginTop: 8
            }}
          >
            <Text variant="title" size={16} style={{ color: palette.ink }}>
              Storefront Recommendations Visible
            </Text>
            <Text size={14} style={{ color: palette.mutedInk, marginTop: 4 }}>
              Enable “Hide Amazon Storefront Recommendations” in Settings → Extensions →
              Colorsoft Pro for a pure offline shelf.
            </Text>
          </View>
        ) : null}

        <VividControlSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} />
        <FlashRefreshOverlay />
      </ScrollView>
    </KindleProvider>
  );
}
