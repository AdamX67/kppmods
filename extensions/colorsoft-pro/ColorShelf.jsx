import { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import {
  Button,
  Divider,
  Image,
  KindleProvider,
  ProgressBar,
  TabBar,
  Text,
  View as KindleView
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
const FALLBACK_COVERS = LIBRARY_BOOKS.map((item) => item.cover);
const ACCENT_CYCLE = [
  JEWEL_TONES.royalBlue,
  JEWEL_TONES.crimson,
  JEWEL_TONES.emerald,
  JEWEL_TONES.amber
];

function StatusPill({ status, bold, vividEnabled }) {
  const spec = STATUS_STYLES[status] || STATUS_STYLES.Reading;
  const bg = vividEnabled ? spec.bg : '#000000';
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
          color: '#FFFFFF',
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
    <View style={{ width: '100%' }}>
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
        style={{ width: 0, height: 0, borderWidth: 0, opacity: 0 }}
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
        width: '100%',
        borderWidth: 2,
        borderColor: '#000000',
        backgroundColor: palette.heroSurface,
        marginBottom: 18
      }}
    >
      {/* Saturated jewel-tone top accent rule */}
      <View
        style={{
          height: 8,
          width: '100%',
          backgroundColor: heroAccent,
          borderBottomWidth: 2,
          borderColor: '#000000'
        }}
      />

      <View style={{ padding: 16 }}>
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
              width: 108,
              height: 156,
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
              style={{ width: 104, height: 152 }}
            />
          </View>

          <View style={{ flex: 1, justifyContent: 'space-between' }}>
            <View>
              <Text
                variant="title"
                size={21}
                numberOfLines={2}
                style={{ color: '#000000', marginBottom: 4 }}
              >
                {book.title}
              </Text>
              <Text
                size={16}
                numberOfLines={1}
                style={{ color: palette.mutedInk, marginBottom: 6 }}
              >
                {book.author}
              </Text>
              <Text
                size={14}
                numberOfLines={1}
                style={{
                  fontWeight: 'bold',
                  color: vividEnabled ? book.accent : '#000000',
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
            paddingVertical: 7,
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
            Highlight Preset: {highlightObj.name}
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

        <View style={{ flexDirection: 'row', marginTop: 12 }}>
          <View style={{ flex: 1, marginRight: 6 }}>
            <Button onPress={() => onOpenBook(book)}>Resume Book</Button>
          </View>
          <View style={{ flex: 1, marginLeft: 6 }}>
            <Button variant="secondary" onPress={onOpenVividSheet}>
              Color Tools
            </Button>
          </View>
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
  const coverHeight = compact ? 164 : 220;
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
          borderColor: '#000000',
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
          style={{
            width: '100%',
            padding: compact ? 8 : 12,
            backgroundColor: palette.cardSurface
          }}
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
              style={{ width: '100%', height: coverHeight - 4 }}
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
            style={{ color: '#000000', marginBottom: 4 }}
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
            <Text size={12} style={{ fontWeight: 'bold', color: '#000000' }}>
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

function normalizeDeviceBooks(rawItems) {
  if (!Array.isArray(rawItems) || !rawItems.length) return null;
  return rawItems.map((entry, idx) => {
    const pct = Math.max(0, Math.min(100, Number(entry.progress) || 0));
    const status = pct >= 99 ? 'Finished' : pct > 0 ? 'Reading' : 'Up Next';
    const accent = ACCENT_CYCLE[idx % ACCENT_CYCLE.length];
    return {
      id: entry.id || `device-book-${idx}`,
      title: entry.title || 'Untitled Book',
      author: entry.author || 'Local Kindle Book',
      status,
      category: entry.category === 'comics' ? 'comics' : 'book',
      progress: pct,
      chapter: pct > 0 ? 'On Device · In Progress' : 'On Device · Ready to Read',
      pagesLeft:
        status === 'Finished' ? 'Finished' : pct > 0 ? `${pct}% read` : 'Unread',
      accent,
      cover: entry.cover || FALLBACK_COVERS[idx % FALLBACK_COVERS.length],
      path: entry.path || '',
      cdeKey: entry.cdeKey || '',
      cdeType: entry.cdeType || '',
      mimeType: entry.mimeType || '',
      isRealBook: true,
      uri: entry.path
        ? `file://${entry.path}`
        : 'app://com.lab126.KPPMainApp/?view=KPP_LIBRARY'
    };
  });
}

export default function ColorShelf() {
  const extension = useExtension();
  const [vividEnabled] = useSetting('vividEnabled', true);
  const [themePreset] = useSetting('themePreset', 'vivid-editorial');
  const [highlightSwatch] = useSetting('highlightSwatch', 'sunburst-amber');
  const [hideStorefront] = useSetting('hideStorefront', true);
  const [gridMode, setGridMode] = useSetting('gridMode', 'gallery');
  const [boldStatusBadges] = useSetting('boldStatusBadges', true);
  const [replaceHome, setReplaceHome] = useSetting('replaceHome', false);

  const [filter, setFilter] = useState('all');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [bannerNote, setBannerNote] = useState('');
  const [deviceBooks, setDeviceBooks] = useState(null);
  const mounted = useRef(false);
  const triggerFlashRefresh = useAction('flash-refresh');

  useEffect(() => {
    mounted.current = true;
    if (typeof extension.exec === 'function') {
      extension
        .exec(['/bin/sh', `${extension.root}/scan-library.sh`], {
          timeout: 8
        })
        .then((res) => {
          if (!mounted.current || !res || !res.stdout) return;
          try {
            const parsed = JSON.parse(res.stdout.trim());
            const mapped = normalizeDeviceBooks(parsed);
            if (mapped && mapped.length) setDeviceBooks(mapped);
          } catch {
            // Keep sample catalogue when running in browser preview or empty library
          }
        })
        .catch(() => {});
    }
    return () => {
      mounted.current = false;
    };
  }, [extension]);

  useEvent('colorsoft:open-vivid-sheet', () => {
    setSheetOpen(true);
  });

  const catalogue = deviceBooks && deviceBooks.length ? deviceBooks : LIBRARY_BOOKS;
  const palette = resolvePalette(vividEnabled, themePreset);
  const highlightObj =
    HIGHLIGHT_SWATCHES.find((item) => item.id === highlightSwatch) ||
    HIGHLIGHT_SWATCHES[0];

  const heroBook = catalogue.find((item) => item.status === 'Reading') || catalogue[0];

  const filteredBooks = catalogue.filter((book) => {
    if (filter === 'reading') return book.status === 'Reading';
    if (filter === 'unread') return book.status === 'Up Next' || book.progress === 0;
    if (filter === 'comics') return book.category === 'comics';
    return true;
  });

  function openBook(book) {
    // 1. Real local book on the Kindle: invoke stock KPP NativeModules reader
    //    bridge if exposed, plus open-book.sh via appmgrd / KOReader.
    if (book.path) {
      setBannerNote(`Opening “${book.title}”…`);
      try {
        const nm = extension.RN && extension.RN.NativeModules;
        if (nm) {
          const encodedFileUri = 'file://' + encodeURI(book.path);
          if (
            nm.KPPBookLauncherModule &&
            typeof nm.KPPBookLauncherModule.openBook === 'function'
          ) {
            nm.KPPBookLauncherModule.openBook(book.path);
            return;
          }
          if (
            nm.NavigationModule &&
            typeof nm.NavigationModule.navigateTo === 'function'
          ) {
            nm.NavigationModule.navigateTo(
              `app://com.lab126.booklet.reader/${encodedFileUri}`,
              {
                bookFilePath: book.path,
                asin: book.cdeKey || undefined,
                cdeType: book.cdeType || undefined
              }
            );
          }
        }
      } catch {
        // Fall through to open-book.sh via LIPC appmgrd
      }

      if (typeof extension.exec === 'function') {
        extension
          .exec(
            [
              '/bin/sh',
              `${extension.root}/open-book.sh`,
              book.path,
              book.cdeKey || '',
              book.cdeType || '',
              book.id || ''
            ],
            { timeout: 8 }
          )
          .catch(() => {
            try {
              extension.navigate('app://com.lab126.KPPMainApp/?view=KPP_LIBRARY');
            } catch {
              // Ignore in preview
            }
          });
        return;
      }
    }

    // 2. Sample demo book (when no sideloaded books were found in /mnt/us/documents
    //    or when testing in the browser preview): jump straight to Kindle Library!
    if (!book.isRealBook) {
      setBannerNote('Demo preview card — opening your Kindle Library…');
      try {
        extension.navigate('app://com.lab126.KPPMainApp/?view=KPP_LIBRARY');
      } catch {
        // Preview captures navigation in inspector.
      }
      return;
    }

    setBannerNote(`Opening “${book.title}”…`);
    try {
      extension.navigate(book.uri);
    } catch {
      // Preview captures navigation in inspector.
    }
  }

  return (
    <KindleProvider
      firmware={extension.firmware}
      applicationId="com.lab126.KPPMainApp"
      presentation="unified"
      fontScale={1}
    >
      <KindleView name="colorsoft-pro-shelf-root" style={{ flex: 1 }}>
        <ScrollView
          style={{ flex: 1, backgroundColor: palette.paper }}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 16,
            paddingBottom: 92,
            backgroundColor: palette.paper
          }}
        >
          {/* Top Masthead — plain RN Views prevent KPPUIViewWrapper zero-width text wrap */}
          <View
            style={{
              width: '100%',
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderBottomWidth: 2,
              borderColor: '#000000',
              paddingBottom: 12,
              marginBottom: 16
            }}
          >
            <View style={{ flex: 1, paddingRight: 12 }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  flexWrap: 'wrap'
                }}
              >
                <Text
                  variant="title"
                  size={28}
                  numberOfLines={1}
                  style={{ color: '#000000', marginRight: 10 }}
                >
                  ColorShelf
                </Text>
                <View
                  style={{
                    paddingHorizontal: 8,
                    paddingVertical: 2,
                    borderWidth: 2,
                    borderColor: '#000000',
                    backgroundColor: vividEnabled ? JEWEL_TONES.emerald : '#000000'
                  }}
                >
                  <Text
                    size={12}
                    numberOfLines={1}
                    style={{
                      fontWeight: 'bold',
                      color: '#FFFFFF',
                      backgroundColor: vividEnabled ? JEWEL_TONES.emerald : '#000000'
                    }}
                  >
                    {deviceBooks ? `${deviceBooks.length} ON KINDLE` : 'KALEIDO 3'}
                  </Text>
                </View>
              </View>
              <Text
                size={14}
                numberOfLines={1}
                style={{ color: palette.mutedInk, marginTop: 4 }}
              >
                {hideStorefront
                  ? 'Storefront-Free Shelf · Crisp 2px Kaleido 3 Mode'
                  : 'Local Library + Recommendations'}
              </Text>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 0 }}>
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
                  backgroundColor: '#FFFFFF',
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  marginRight: 8
                }}
              >
                <Text size={14} style={{ fontWeight: 'bold', color: '#000000' }}>
                  {gridMode === 'gallery' ? '2-Col' : '3-Col'}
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
                  backgroundColor: vividEnabled ? JEWEL_TONES.royalBlue : '#000000',
                  paddingHorizontal: 12,
                  paddingVertical: 8
                }}
              >
                <Text
                  size={14}
                  style={{
                    fontWeight: 'bold',
                    color: '#FFFFFF',
                    backgroundColor: vividEnabled ? JEWEL_TONES.royalBlue : '#000000'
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
                width: '100%',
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
                numberOfLines={1}
                style={{
                  flex: 1,
                  color: '#FFFFFF',
                  fontWeight: 'bold',
                  backgroundColor: vividEnabled ? JEWEL_TONES.royalBlue : '#000000',
                  marginRight: 8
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

          {replaceHome ? (
            <View
              style={{
                width: '100%',
                borderWidth: 2,
                borderColor: '#000000',
                backgroundColor: '#FFFFFF',
                paddingVertical: 8,
                paddingHorizontal: 12,
                marginBottom: 14,
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
            >
              <Text size={14} style={{ flex: 1, color: '#000000', marginRight: 10 }}>
                ColorShelf is replacing stock Home
              </Text>
              <NativeButton
                accessibilityRole="button"
                accessibilityLabel="Restore Stock Kindle Home"
                type={0}
                active={false}
                onClicked={() => setReplaceHome(false)}
                style={{
                  borderWidth: 2,
                  borderColor: '#000000',
                  backgroundColor: '#000000',
                  paddingHorizontal: 10,
                  paddingVertical: 4
                }}
              >
                <Text
                  size={12}
                  style={{
                    color: '#FFFFFF',
                    backgroundColor: '#000000',
                    fontWeight: 'bold'
                  }}
                >
                  Restore Stock Home
                </Text>
              </NativeButton>
            </View>
          ) : null}

          {/* Quick-Filter Pills + TabBar right at the top for instant filtering */}
          <View style={{ width: '100%', marginBottom: 16 }}>
            <View
              style={{
                width: '100%',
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
                  : '#FFFFFF';
                const pillFg = active ? '#FFFFFF' : '#000000';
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

          {/* Continue Reading Hero Card */}
          {heroBook ? (
            <ContinueReadingHero
              book={heroBook}
              palette={palette}
              vividEnabled={vividEnabled}
              boldStatusBadges={boldStatusBadges}
              highlightObj={highlightObj}
              onOpenBook={openBook}
              onOpenVividSheet={() => setSheetOpen(true)}
            />
          ) : null}

          <Divider thickness={2} color="#000000" style={{ marginBottom: 16 }} />

          {/* Book Cover Grid */}
          <View
            style={{
              width: '100%',
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 12
            }}
          >
            <Text variant="title" size={20} style={{ color: '#000000' }}>
              Your Shelf ({filteredBooks.length})
            </Text>
            <Text
              size={14}
              style={{ fontWeight: 'bold', color: palette.primaryAccent }}
            >
              {palette.label}
            </Text>
          </View>

          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 }}
          >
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
                width: '100%',
                borderWidth: 2,
                borderColor: '#000000',
                backgroundColor: '#FFFFFF',
                padding: 14,
                marginTop: 8
              }}
            >
              <Text variant="title" size={16} style={{ color: '#000000' }}>
                Storefront Recommendations Visible
              </Text>
              <Text size={14} style={{ color: palette.mutedInk, marginTop: 4 }}>
                Enable “Hide Amazon Storefront Recommendations” in Settings → Extensions
                → Colorsoft Pro for a pure offline shelf.
              </Text>
            </View>
          ) : null}

          <VividControlSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} />
          <FlashRefreshOverlay />
        </ScrollView>
      </KindleView>
    </KindleProvider>
  );
}
