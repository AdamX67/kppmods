import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import {
  Button,
  Dialog,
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
  SHELF_ICONS,
  SHELF_NAV_TABS,
  STATUS_STYLES,
  resolvePalette
} from './palette';
import { FlashRefreshOverlay, VividControlSheet } from './VividTools';

const NativeButton = 'KPPUnifiedButton';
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
        paddingHorizontal: bold ? 8 : 6,
        paddingVertical: 2,
        alignSelf: 'flex-start'
      }}
    >
      <Text
        size={bold ? 11 : 10}
        numberOfLines={1}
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

function SlimKaleidoProgress({ value, accent, vividEnabled, height = 6 }) {
  const clamped = Math.max(0, Math.min(100, value));
  const barColor = vividEnabled ? accent : '#000000';
  return (
    <View style={{ width: '100%' }}>
      <View
        style={{
          height,
          width: '100%',
          backgroundColor: '#E2E2E2',
          borderWidth: 1,
          borderColor: '#000000',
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

function EditorialCoverFrame({
  book,
  width,
  height,
  vividEnabled,
  boldStatusBadges,
  showBadge = true
}) {
  const spineColor = vividEnabled ? book.accent : '#000000';

  return (
    <View
      style={{
        width: width || '100%',
        height,
        borderWidth: 2,
        borderColor: '#000000',
        backgroundColor: '#FFFFFF',
        overflow: 'hidden'
      }}
    >
      {book.cover ? (
        <Image
          source={book.cover}
          resizeMode="cover"
          invertInDarkMode={false}
          accessibilityLabel=""
          style={{ width: '100%', height: height - 4 }}
        />
      ) : (
        /* Editorial typography book cover when a sideloaded file has no thumbnail */
        <View
          style={{
            flex: 1,
            flexDirection: 'row',
            backgroundColor: '#FFFFFF'
          }}
        >
          <View
            style={{
              width: 10,
              height: '100%',
              backgroundColor: spineColor,
              borderRightWidth: 2,
              borderColor: '#000000'
            }}
          />
          <View
            style={{
              flex: 1,
              padding: 10,
              justifyContent: 'space-between',
              backgroundColor: '#FFFFFF'
            }}
          >
            <StatusPill
              status={book.status}
              bold={boldStatusBadges}
              vividEnabled={vividEnabled}
            />
            <View>
              <Text
                variant="title"
                size={15}
                numberOfLines={3}
                style={{ color: '#000000', marginBottom: 4 }}
              >
                {book.title}
              </Text>
              <Text size={12} numberOfLines={1} style={{ color: '#222222' }}>
                {book.author}
              </Text>
            </View>
          </View>
        </View>
      )}

      {showBadge && book.cover ? (
        <View style={{ position: 'absolute', top: 6, left: 6 }}>
          <StatusPill
            status={book.status}
            bold={boldStatusBadges}
            vividEnabled={vividEnabled}
          />
        </View>
      ) : null}
    </View>
  );
}

function ContinueReadingSpotlight({
  book,
  vividEnabled,
  boldStatusBadges,
  highlightObj,
  onOpenBook,
  onOpenBookActions,
  onOpenVividSheet
}) {
  const accentColor = vividEnabled ? book.accent : '#000000';
  const swatchFill = vividEnabled ? highlightObj.fill : '#FFFFFF';

  return (
    <View
      style={{
        width: '100%',
        paddingVertical: 14,
        borderBottomWidth: 2,
        borderColor: '#000000',
        marginBottom: 14
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'stretch' }}>
        {/* Left: Crisp Hero Cover */}
        <NativeButton
          accessibilityRole="button"
          accessibilityLabel={`Resume ${book.title}`}
          type={0}
          active={false}
          onClicked={() => onOpenBook(book)}
          style={{
            width: 122,
            height: 178,
            marginRight: 18,
            backgroundColor: '#FFFFFF'
          }}
        >
          <EditorialCoverFrame
            book={book}
            width={122}
            height={178}
            vividEnabled={vividEnabled}
            boldStatusBadges={boldStatusBadges}
            showBadge={false}
          />
        </NativeButton>

        {/* Right: Clean Editorial Metadata, Progress & Actions */}
        <View style={{ flex: 1, justifyContent: 'space-between' }}>
          <View>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 4
              }}
            >
              <Text
                size={12}
                style={{
                  fontWeight: 'bold',
                  color: accentColor
                }}
              >
                CONTINUE READING
              </Text>
              <StatusPill
                status={book.status}
                bold={boldStatusBadges}
                vividEnabled={vividEnabled}
              />
            </View>

            <Text
              variant="title"
              size={24}
              numberOfLines={2}
              style={{ color: '#000000', marginBottom: 2 }}
            >
              {book.title}
            </Text>
            <Text
              size={15}
              numberOfLines={1}
              style={{ color: '#222222', marginBottom: 10 }}
            >
              {book.author}
            </Text>

            {/* Progress Line */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                marginBottom: 8
              }}
            >
              <View style={{ flex: 1, marginRight: 10 }}>
                <SlimKaleidoProgress
                  value={book.progress}
                  accent={book.accent}
                  vividEnabled={vividEnabled}
                  height={8}
                />
              </View>
              <Text size={13} style={{ fontWeight: 'bold', color: '#000000' }}>
                {book.progress}%
              </Text>
              <Text size={13} style={{ color: '#333333', marginLeft: 8 }}>
                {book.chapter}
              </Text>
            </View>

            {/* Compact Kaleido 3 Highlight Swatch Pill */}
            <NativeButton
              accessibilityRole="button"
              accessibilityLabel={`Highlight preset ${highlightObj.name}`}
              type={0}
              active={false}
              onClicked={onOpenVividSheet}
              style={{
                alignSelf: 'flex-start',
                borderWidth: 2,
                borderColor: '#000000',
                backgroundColor: swatchFill,
                paddingHorizontal: 8,
                paddingVertical: 3,
                marginBottom: 8
              }}
            >
              <Text
                size={12}
                style={{
                  fontWeight: 'bold',
                  color: '#000000',
                  backgroundColor: swatchFill
                }}
              >
                Highlight: {highlightObj.name} ({highlightObj.tag})
              </Text>
            </NativeButton>
          </View>

          {/* Action Row: Solid Resume + Clean Book Actions */}
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 172, marginRight: 12 }}>
              <Button onPress={() => onOpenBook(book)}>Resume</Button>
            </View>
            <NativeButton
              accessibilityRole="button"
              accessibilityLabel={`Book actions for ${book.title}`}
              type={0}
              active={false}
              onClicked={() => onOpenBookActions(book)}
              style={{
                height: 52,
                paddingHorizontal: 14,
                borderWidth: 2,
                borderColor: '#000000',
                backgroundColor: '#FFFFFF',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Text size={15} style={{ fontWeight: 'bold', color: '#000000' }}>
                Book actions
              </Text>
            </NativeButton>
          </View>
        </View>
      </View>
    </View>
  );
}

function ShelfCoverTile({
  book,
  columns,
  vividEnabled,
  boldStatusBadges,
  onOpenBook,
  onOpenBookActions
}) {
  const widthPct = columns === 2 ? '50%' : columns === 3 ? '33.333%' : '25%';
  const coverHeight = columns === 2 ? 236 : columns === 3 ? 188 : 154;

  return (
    <View style={{ width: widthPct, paddingHorizontal: 6, marginBottom: 16 }}>
      <NativeButton
        accessibilityRole="button"
        accessibilityLabel={`${book.title} by ${book.author}`}
        type={0}
        active={false}
        onClicked={() => onOpenBook(book)}
        onLongPress={() => onOpenBookActions(book)}
        style={{
          width: '100%',
          backgroundColor: '#FFFFFF',
          alignItems: 'stretch',
          justifyContent: 'flex-start'
        }}
      >
        <EditorialCoverFrame
          book={book}
          height={coverHeight}
          vividEnabled={vividEnabled}
          boldStatusBadges={boldStatusBadges}
          showBadge={boldStatusBadges}
        />

        <View style={{ width: '100%', marginTop: 6 }}>
          <SlimKaleidoProgress
            value={book.progress}
            accent={book.accent}
            vividEnabled={vividEnabled}
            height={5}
          />
        </View>

        <Text
          variant="title"
          size={columns >= 4 ? 14 : 16}
          numberOfLines={2}
          style={{ color: '#000000', marginTop: 6 }}
        >
          {book.title}
        </Text>
        <Text size={13} numberOfLines={1} style={{ color: '#222222', marginTop: 2 }}>
          {book.progress >= 100
            ? 'Read'
            : book.progress > 0
              ? `${book.progress}% read`
              : book.author}
        </Text>
      </NativeButton>
    </View>
  );
}

function ShelfListRow({
  book,
  vividEnabled,
  boldStatusBadges,
  onOpenBook,
  onOpenBookActions
}) {
  return (
    <View
      style={{
        width: '100%',
        borderBottomWidth: 2,
        borderColor: '#000000',
        paddingVertical: 10,
        flexDirection: 'row',
        alignItems: 'center'
      }}
    >
      <NativeButton
        accessibilityRole="button"
        accessibilityLabel={`${book.title} by ${book.author}`}
        type={0}
        active={false}
        onClicked={() => onOpenBook(book)}
        style={{
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: '#FFFFFF'
        }}
      >
        <View style={{ width: 54, height: 78, marginRight: 14 }}>
          <EditorialCoverFrame
            book={book}
            width={54}
            height={78}
            vividEnabled={vividEnabled}
            boldStatusBadges={boldStatusBadges}
            showBadge={false}
          />
        </View>

        <View style={{ flex: 1, paddingRight: 10 }}>
          <Text
            variant="title"
            size={17}
            numberOfLines={1}
            style={{ color: '#000000' }}
          >
            {book.title}
          </Text>
          <Text
            size={14}
            numberOfLines={1}
            style={{ color: '#222222', marginBottom: 6 }}
          >
            {book.author} · {book.folder || 'Documents'}
          </Text>
          <SlimKaleidoProgress
            value={book.progress}
            accent={book.accent}
            vividEnabled={vividEnabled}
            height={6}
          />
        </View>

        <View style={{ alignItems: 'flex-end', marginRight: 8 }}>
          <StatusPill
            status={book.status}
            bold={boldStatusBadges}
            vividEnabled={vividEnabled}
          />
          <Text
            size={12}
            style={{ fontWeight: 'bold', color: '#000000', marginTop: 4 }}
          >
            {book.progress}%
          </Text>
        </View>
      </NativeButton>

      <NativeButton
        accessibilityRole="button"
        accessibilityLabel={`Actions for ${book.title}`}
        type={0}
        active={false}
        onClicked={() => onOpenBookActions(book)}
        style={{
          borderWidth: 2,
          borderColor: '#000000',
          backgroundColor: '#FFFFFF',
          paddingHorizontal: 10,
          paddingVertical: 8
        }}
      >
        <Text size={14} style={{ fontWeight: 'bold', color: '#000000' }}>
          •••
        </Text>
      </NativeButton>
    </View>
  );
}

function GroupDirectoryRow({ label, count, accent, vividEnabled, onSelect }) {
  const pillBg = vividEnabled ? accent : '#000000';
  return (
    <NativeButton
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${count} items`}
      type={0}
      active={false}
      onClicked={onSelect}
      style={{
        width: '100%',
        borderWidth: 2,
        borderColor: '#000000',
        backgroundColor: '#FFFFFF',
        paddingHorizontal: 14,
        paddingVertical: 12,
        marginBottom: 10,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
        <View
          style={{
            width: 10,
            height: 28,
            backgroundColor: pillBg,
            marginRight: 12
          }}
        />
        <Text variant="title" size={18} numberOfLines={1} style={{ color: '#000000' }}>
          {label}
        </Text>
      </View>
      <View
        style={{
          borderWidth: 2,
          borderColor: '#000000',
          backgroundColor: pillBg,
          paddingHorizontal: 10,
          paddingVertical: 3
        }}
      >
        <Text
          size={13}
          style={{ fontWeight: 'bold', color: '#FFFFFF', backgroundColor: pillBg }}
        >
          {count} {count === 1 ? 'book' : 'books'}
        </Text>
      </View>
    </NativeButton>
  );
}

function formatLastOpened(ts) {
  const num = Number(ts) || 0;
  if (num <= 0) return 'On device';
  const ms = num < 10000000000 ? num * 1000 : num;
  const diffHours = Math.max(0, (Date.now() - ms) / 3600000);
  if (diffHours < 24) return 'Opened today';
  if (diffHours < 48) return 'Opened yesterday';
  const days = Math.floor(diffHours / 24);
  if (days < 30) return `${days}d ago`;
  return 'In library';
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
      author: entry.author || 'On Your Kindle',
      folder: entry.folder || 'documents',
      status,
      category: entry.category === 'comics' ? 'comics' : 'book',
      progress: pct,
      chapter: formatLastOpened(entry.lastAccess),
      pagesLeft: status === 'Finished' ? 'Read' : pct > 0 ? `${pct}% read` : 'New',
      accent,
      cover: entry.cover || '',
      path: entry.path || '',
      cdeKey: entry.cdeKey || '',
      cdeType: entry.cdeType || '',
      isRealBook: true,
      uri: 'app://com.lab126.KPPMainApp/?view=KPP_LIBRARY'
    };
  });
}

export default function ColorShelf() {
  const extension = useExtension();
  const [vividEnabled] = useSetting('vividEnabled', true);
  const [themePreset] = useSetting('themePreset', 'vivid-editorial');
  const [highlightSwatch] = useSetting('highlightSwatch', 'sunburst-amber');
  const [hideStorefront] = useSetting('hideStorefront', true);
  const [gridMode, setGridMode] = useSetting('gridMode', 'compact');
  const [boldStatusBadges] = useSetting('boldStatusBadges', true);
  const [replaceHome, setReplaceHome] = useSetting('replaceHome', false);

  const [navSection, setNavSection] = useState('recent');
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [filter, setFilter] = useState('all');
  const [viewLayout, setViewLayout] = useState('grid'); // 'grid' | 'list'
  const [page, setPage] = useState(0);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedBook, setSelectedBook] = useState(null);
  const [deviceBooks, setDeviceBooks] = useState(null);
  const [scanning, setScanning] = useState(false);
  const mounted = useRef(false);
  const triggerFlashRefresh = useAction('flash-refresh');

  const scanDeviceLibrary = useCallback(() => {
    if (typeof extension.exec !== 'function') return;
    setScanning(true);
    extension
      .exec(['/bin/sh', `${extension.root}/scan-library.sh`], {
        timeout: 10
      })
      .then((res) => {
        if (!mounted.current) return;
        setScanning(false);
        if (!res || !res.stdout) return;
        try {
          const parsed = JSON.parse(res.stdout.trim());
          const mapped = normalizeDeviceBooks(parsed);
          if (mapped && mapped.length) setDeviceBooks(mapped);
        } catch {
          // Keep fallback catalogue in preview
        }
      })
      .catch(() => {
        if (mounted.current) setScanning(false);
      });
  }, [extension]);

  useEffect(() => {
    mounted.current = true;
    scanDeviceLibrary();
    return () => {
      mounted.current = false;
    };
  }, [scanDeviceLibrary]);

  useEvent('colorsoft:open-vivid-sheet', () => {
    setSheetOpen(true);
  });

  const catalogue = deviceBooks && deviceBooks.length ? deviceBooks : LIBRARY_BOOKS;
  const palette = resolvePalette(vividEnabled, themePreset);
  const highlightObj =
    HIGHLIGHT_SWATCHES.find((item) => item.id === highlightSwatch) ||
    HIGHLIGHT_SWATCHES[0];

  const heroBook = catalogue.find((item) => item.status === 'Reading') || catalogue[0];

  // Filter & section logic
  const sectionBooks = catalogue.filter((book) => {
    if (navSection === 'comics' && book.category !== 'comics') return false;
    if (navSection === 'folders' && selectedGroup && book.folder !== selectedGroup)
      return false;
    if (navSection === 'authors' && selectedGroup && book.author !== selectedGroup)
      return false;
    if (filter === 'reading') return book.status === 'Reading';
    if (filter === 'unread') return book.status === 'Up Next' || book.progress === 0;
    if (filter === 'comics') return book.category === 'comics';
    return true;
  });

  // Group summaries for Folders / Authors tabs
  const groups = (() => {
    if (navSection !== 'folders' && navSection !== 'authors') return null;
    if (selectedGroup) return null;
    const counts = {};
    catalogue.forEach((b) => {
      const key = navSection === 'folders' ? b.folder || 'documents' : b.author;
      counts[key] = (counts[key] || 0) + 1;
    });
    return Object.keys(counts)
      .sort((a, b) => counts[b] - counts[a])
      .map((name, idx) => ({
        name,
        count: counts[name],
        accent: ACCENT_CYCLE[idx % ACCENT_CYCLE.length]
      }));
  })();

  // Pagination: crisp e-ink pages (zero scroll blur!)
  const columns = gridMode === 'gallery' ? 2 : 4;
  const itemsPerPage = viewLayout === 'list' ? 5 : columns === 2 ? 4 : 8;
  const totalPages = Math.max(1, Math.ceil(sectionBooks.length / itemsPerPage));
  const safePage = Math.min(page, totalPages - 1);
  const pagedBooks = sectionBooks.slice(
    safePage * itemsPerPage,
    (safePage + 1) * itemsPerPage
  );

  function changeNavSection(next) {
    setNavSection(next);
    setSelectedGroup(null);
    setPage(0);
  }

  function changeFilter(next) {
    setFilter(next);
    setPage(0);
  }

  function openBook(book, forceKoreader = false) {
    if (book.path && typeof extension.exec === 'function') {
      if (forceKoreader) {
        const cleanPath = book.path.replace(/^\/mnt\/base-us\//, '/mnt/us/');
        extension
          .exec(['/bin/sh', '-c', `/mnt/us/koreader/koreader.sh "${cleanPath}" &`], {
            timeout: 6
          })
          .catch(() => {});
        return;
      }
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

    try {
      extension.navigate('app://com.lab126.KPPMainApp/?view=KPP_LIBRARY');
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
            paddingTop: 6,
            paddingBottom: 88,
            backgroundColor: palette.paper
          }}
        >
          {/* 1. Top Navigation Sub-Bar: Recent | Folders | Comics | Authors + Vivid Palette & Flash */}
          <View
            style={{
              width: '100%',
              flexDirection: 'row',
              alignItems: 'center',
              borderBottomWidth: 2,
              borderColor: '#000000',
              marginBottom: 10
            }}
          >
            <View style={{ flex: 1 }}>
              <TabBar
                tabs={SHELF_NAV_TABS}
                value={navSection}
                onValueChange={changeNavSection}
                style={{ backgroundColor: palette.paper }}
              />
            </View>

            <NativeButton
              accessibilityRole="button"
              accessibilityLabel="Open Colorsoft Vivid UI Studio"
              type={0}
              active={false}
              onClicked={() => setSheetOpen(true)}
              style={{
                width: 44,
                height: 44,
                marginLeft: 8,
                borderWidth: 2,
                borderColor: '#000000',
                backgroundColor: '#FFFFFF',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Image
                source={SHELF_ICONS.palette}
                invertInDarkMode={false}
                style={{ width: 24, height: 24 }}
              />
            </NativeButton>

            <NativeButton
              accessibilityRole="button"
              accessibilityLabel="Full Screen Flash Refresh"
              type={0}
              active={false}
              onClicked={() => triggerFlashRefresh()}
              style={{
                width: 44,
                height: 44,
                marginLeft: 6,
                borderWidth: 2,
                borderColor: '#000000',
                backgroundColor: '#FFFFFF',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Image
                source={SHELF_ICONS.flash}
                invertInDarkMode={false}
                style={{ width: 22, height: 22 }}
              />
            </NativeButton>
          </View>

          {/* Optional Restore Stock Home banner if user enabled Home replacement */}
          {replaceHome ? (
            <View
              style={{
                width: '100%',
                borderWidth: 2,
                borderColor: '#000000',
                backgroundColor: '#FFFFFF',
                paddingVertical: 6,
                paddingHorizontal: 12,
                marginBottom: 10,
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
            >
              <Text size={13} style={{ flex: 1, color: '#000000', marginRight: 8 }}>
                ColorShelf is active on Home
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

          {/* 2. Continue Reading Spotlight (shown on Recent view) */}
          {navSection === 'recent' && heroBook ? (
            <ContinueReadingSpotlight
              book={heroBook}
              vividEnabled={vividEnabled}
              boldStatusBadges={boldStatusBadges}
              highlightObj={highlightObj}
              onOpenBook={openBook}
              onOpenBookActions={(b) => setSelectedBook(b)}
              onOpenVividSheet={() => setSheetOpen(true)}
            />
          ) : null}

          {/* 3. Section Header + Quick Filter Pills + Grid/List Switcher */}
          <View
            style={{
              width: '100%',
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 10
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
              {selectedGroup ? (
                <NativeButton
                  accessibilityRole="button"
                  accessibilityLabel="Back to all groups"
                  type={0}
                  active={false}
                  onClicked={() => {
                    setSelectedGroup(null);
                    setPage(0);
                  }}
                  style={{
                    borderWidth: 2,
                    borderColor: '#000000',
                    backgroundColor: '#000000',
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    marginRight: 10
                  }}
                >
                  <Text
                    size={13}
                    style={{
                      fontWeight: 'bold',
                      color: '#FFFFFF',
                      backgroundColor: '#000000'
                    }}
                  >
                    ‹ All
                  </Text>
                </NativeButton>
              ) : null}

              <Text
                variant="title"
                size={20}
                numberOfLines={1}
                style={{ color: '#000000' }}
              >
                {selectedGroup
                  ? selectedGroup
                  : navSection === 'folders'
                    ? 'Folders'
                    : navSection === 'authors'
                      ? 'Authors'
                      : navSection === 'comics'
                        ? 'Comics & Manga'
                        : 'Recently opened'}
              </Text>
            </View>

            {/* Right Controls: 2-Col/4-Col Density + Grid/List Icons */}
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              {viewLayout === 'grid' && !groups ? (
                <NativeButton
                  accessibilityRole="button"
                  accessibilityLabel="Switch cover size"
                  type={0}
                  active={false}
                  onClicked={() => {
                    setGridMode(gridMode === 'gallery' ? 'compact' : 'gallery');
                    setPage(0);
                  }}
                  style={{
                    height: 36,
                    paddingHorizontal: 10,
                    borderWidth: 2,
                    borderColor: '#000000',
                    backgroundColor: '#FFFFFF',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginRight: 8
                  }}
                >
                  <Text size={12} style={{ fontWeight: 'bold', color: '#000000' }}>
                    {columns === 2 ? 'Large 2×' : 'Shelf 4×'}
                  </Text>
                </NativeButton>
              ) : null}

              <NativeButton
                accessibilityRole="button"
                accessibilityLabel="Grid view"
                type={0}
                active={false}
                onClicked={() => {
                  setViewLayout('grid');
                  setPage(0);
                }}
                style={{
                  width: 38,
                  height: 36,
                  borderWidth: 2,
                  borderColor: '#000000',
                  backgroundColor: '#FFFFFF',
                  borderBottomWidth: viewLayout === 'grid' ? 4 : 2,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginRight: 6
                }}
              >
                <Image
                  source={SHELF_ICONS.grid}
                  invertInDarkMode={false}
                  style={{ width: 20, height: 20 }}
                />
              </NativeButton>

              <NativeButton
                accessibilityRole="button"
                accessibilityLabel="List view"
                type={0}
                active={false}
                onClicked={() => {
                  setViewLayout('list');
                  setPage(0);
                }}
                style={{
                  width: 38,
                  height: 36,
                  borderWidth: 2,
                  borderColor: '#000000',
                  backgroundColor: '#FFFFFF',
                  borderBottomWidth: viewLayout === 'list' ? 4 : 2,
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <Image
                  source={SHELF_ICONS.list}
                  invertInDarkMode={false}
                  style={{ width: 20, height: 20 }}
                />
              </NativeButton>
            </View>
          </View>

          {/* Quick-Filter Pills (`All`, `Reading`, `Unread`, `Comics/Manga`) */}
          {!groups ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 14 }}>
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
                    onClicked={() => changeFilter(pill.value)}
                    style={{
                      borderWidth: 2,
                      borderColor: '#000000',
                      backgroundColor: pillBg,
                      paddingHorizontal: 12,
                      paddingVertical: 5,
                      marginRight: 8,
                      marginBottom: 6
                    }}
                  >
                    <Text
                      size={13}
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
          ) : null}

          {/* 4. Main Content Area: Folders/Authors Directory OR Paginated Cover Shelf */}
          {groups ? (
            <View style={{ width: '100%', marginBottom: 16 }}>
              {groups.map((grp) => (
                <GroupDirectoryRow
                  key={grp.name}
                  label={grp.name}
                  count={grp.count}
                  accent={grp.accent}
                  vividEnabled={vividEnabled}
                  onSelect={() => {
                    setSelectedGroup(grp.name);
                    setPage(0);
                  }}
                />
              ))}
            </View>
          ) : viewLayout === 'list' ? (
            <View style={{ width: '100%', borderTopWidth: 2, borderColor: '#000000' }}>
              {pagedBooks.map((book) => (
                <ShelfListRow
                  key={book.id}
                  book={book}
                  vividEnabled={vividEnabled}
                  boldStatusBadges={boldStatusBadges}
                  onOpenBook={openBook}
                  onOpenBookActions={(b) => setSelectedBook(b)}
                />
              ))}
            </View>
          ) : (
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                marginHorizontal: -6,
                minHeight: 240
              }}
            >
              {pagedBooks.map((book) => (
                <ShelfCoverTile
                  key={book.id}
                  book={book}
                  columns={columns}
                  vividEnabled={vividEnabled}
                  boldStatusBadges={boldStatusBadges}
                  onOpenBook={openBook}
                  onOpenBookActions={(b) => setSelectedBook(b)}
                />
              ))}
            </View>
          )}

          {/* 5. Crisp Bottom E-Ink Status & Page Bar (beats KoKindle!) */}
          <Divider
            thickness={2}
            color="#000000"
            style={{ marginTop: 8, marginBottom: 10 }}
          />

          <View
            style={{
              width: '100%',
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 12
            }}
          >
            <Text size={14} style={{ color: '#000000' }}>
              {deviceBooks
                ? `Up to date: ${catalogue.length} books on Kindle`
                : `Preview shelf: ${catalogue.length} sample books`}{' '}
              · {palette.label}
            </Text>

            <NativeButton
              accessibilityRole="button"
              accessibilityLabel="Rescan Kindle library"
              disabled={scanning}
              type={0}
              active={false}
              onClicked={scanDeviceLibrary}
              style={{
                borderWidth: 2,
                borderColor: '#000000',
                backgroundColor: '#FFFFFF',
                paddingHorizontal: 12,
                paddingVertical: 5
              }}
            >
              <Text size={14} style={{ fontWeight: 'bold', color: '#000000' }}>
                {scanning ? 'Scanning…' : '↻ Refresh'}
              </Text>
            </NativeButton>
          </View>

          {!groups ? (
            <View
              style={{
                width: '100%',
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
            >
              <NativeButton
                accessibilityRole="button"
                accessibilityLabel="Previous page"
                disabled={safePage <= 0}
                type={0}
                active={false}
                onClicked={() => setPage(Math.max(0, safePage - 1))}
                style={{
                  paddingVertical: 6,
                  paddingHorizontal: 12,
                  borderWidth: 2,
                  borderColor: safePage <= 0 ? '#BBBBBB' : '#000000',
                  backgroundColor: '#FFFFFF'
                }}
              >
                <Text
                  size={15}
                  style={{
                    fontWeight: 'bold',
                    color: safePage <= 0 ? '#999999' : '#000000'
                  }}
                >
                  ‹ Previous
                </Text>
              </NativeButton>

              <View style={{ alignItems: 'center' }}>
                <Text size={14} style={{ fontWeight: 'bold', color: '#000000' }}>
                  Page {safePage + 1} of {totalPages}
                </Text>
                <View style={{ flexDirection: 'row', marginTop: 4 }}>
                  {Array.from({ length: Math.min(totalPages, 7) }, (_, idx) => {
                    const activeDot = idx === safePage;
                    const dotColor = activeDot
                      ? vividEnabled
                        ? palette.primaryAccent
                        : '#000000'
                      : '#CCCCCC';
                    return (
                      <View
                        key={idx}
                        style={{
                          width: activeDot ? 14 : 7,
                          height: 7,
                          backgroundColor: dotColor,
                          borderWidth: 1,
                          borderColor: '#000000',
                          marginHorizontal: 2
                        }}
                      />
                    );
                  })}
                </View>
              </View>

              <NativeButton
                accessibilityRole="button"
                accessibilityLabel="Next page"
                disabled={safePage >= totalPages - 1}
                type={0}
                active={false}
                onClicked={() => setPage(Math.min(totalPages - 1, safePage + 1))}
                style={{
                  paddingVertical: 6,
                  paddingHorizontal: 12,
                  borderWidth: 2,
                  borderColor: safePage >= totalPages - 1 ? '#BBBBBB' : '#000000',
                  backgroundColor: '#FFFFFF'
                }}
              >
                <Text
                  size={15}
                  style={{
                    fontWeight: 'bold',
                    color: safePage >= totalPages - 1 ? '#999999' : '#000000'
                  }}
                >
                  Next ›
                </Text>
              </NativeButton>
            </View>
          ) : null}

          {!hideStorefront ? (
            <View
              style={{
                width: '100%',
                borderWidth: 2,
                borderColor: '#000000',
                backgroundColor: '#FFFFFF',
                padding: 12,
                marginTop: 14
              }}
            >
              <Text size={13} style={{ color: '#222222' }}>
                Storefront recommendations enabled (toggle off in Settings → Extensions
                → Colorsoft Pro).
              </Text>
            </View>
          ) : null}

          {/* Book Actions Modal Dialog */}
          <Dialog
            visible={!!selectedBook}
            title={selectedBook ? selectedBook.title : 'Book actions'}
            confirmLabel="Open in Kindle Reader"
            cancelLabel="Close"
            onConfirm={() => {
              const target = selectedBook;
              setSelectedBook(null);
              if (target) openBook(target, false);
            }}
            onCancel={() => setSelectedBook(null)}
          >
            {selectedBook ? (
              <View style={{ marginBottom: 16 }}>
                <Text size={15} style={{ color: '#000000', marginBottom: 6 }}>
                  Author: {selectedBook.author}
                </Text>
                <Text size={14} style={{ color: '#333333', marginBottom: 12 }}>
                  Progress: {selectedBook.progress}% · Folder:{' '}
                  {selectedBook.folder || 'documents'}
                </Text>
                {selectedBook.path ? (
                  <Button
                    variant="secondary"
                    onPress={() => {
                      const target = selectedBook;
                      setSelectedBook(null);
                      openBook(target, true);
                    }}
                  >
                    Open in KOReader
                  </Button>
                ) : null}
              </View>
            ) : null}
          </Dialog>

          <VividControlSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} />
          <FlashRefreshOverlay />
        </ScrollView>
      </KindleView>
    </KindleProvider>
  );
}
