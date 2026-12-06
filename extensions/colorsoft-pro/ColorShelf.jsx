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
  Text as KindleText,
  View as KindleView
} from 'react-kindle';
import { useAction, useEvent, useExtension, useSetting } from '@kppmods/react';
import {
  HIGHLIGHT_SWATCHES,
  HOME_BACKGROUNDS,
  JEWEL_TONES,
  LIBRARY_BOOKS,
  QUICK_FILTERS,
  SHELF_ICONS,
  SHELF_NAV_TABS,
  STATUS_STYLES,
  resolvePalette,
  resolveUiFontFamily
} from './palette';
import {
  CustomRestartSplashOverlay,
  FlashRefreshOverlay,
  PowerPersonalizationToolkit,
  VividControlSheet
} from './VividTools';

const NativeButton = 'KPPUnifiedButton';
const ACCENT_CYCLE = [
  JEWEL_TONES.royalBlue,
  JEWEL_TONES.crimson,
  JEWEL_TONES.emerald,
  JEWEL_TONES.amber
];

function FontText({ style, fontFamily, ...props }) {
  return <KindleText {...props} style={fontFamily ? [style, { fontFamily }] : style} />;
}

function StatusPill({ status, bold, vividEnabled, fontFamily }) {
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
      <FontText
        size={bold ? 11 : 10}
        numberOfLines={1}
        fontFamily={fontFamily}
        style={{
          fontWeight: 'bold',
          color: '#FFFFFF',
          backgroundColor: bg
        }}
      >
        {spec.label}
      </FontText>
    </View>
  );
}

function FormatChip({ format, fontFamily }) {
  const label = (format || 'BOOK').toUpperCase();
  return (
    <View
      style={{
        borderWidth: 2,
        borderColor: '#000000',
        backgroundColor: '#FFFFFF',
        paddingHorizontal: 6,
        paddingVertical: 1,
        alignSelf: 'flex-start'
      }}
    >
      <FontText
        size={10}
        numberOfLines={1}
        fontFamily={fontFamily}
        style={{ fontWeight: 'bold', color: '#000000', backgroundColor: '#FFFFFF' }}
      >
        {label}
      </FontText>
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
  fontFamily,
  showBadge = true,
  compact = false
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
        <View
          style={{
            flex: 1,
            flexDirection: 'row',
            backgroundColor: '#FFFFFF'
          }}
        >
          <View
            style={{
              width: compact ? 7 : 10,
              height: '100%',
              backgroundColor: spineColor,
              borderRightWidth: 2,
              borderColor: '#000000'
            }}
          />
          <View
            style={{
              flex: 1,
              padding: compact ? 6 : 10,
              justifyContent: 'space-between',
              backgroundColor: '#FFFFFF'
            }}
          >
            {!compact ? (
              <StatusPill
                status={book.status}
                bold={boldStatusBadges}
                vividEnabled={vividEnabled}
                fontFamily={fontFamily}
              />
            ) : (
              <FormatChip format={book.format} fontFamily={fontFamily} />
            )}
            <View>
              <FontText
                variant="title"
                size={compact ? 11 : 15}
                numberOfLines={compact ? 2 : 3}
                fontFamily={fontFamily}
                style={{ color: '#000000', marginBottom: 2 }}
              >
                {book.title}
              </FontText>
              {!compact ? (
                <FontText
                  size={12}
                  numberOfLines={1}
                  fontFamily={fontFamily}
                  style={{ color: '#222222' }}
                >
                  {book.author}
                </FontText>
              ) : null}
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
            fontFamily={fontFamily}
          />
        </View>
      ) : null}
    </View>
  );
}

function EditorialHomeMasthead({
  stats,
  vividEnabled,
  palette,
  uiFont,
  fontFamily,
  homeBackground,
  replaceHome,
  onToggleReplaceHome,
  onToggleKalam,
  onCycleWallpaper,
  onSelectFilter
}) {
  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return 'MORNING EDITION';
    if (h < 18) return 'AFTERNOON EDITION';
    return 'EVENING EDITION';
  })();

  const dateLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  });

  const accentBg = vividEnabled ? palette.primaryAccent : '#000000';
  const readingBg = vividEnabled ? JEWEL_TONES.royalBlue : '#000000';
  const finishedBg = vividEnabled ? JEWEL_TONES.emerald : '#000000';
  const foldersBg = vividEnabled ? JEWEL_TONES.amber : '#000000';
  const hasWallpaper = homeBackground && homeBackground !== 'none';

  return (
    <View
      style={{
        width: '100%',
        borderBottomWidth: 2,
        borderColor: '#000000',
        paddingBottom: 10,
        marginBottom: 12
      }}
    >
      {/* Top Issue & Quick Personalization Ribbon */}
      <View
        style={{
          width: '100%',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 8
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            flex: 1,
            backgroundColor: '#FFFFFF',
            paddingHorizontal: hasWallpaper ? 6 : 0,
            paddingVertical: hasWallpaper ? 2 : 0,
            borderWidth: hasWallpaper ? 2 : 0,
            borderColor: '#000000',
            marginRight: 8
          }}
        >
          <View
            style={{
              backgroundColor: accentBg,
              borderWidth: 2,
              borderColor: '#000000',
              paddingHorizontal: 8,
              paddingVertical: 2,
              marginRight: 8
            }}
          >
            <FontText
              size={11}
              fontFamily={fontFamily}
              style={{
                fontWeight: 'bold',
                color: '#FFFFFF',
                backgroundColor: accentBg
              }}
            >
              {greeting}
            </FontText>
          </View>
          <FontText
            size={13}
            numberOfLines={1}
            fontFamily={fontFamily}
            style={{ fontWeight: 'bold', color: '#000000' }}
          >
            {dateLabel}
          </FontText>
        </View>

        {/* Fast 1-Tap Chips: Kalam Font | Wallpaper | Default Home */}
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <NativeButton
            accessibilityRole="button"
            accessibilityLabel="One-tap Kalam Font toggle"
            type={0}
            active={false}
            onClicked={onToggleKalam}
            style={{
              borderWidth: 2,
              borderColor: '#000000',
              backgroundColor: uiFont === 'kalam' ? JEWEL_TONES.royalBlue : '#FFFFFF',
              paddingHorizontal: 8,
              paddingVertical: 4,
              marginRight: 6
            }}
          >
            <FontText
              size={12}
              fontFamily="Kalam"
              style={{
                fontWeight: 'bold',
                color: uiFont === 'kalam' ? '#FFFFFF' : '#000000',
                backgroundColor: uiFont === 'kalam' ? JEWEL_TONES.royalBlue : '#FFFFFF'
              }}
            >
              {uiFont === 'kalam' ? 'Aa Kalam ✓' : 'Aa Kalam'}
            </FontText>
          </NativeButton>

          <NativeButton
            accessibilityRole="button"
            accessibilityLabel="Cycle Home Wallpaper"
            type={0}
            active={false}
            onClicked={onCycleWallpaper}
            style={{
              borderWidth: 2,
              borderColor: '#000000',
              backgroundColor: hasWallpaper ? JEWEL_TONES.emerald : '#FFFFFF',
              paddingHorizontal: 8,
              paddingVertical: 4,
              marginRight: 6
            }}
          >
            <FontText
              size={12}
              fontFamily={fontFamily}
              style={{
                fontWeight: 'bold',
                color: hasWallpaper ? '#FFFFFF' : '#000000',
                backgroundColor: hasWallpaper ? JEWEL_TONES.emerald : '#FFFFFF'
              }}
            >
              Wallpaper
            </FontText>
          </NativeButton>

          <NativeButton
            accessibilityRole="button"
            accessibilityLabel={
              replaceHome ? 'Using ColorShelf as Home' : 'Make ColorShelf Default Home'
            }
            type={0}
            active={false}
            onClicked={onToggleReplaceHome}
            style={{
              borderWidth: 2,
              borderColor: '#000000',
              backgroundColor: replaceHome ? '#000000' : '#FFFFFF',
              paddingHorizontal: 8,
              paddingVertical: 4
            }}
          >
            <FontText
              size={12}
              fontFamily={fontFamily}
              style={{
                fontWeight: 'bold',
                color: replaceHome ? '#FFFFFF' : '#000000',
                backgroundColor: replaceHome ? '#000000' : '#FFFFFF'
              }}
            >
              {replaceHome ? '★ Home' : '☆ Set Home'}
            </FontText>
          </NativeButton>
        </View>
      </View>

      {/* Live Library Telemetry Strip */}
      <View style={{ flexDirection: 'row', marginHorizontal: -4 }}>
        <View style={{ width: '33.333%', paddingHorizontal: 4 }}>
          <NativeButton
            accessibilityRole="button"
            accessibilityLabel={`${stats.reading} reading now`}
            type={0}
            active={false}
            onClicked={() => onSelectFilter('reading')}
            style={{
              width: '100%',
              borderWidth: 2,
              borderColor: '#000000',
              backgroundColor: '#FFFFFF',
              paddingVertical: 6,
              paddingHorizontal: 10,
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View
                style={{
                  width: 8,
                  height: 22,
                  backgroundColor: readingBg,
                  marginRight: 8
                }}
              />
              <FontText
                size={13}
                fontFamily={fontFamily}
                style={{ fontWeight: 'bold', color: '#000000' }}
              >
                In Progress
              </FontText>
            </View>
            <FontText
              variant="title"
              size={18}
              fontFamily={fontFamily}
              style={{ color: '#000000' }}
            >
              {stats.reading}
            </FontText>
          </NativeButton>
        </View>

        <View style={{ width: '33.333%', paddingHorizontal: 4 }}>
          <NativeButton
            accessibilityRole="button"
            accessibilityLabel={`${stats.finished} finished books`}
            type={0}
            active={false}
            onClicked={() => onSelectFilter('all')}
            style={{
              width: '100%',
              borderWidth: 2,
              borderColor: '#000000',
              backgroundColor: '#FFFFFF',
              paddingVertical: 6,
              paddingHorizontal: 10,
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View
                style={{
                  width: 8,
                  height: 22,
                  backgroundColor: finishedBg,
                  marginRight: 8
                }}
              />
              <FontText
                size={13}
                fontFamily={fontFamily}
                style={{ fontWeight: 'bold', color: '#000000' }}
              >
                Finished
              </FontText>
            </View>
            <FontText
              variant="title"
              size={18}
              fontFamily={fontFamily}
              style={{ color: '#000000' }}
            >
              {stats.finished}
            </FontText>
          </NativeButton>
        </View>

        <View style={{ width: '33.333%', paddingHorizontal: 4 }}>
          <NativeButton
            accessibilityRole="button"
            accessibilityLabel={`${stats.folders} folders`}
            type={0}
            active={false}
            onClicked={() => onSelectFilter('__folders__')}
            style={{
              width: '100%',
              borderWidth: 2,
              borderColor: '#000000',
              backgroundColor: '#FFFFFF',
              paddingVertical: 6,
              paddingHorizontal: 10,
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View
                style={{
                  width: 8,
                  height: 22,
                  backgroundColor: foldersBg,
                  marginRight: 8
                }}
              />
              <FontText
                size={13}
                fontFamily={fontFamily}
                style={{ fontWeight: 'bold', color: '#000000' }}
              >
                Collections
              </FontText>
            </View>
            <FontText
              variant="title"
              size={18}
              fontFamily={fontFamily}
              style={{ color: '#000000' }}
            >
              {stats.folders}
            </FontText>
          </NativeButton>
        </View>
      </View>
    </View>
  );
}

function ContinueReadingSpotlight({
  book,
  upNextBooks,
  vividEnabled,
  boldStatusBadges,
  fontFamily,
  hasWallpaper,
  highlightObj,
  onOpenBook,
  onOpenBookActions,
  onOpenVividSheet,
  onOpenFolder
}) {
  const accentColor = vividEnabled ? book.accent : '#000000';
  const swatchFill = vividEnabled ? highlightObj.fill : '#FFFFFF';

  return (
    <View
      style={{
        width: '100%',
        padding: hasWallpaper ? 12 : 0,
        paddingBottom: 14,
        backgroundColor: '#FFFFFF',
        borderWidth: hasWallpaper ? 2 : 0,
        borderBottomWidth: 2,
        borderColor: '#000000',
        marginBottom: 14
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'stretch' }}>
        <NativeButton
          accessibilityRole="button"
          accessibilityLabel={`Resume ${book.title}`}
          type={0}
          active={false}
          onClicked={() => onOpenBook(book)}
          style={{
            width: 132,
            height: 190,
            marginRight: 18,
            backgroundColor: '#FFFFFF'
          }}
        >
          <View style={{ width: 132, height: 190 }}>
            <View
              style={{
                position: 'absolute',
                top: 6,
                left: 6,
                width: 124,
                height: 182,
                backgroundColor: accentColor,
                borderWidth: 2,
                borderColor: '#000000'
              }}
            />
            <View style={{ position: 'absolute', top: 0, left: 0 }}>
              <EditorialCoverFrame
                book={book}
                width={124}
                height={182}
                vividEnabled={vividEnabled}
                boldStatusBadges={boldStatusBadges}
                fontFamily={fontFamily}
                showBadge={false}
              />
            </View>
          </View>
        </NativeButton>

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
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <FontText
                  size={12}
                  fontFamily={fontFamily}
                  style={{
                    fontWeight: 'bold',
                    color: accentColor,
                    marginRight: 8
                  }}
                >
                  CONTINUE READING
                </FontText>
                <FormatChip format={book.format} fontFamily={fontFamily} />
              </View>
              <StatusPill
                status={book.status}
                bold={boldStatusBadges}
                vividEnabled={vividEnabled}
                fontFamily={fontFamily}
              />
            </View>

            <FontText
              variant="title"
              size={24}
              numberOfLines={2}
              fontFamily={fontFamily}
              style={{ color: '#000000', marginBottom: 2 }}
            >
              {book.title}
            </FontText>
            <FontText
              size={15}
              numberOfLines={1}
              fontFamily={fontFamily}
              style={{ color: '#222222', marginBottom: 8 }}
            >
              {book.author}
            </FontText>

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
              <FontText
                size={13}
                fontFamily={fontFamily}
                style={{ fontWeight: 'bold', color: '#000000' }}
              >
                {book.progress}%
              </FontText>
              <FontText
                size={13}
                fontFamily={fontFamily}
                style={{ color: '#333333', marginLeft: 8 }}
              >
                {book.chapter}
              </FontText>
            </View>

            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                alignItems: 'center',
                marginBottom: 8
              }}
            >
              <NativeButton
                accessibilityRole="button"
                accessibilityLabel={`Open folder ${book.relFolder || book.folder}`}
                type={0}
                active={false}
                onClicked={() => onOpenFolder(book.relFolder || book.folder)}
                style={{
                  borderWidth: 2,
                  borderColor: '#000000',
                  backgroundColor: '#FFFFFF',
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                  marginRight: 8,
                  marginBottom: 4,
                  flexDirection: 'row',
                  alignItems: 'center'
                }}
              >
                <Image
                  source={SHELF_ICONS.folder}
                  invertInDarkMode={false}
                  style={{ width: 14, height: 14, marginRight: 5 }}
                />
                <FontText
                  size={12}
                  fontFamily={fontFamily}
                  style={{ fontWeight: 'bold', color: '#000000' }}
                >
                  {book.relFolder || book.folder || 'Unsorted'}
                </FontText>
              </NativeButton>

              <NativeButton
                accessibilityRole="button"
                accessibilityLabel={`Highlight preset ${highlightObj.name}`}
                type={0}
                active={false}
                onClicked={onOpenVividSheet}
                style={{
                  borderWidth: 2,
                  borderColor: '#000000',
                  backgroundColor: swatchFill,
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                  marginBottom: 4
                }}
              >
                <FontText
                  size={12}
                  fontFamily={fontFamily}
                  style={{
                    fontWeight: 'bold',
                    color: '#000000',
                    backgroundColor: swatchFill
                  }}
                >
                  Highlight: {highlightObj.name}
                </FontText>
              </NativeButton>
            </View>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 168, marginRight: 10 }}>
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
              <FontText
                size={15}
                fontFamily={fontFamily}
                style={{ fontWeight: 'bold', color: '#000000' }}
              >
                Book actions
              </FontText>
            </NativeButton>
          </View>
        </View>
      </View>

      {upNextBooks && upNextBooks.length > 0 ? (
        <View style={{ marginTop: 12 }}>
          <FontText
            size={11}
            fontFamily={fontFamily}
            style={{
              fontWeight: 'bold',
              color: '#000000',
              marginBottom: 6
            }}
          >
            ON YOUR DESK · QUICK SWITCH
          </FontText>
          <View style={{ flexDirection: 'row', marginHorizontal: -5 }}>
            {upNextBooks.slice(0, 2).map((item) => (
              <View key={item.id} style={{ width: '50%', paddingHorizontal: 5 }}>
                <NativeButton
                  accessibilityRole="button"
                  accessibilityLabel={`Switch to ${item.title}`}
                  type={0}
                  active={false}
                  onClicked={() => onOpenBook(item)}
                  style={{
                    width: '100%',
                    borderWidth: 2,
                    borderColor: '#000000',
                    backgroundColor: '#FFFFFF',
                    padding: 8,
                    flexDirection: 'row',
                    alignItems: 'center'
                  }}
                >
                  <View style={{ width: 40, height: 58, marginRight: 10 }}>
                    <EditorialCoverFrame
                      book={item}
                      width={40}
                      height={58}
                      vividEnabled={vividEnabled}
                      boldStatusBadges={false}
                      fontFamily={fontFamily}
                      showBadge={false}
                      compact
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <FontText
                      variant="title"
                      size={14}
                      numberOfLines={1}
                      fontFamily={fontFamily}
                      style={{ color: '#000000' }}
                    >
                      {item.title}
                    </FontText>
                    <FontText
                      size={12}
                      numberOfLines={1}
                      fontFamily={fontFamily}
                      style={{ color: '#222222', marginBottom: 4 }}
                    >
                      {item.author}
                    </FontText>
                    <SlimKaleidoProgress
                      value={item.progress}
                      accent={item.accent}
                      vividEnabled={vividEnabled}
                      height={5}
                    />
                  </View>
                </NativeButton>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

function PinnedFoldersRibbon({
  folders,
  vividEnabled,
  fontFamily,
  onOpenFolder,
  onViewAllFolders
}) {
  if (!folders || !folders.length) return null;
  return (
    <View style={{ width: '100%', marginBottom: 14 }}>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 6
        }}
      >
        <FontText
          size={12}
          fontFamily={fontFamily}
          style={{
            fontWeight: 'bold',
            color: '#000000',
            backgroundColor: '#FFFFFF',
            paddingHorizontal: 4
          }}
        >
          YOUR COLLECTIONS & FOLDERS
        </FontText>
        <NativeButton
          accessibilityRole="button"
          accessibilityLabel="Browse all folders"
          type={0}
          active={false}
          onClicked={onViewAllFolders}
          style={{
            paddingHorizontal: 6,
            paddingVertical: 2,
            backgroundColor: '#FFFFFF',
            borderWidth: 1,
            borderColor: '#000000'
          }}
        >
          <FontText
            size={12}
            fontFamily={fontFamily}
            style={{ fontWeight: 'bold', color: '#000000' }}
          >
            Browse all ›
          </FontText>
        </NativeButton>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>
        {folders.slice(0, 4).map((folder) => {
          const tabColor = vividEnabled ? folder.accent : '#000000';
          return (
            <View
              key={folder.path}
              style={{ width: '25%', paddingHorizontal: 4, marginBottom: 4 }}
            >
              <NativeButton
                accessibilityRole="button"
                accessibilityLabel={`Open folder ${folder.name}, ${folder.count} books`}
                type={0}
                active={false}
                onClicked={() => onOpenFolder(folder.path)}
                style={{
                  width: '100%',
                  borderWidth: 2,
                  borderColor: '#000000',
                  backgroundColor: '#FFFFFF',
                  alignItems: 'stretch'
                }}
              >
                <View
                  style={{
                    width: '100%',
                    height: 5,
                    backgroundColor: tabColor
                  }}
                />
                <View style={{ paddingHorizontal: 8, paddingVertical: 6 }}>
                  <FontText
                    variant="title"
                    size={13}
                    numberOfLines={1}
                    fontFamily={fontFamily}
                    style={{ color: '#000000' }}
                  >
                    {folder.name}
                  </FontText>
                  <FontText
                    size={11}
                    numberOfLines={1}
                    fontFamily={fontFamily}
                    style={{ color: '#333333' }}
                  >
                    {folder.count} {folder.count === 1 ? 'book' : 'books'}
                  </FontText>
                </View>
              </NativeButton>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function VisualCollectionCard({
  folder,
  vividEnabled,
  boldStatusBadges,
  fontFamily,
  onSelect
}) {
  const accentBg = vividEnabled ? folder.accent : '#000000';
  const previews = folder.books.slice(0, 3);

  return (
    <View style={{ width: '50%', paddingHorizontal: 6, marginBottom: 14 }}>
      <NativeButton
        accessibilityRole="button"
        accessibilityLabel={`Collection ${folder.name}, ${folder.count} books`}
        type={0}
        active={false}
        onClicked={onSelect}
        style={{
          width: '100%',
          borderWidth: 2,
          borderColor: '#000000',
          backgroundColor: '#FFFFFF',
          alignItems: 'stretch',
          justifyContent: 'space-between'
        }}
      >
        <View
          style={{
            width: '100%',
            backgroundColor: accentBg,
            borderBottomWidth: 2,
            borderColor: '#000000',
            paddingHorizontal: 10,
            paddingVertical: 5,
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}
        >
          <FontText
            size={11}
            numberOfLines={1}
            fontFamily={fontFamily}
            style={{
              fontWeight: 'bold',
              color: '#FFFFFF',
              backgroundColor: accentBg
            }}
          >
            {folder.subfolders > 0
              ? `${folder.subfolders} SUBFOLDER${folder.subfolders > 1 ? 'S' : ''}`
              : 'COLLECTION'}
          </FontText>
          <FontText
            size={11}
            fontFamily={fontFamily}
            style={{
              fontWeight: 'bold',
              color: '#FFFFFF',
              backgroundColor: accentBg
            }}
          >
            {folder.count} {folder.count === 1 ? 'ITEM' : 'ITEMS'}
          </FontText>
        </View>

        <View style={{ padding: 10 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-end',
              height: 92,
              marginBottom: 10
            }}
          >
            {previews.map((b, idx) => (
              <View
                key={b.id}
                style={{
                  width: 60,
                  height: idx === 0 ? 88 : 80,
                  marginRight: 8
                }}
              >
                <EditorialCoverFrame
                  book={b}
                  width={60}
                  height={idx === 0 ? 88 : 80}
                  vividEnabled={vividEnabled}
                  boldStatusBadges={boldStatusBadges}
                  fontFamily={fontFamily}
                  showBadge={false}
                  compact
                />
              </View>
            ))}
            {folder.count > 3 ? (
              <View
                style={{
                  height: 80,
                  flex: 1,
                  borderWidth: 2,
                  borderColor: '#000000',
                  backgroundColor: '#F5F5F5',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <FontText
                  size={13}
                  fontFamily={fontFamily}
                  style={{
                    fontWeight: 'bold',
                    color: '#000000',
                    backgroundColor: '#F5F5F5'
                  }}
                >
                  +{folder.count - 3}
                </FontText>
              </View>
            ) : null}
          </View>

          <FontText
            variant="title"
            size={17}
            numberOfLines={1}
            fontFamily={fontFamily}
            style={{ color: '#000000', marginBottom: 2 }}
          >
            {folder.name}
          </FontText>
          <FontText
            size={12}
            numberOfLines={1}
            fontFamily={fontFamily}
            style={{ color: '#333333', marginBottom: 8 }}
          >
            {folder.readingCount > 0
              ? `${folder.readingCount} reading · ${folder.avgProgress}% avg`
              : `${folder.avgProgress}% complete`}
          </FontText>

          <SlimKaleidoProgress
            value={folder.avgProgress}
            accent={folder.accent}
            vividEnabled={vividEnabled}
            height={6}
          />
        </View>
      </NativeButton>
    </View>
  );
}

function FolderBreadcrumbBar({ folderPath, fontFamily, onNavigatePath }) {
  const segments = folderPath ? folderPath.split('/').filter(Boolean) : [];

  return (
    <View
      style={{
        width: '100%',
        borderWidth: 2,
        borderColor: '#000000',
        backgroundColor: '#FFFFFF',
        paddingHorizontal: 10,
        paddingVertical: 6,
        marginBottom: 12,
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center'
      }}
    >
      <NativeButton
        accessibilityRole="button"
        accessibilityLabel="Root Library Folders"
        type={0}
        active={false}
        onClicked={() => onNavigatePath('')}
        style={{
          backgroundColor: segments.length === 0 ? '#000000' : '#FFFFFF',
          borderWidth: segments.length === 0 ? 2 : 0,
          borderColor: '#000000',
          paddingHorizontal: 8,
          paddingVertical: 2
        }}
      >
        <FontText
          size={13}
          fontFamily={fontFamily}
          style={{
            fontWeight: 'bold',
            color: segments.length === 0 ? '#FFFFFF' : '#000000',
            backgroundColor: segments.length === 0 ? '#000000' : '#FFFFFF'
          }}
        >
          Library Root
        </FontText>
      </NativeButton>

      {segments.map((seg, idx) => {
        const target = segments.slice(0, idx + 1).join('/');
        const isLast = idx === segments.length - 1;
        return (
          <View key={target} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <FontText
              size={14}
              fontFamily={fontFamily}
              style={{ fontWeight: 'bold', color: '#000000', marginHorizontal: 6 }}
            >
              /
            </FontText>
            <NativeButton
              accessibilityRole="button"
              accessibilityLabel={`Folder ${seg}`}
              type={0}
              active={false}
              onClicked={() => onNavigatePath(target)}
              style={{
                backgroundColor: isLast ? '#000000' : '#FFFFFF',
                borderWidth: isLast ? 2 : 0,
                borderColor: '#000000',
                paddingHorizontal: 8,
                paddingVertical: 2
              }}
            >
              <FontText
                size={13}
                fontFamily={fontFamily}
                style={{
                  fontWeight: 'bold',
                  color: isLast ? '#FFFFFF' : '#000000',
                  backgroundColor: isLast ? '#000000' : '#FFFFFF'
                }}
              >
                {seg}
              </FontText>
            </NativeButton>
          </View>
        );
      })}
    </View>
  );
}

function ShelfCoverTile({
  book,
  columns,
  vividEnabled,
  boldStatusBadges,
  fontFamily,
  hasWallpaper,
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
          borderWidth: hasWallpaper ? 2 : 0,
          borderColor: '#000000',
          padding: hasWallpaper ? 6 : 0,
          alignItems: 'stretch',
          justifyContent: 'flex-start'
        }}
      >
        <EditorialCoverFrame
          book={book}
          height={coverHeight}
          vividEnabled={vividEnabled}
          boldStatusBadges={boldStatusBadges}
          fontFamily={fontFamily}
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

        <FontText
          variant="title"
          size={columns >= 4 ? 14 : 16}
          numberOfLines={2}
          fontFamily={fontFamily}
          style={{ color: '#000000', marginTop: 6 }}
        >
          {book.title}
        </FontText>
        <FontText
          size={12}
          numberOfLines={1}
          fontFamily={fontFamily}
          style={{ color: '#222222', marginTop: 2 }}
        >
          {book.progress >= 100
            ? `${book.format || 'BOOK'} · Read`
            : book.progress > 0
              ? `${book.progress}% · ${book.format || 'BOOK'}`
              : book.author}
        </FontText>
      </NativeButton>
    </View>
  );
}

function ShelfListRow({
  book,
  vividEnabled,
  boldStatusBadges,
  fontFamily,
  onOpenBook,
  onOpenBookActions
}) {
  return (
    <View
      style={{
        width: '100%',
        borderBottomWidth: 2,
        borderColor: '#000000',
        backgroundColor: '#FFFFFF',
        paddingVertical: 10,
        paddingHorizontal: 6,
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
            fontFamily={fontFamily}
            showBadge={false}
          />
        </View>

        <View style={{ flex: 1, paddingRight: 10 }}>
          <FontText
            variant="title"
            size={17}
            numberOfLines={1}
            fontFamily={fontFamily}
            style={{ color: '#000000' }}
          >
            {book.title}
          </FontText>
          <FontText
            size={13}
            numberOfLines={1}
            fontFamily={fontFamily}
            style={{ color: '#222222', marginBottom: 6 }}
          >
            {book.author} · {book.relFolder || book.folder || 'Unsorted'} ·{' '}
            {book.format || 'BOOK'}
          </FontText>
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
            fontFamily={fontFamily}
          />
          <FontText
            size={12}
            fontFamily={fontFamily}
            style={{ fontWeight: 'bold', color: '#000000', marginTop: 4 }}
          >
            {book.progress}%
          </FontText>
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
        <FontText
          size={14}
          fontFamily={fontFamily}
          style={{ fontWeight: 'bold', color: '#000000' }}
        >
          •••
        </FontText>
      </NativeButton>
    </View>
  );
}

function AuthorSpotlightCard({
  authorGroup,
  vividEnabled,
  boldStatusBadges,
  fontFamily,
  onSelect
}) {
  const accentBg = vividEnabled ? authorGroup.accent : '#000000';
  const leadBook = authorGroup.books[0];

  return (
    <View style={{ width: '50%', paddingHorizontal: 6, marginBottom: 12 }}>
      <NativeButton
        accessibilityRole="button"
        accessibilityLabel={`${authorGroup.name}, ${authorGroup.count} books`}
        type={0}
        active={false}
        onClicked={onSelect}
        style={{
          width: '100%',
          borderWidth: 2,
          borderColor: '#000000',
          backgroundColor: '#FFFFFF',
          padding: 10,
          flexDirection: 'row',
          alignItems: 'center'
        }}
      >
        {leadBook ? (
          <View style={{ width: 48, height: 68, marginRight: 12 }}>
            <EditorialCoverFrame
              book={leadBook}
              width={48}
              height={68}
              vividEnabled={vividEnabled}
              boldStatusBadges={boldStatusBadges}
              fontFamily={fontFamily}
              showBadge={false}
              compact
            />
          </View>
        ) : null}
        <View style={{ flex: 1 }}>
          <FontText
            variant="title"
            size={16}
            numberOfLines={1}
            fontFamily={fontFamily}
            style={{ color: '#000000', marginBottom: 4 }}
          >
            {authorGroup.name}
          </FontText>
          <View
            style={{
              alignSelf: 'flex-start',
              borderWidth: 2,
              borderColor: '#000000',
              backgroundColor: accentBg,
              paddingHorizontal: 8,
              paddingVertical: 2
            }}
          >
            <FontText
              size={11}
              fontFamily={fontFamily}
              style={{
                fontWeight: 'bold',
                color: '#FFFFFF',
                backgroundColor: accentBg
              }}
            >
              {authorGroup.count} {authorGroup.count === 1 ? 'BOOK' : 'BOOKS'}
            </FontText>
          </View>
        </View>
      </NativeButton>
    </View>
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
    const rel = entry.relFolder || entry.folder || 'Unsorted';
    return {
      id: entry.id || `device-book-${idx}`,
      title: entry.title || 'Untitled Book',
      author: entry.author || 'On Your Kindle',
      folder: entry.folder || 'Unsorted',
      relFolder: rel,
      format: entry.format || 'BOOK',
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

function buildFolderExplorer(catalogue, currentPath) {
  const childMap = {};
  const directBooks = [];

  catalogue.forEach((book) => {
    const rel = (book.relFolder || book.folder || 'Unsorted').replace(/^\/+|\/+$/g, '');
    if (!currentPath) {
      const parts = rel.split('/').filter(Boolean);
      const top = parts[0] || 'Unsorted';
      if (!childMap[top]) {
        childMap[top] = { name: top, path: top, books: [], childSet: {} };
      }
      childMap[top].books.push(book);
      if (parts.length > 1) childMap[top].childSet[parts[1]] = true;
    } else if (rel === currentPath) {
      directBooks.push(book);
    } else if (rel.indexOf(`${currentPath}/`) === 0) {
      const rest = rel.slice(currentPath.length + 1);
      const parts = rest.split('/').filter(Boolean);
      const childName = parts[0];
      if (childName) {
        const childFullPath = `${currentPath}/${childName}`;
        if (!childMap[childName]) {
          childMap[childName] = {
            name: childName,
            path: childFullPath,
            books: [],
            childSet: {}
          };
        }
        childMap[childName].books.push(book);
        if (parts.length > 1) childMap[childName].childSet[parts[1]] = true;
      }
    }
  });

  const folders = Object.keys(childMap)
    .map((key, idx) => {
      const item = childMap[key];
      const totalPct = item.books.reduce((acc, b) => acc + (b.progress || 0), 0);
      const avgProgress = item.books.length
        ? Math.round(totalPct / item.books.length)
        : 0;
      const readingCount = item.books.filter((b) => b.status === 'Reading').length;
      return {
        name: item.name,
        path: item.path,
        books: item.books,
        count: item.books.length,
        subfolders: Object.keys(item.childSet).length,
        avgProgress,
        readingCount,
        accent: ACCENT_CYCLE[idx % ACCENT_CYCLE.length]
      };
    })
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  return { folders, directBooks };
}

export default function ColorShelf() {
  const extension = useExtension();
  const [vividEnabled] = useSetting('vividEnabled', true);
  const [themePreset] = useSetting('themePreset', 'vivid-editorial');
  const [highlightSwatch] = useSetting('highlightSwatch', 'sunburst-amber');
  const [uiFont, setUiFont] = useSetting('uiFont', 'ember');
  const [homeBackground, setHomeBackground] = useSetting('homeBackground', 'none');
  const [hideStorefront] = useSetting('hideStorefront', true);
  const [gridMode, setGridMode] = useSetting('gridMode', 'compact');
  const [boldStatusBadges] = useSetting('boldStatusBadges', true);
  const [replaceHome, setReplaceHome] = useSetting('replaceHome', false);

  const [navSection, setNavSection] = useState('home');
  const [folderPath, setFolderPath] = useState('');
  const [selectedAuthor, setSelectedAuthor] = useState(null);
  const [filter, setFilter] = useState('all');
  const [sortMode, setSortMode] = useState('recent');
  const [viewLayout, setViewLayout] = useState('grid');
  const [page, setPage] = useState(0);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedBook, setSelectedBook] = useState(null);
  const [deviceBooks, setDeviceBooks] = useState(null);
  const [scanning, setScanning] = useState(false);
  const mounted = useRef(false);
  const triggerFlashRefresh = useAction('flash-refresh');

  const fontFamily = resolveUiFontFamily(uiFont);

  const scanDeviceLibrary = useCallback(() => {
    if (typeof extension.exec !== 'function') return;
    setScanning(true);
    extension
      .exec(['/bin/sh', `${extension.root}/scan-library.sh`], {
        timeout: 12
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

  useEvent('colorsoft:open-toolkit-tab', () => {
    setNavSection('toolkit');
  });

  const catalogue = deviceBooks && deviceBooks.length ? deviceBooks : LIBRARY_BOOKS;
  const palette = resolvePalette(vividEnabled, themePreset);
  const highlightObj =
    HIGHLIGHT_SWATCHES.find((item) => item.id === highlightSwatch) ||
    HIGHLIGHT_SWATCHES[0];

  // Resolve Home Background Wallpaper (built-in SVG or custom /mnt/us/wallpapers file)
  const resolvedWallpaperSource = (() => {
    if (!homeBackground || homeBackground === 'none') return null;
    if (homeBackground.indexOf('custom:') === 0) {
      return `file://${homeBackground.slice(7)}`;
    }
    const found = HOME_BACKGROUNDS.find((item) => item.id === homeBackground);
    return found ? found.source : null;
  })();
  const hasWallpaper = !!resolvedWallpaperSource;

  const heroBook = catalogue.find((item) => item.status === 'Reading') || catalogue[0];
  const upNextBooks = catalogue
    .filter((item) => heroBook && item.id !== heroBook.id)
    .slice(0, 2);

  const rootExplorer = buildFolderExplorer(catalogue, '');
  const activeExplorer =
    navSection === 'folders' ? buildFolderExplorer(catalogue, folderPath) : null;

  const libraryStats = {
    total: catalogue.length,
    reading: catalogue.filter((b) => b.status === 'Reading').length,
    finished: catalogue.filter((b) => b.status === 'Finished').length,
    folders: rootExplorer.folders.length
  };

  const authorGroups = (() => {
    if (filter !== 'authors' || selectedAuthor) return null;
    const map = {};
    catalogue.forEach((b) => {
      const name = b.author || 'Unknown Author';
      if (!map[name]) map[name] = [];
      map[name].push(b);
    });
    return Object.keys(map)
      .sort((a, b) => map[b].length - map[a].length || a.localeCompare(b))
      .map((name, idx) => ({
        name,
        books: map[name],
        count: map[name].length,
        accent: ACCENT_CYCLE[idx % ACCENT_CYCLE.length]
      }));
  })();

  const baseBooks = (() => {
    if (navSection === 'folders') {
      return activeExplorer ? activeExplorer.directBooks : [];
    }
    return catalogue.filter((book) => {
      if (navSection === 'comics' && book.category !== 'comics') return false;
      if (selectedAuthor && book.author !== selectedAuthor) return false;
      if (filter === 'reading') return book.status === 'Reading';
      if (filter === 'unread') return book.status === 'Up Next' || book.progress === 0;
      if (filter === 'comics') return book.category === 'comics';
      return true;
    });
  })();

  const sortedBooks = [...baseBooks].sort((a, b) => {
    if (sortMode === 'title') return a.title.localeCompare(b.title);
    if (sortMode === 'progress') return (b.progress || 0) - (a.progress || 0);
    return 0;
  });

  const columns = gridMode === 'gallery' ? 2 : 4;
  const itemsPerPage = viewLayout === 'list' ? 5 : columns === 2 ? 4 : 8;
  const totalPages = Math.max(1, Math.ceil(sortedBooks.length / itemsPerPage));
  const safePage = Math.min(page, totalPages - 1);
  const pagedBooks = sortedBooks.slice(
    safePage * itemsPerPage,
    (safePage + 1) * itemsPerPage
  );

  function changeNavSection(next) {
    setNavSection(next);
    setFolderPath('');
    setSelectedAuthor(null);
    setPage(0);
  }

  function jumpToFolder(targetPath) {
    setNavSection('folders');
    setFolderPath(targetPath || '');
    setPage(0);
  }

  function toggleKalamQuick() {
    const next = uiFont === 'kalam' ? 'ember' : 'kalam';
    setUiFont(next);
    if (typeof extension.exec === 'function') {
      extension
        .exec(['/bin/sh', `${extension.root}/system-customizer.sh`, 'install-fonts'], {
          timeout: 8
        })
        .catch(() => {});
    }
  }

  function cycleWallpaperQuick() {
    const order = ['none', 'bauhaus-grid', 'botanical-cream', 'kyoto-horizon'];
    const idx = order.indexOf(homeBackground);
    const next = order[(idx + 1) % order.length];
    setHomeBackground(next);
  }

  function cycleSortMode() {
    const order = ['recent', 'title', 'progress'];
    const next = order[(order.indexOf(sortMode) + 1) % order.length];
    setSortMode(next);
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

  const showBookGrid =
    navSection !== 'toolkit' &&
    !authorGroups &&
    (navSection !== 'folders' || sortedBooks.length > 0);

  return (
    <KindleProvider
      firmware={extension.firmware}
      applicationId="com.lab126.KPPMainApp"
      presentation="unified"
      fontScale={1}
    >
      <KindleView name="colorsoft-pro-shelf-root" style={{ flex: 1 }}>
        <View style={{ flex: 1, backgroundColor: palette.paper }}>
          {/* Custom Home Wallpaper Backdrop Layer */}
          {resolvedWallpaperSource ? (
            <View
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0
              }}
            >
              <Image
                source={resolvedWallpaperSource}
                resizeMode="cover"
                invertInDarkMode={false}
                accessibilityLabel=""
                style={{ width: '100%', height: '100%' }}
              />
            </View>
          ) : null}

          <ScrollView
            style={
              hasWallpaper ? { flex: 1 } : { flex: 1, backgroundColor: palette.paper }
            }
            contentContainerStyle={
              hasWallpaper
                ? {
                    paddingHorizontal: 20,
                    paddingTop: 6,
                    paddingBottom: 88
                  }
                : {
                    paddingHorizontal: 20,
                    paddingTop: 6,
                    paddingBottom: 88,
                    backgroundColor: palette.paper
                  }
            }
          >
            {/* 1. Top Sub-Bar: Home | Folders | Comics | Toolkit + Quick Sheet + Restart + Flash */}
            <View
              style={{
                width: '100%',
                flexDirection: 'row',
                alignItems: 'center',
                borderBottomWidth: 2,
                borderColor: '#000000',
                backgroundColor: hasWallpaper ? '#FFFFFF' : palette.paper,
                paddingHorizontal: hasWallpaper ? 6 : 0,
                marginBottom: 10
              }}
            >
              <View style={{ flex: 1 }}>
                <TabBar
                  tabs={SHELF_NAV_TABS}
                  value={navSection}
                  onValueChange={changeNavSection}
                  style={{ backgroundColor: hasWallpaper ? '#FFFFFF' : palette.paper }}
                />
              </View>

              <NativeButton
                accessibilityRole="button"
                accessibilityLabel="Open Quick Toolkit Drawer"
                type={0}
                active={false}
                onClicked={() => setSheetOpen(true)}
                style={{
                  width: 42,
                  height: 42,
                  marginLeft: 6,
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
                  style={{ width: 22, height: 22 }}
                />
              </NativeButton>

              <NativeButton
                accessibilityRole="button"
                accessibilityLabel="Custom Restart Screen & Fast Reload"
                type={0}
                active={false}
                onClicked={() =>
                  extension.events.emit('colorsoft:trigger-restart-screen', {
                    mode: 'preview'
                  })
                }
                style={{
                  width: 42,
                  height: 42,
                  marginLeft: 6,
                  borderWidth: 2,
                  borderColor: '#000000',
                  backgroundColor: '#FFFFFF',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <Image
                  source={SHELF_ICONS.restart}
                  invertInDarkMode={false}
                  style={{ width: 22, height: 22 }}
                />
              </NativeButton>

              <NativeButton
                accessibilityRole="button"
                accessibilityLabel="Full Screen Flash Refresh"
                type={0}
                active={false}
                onClicked={() => triggerFlashRefresh()}
                style={{
                  width: 42,
                  height: 42,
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
                  style={{ width: 20, height: 20 }}
                />
              </NativeButton>
            </View>

            {/* 2. POWER TOOLKIT TAB: Wallpapers, Kalam UI Font, Custom Restart Screen */}
            {navSection === 'toolkit' ? <PowerPersonalizationToolkit /> : null}

            {/* 3. HOME SCREEN: Masthead + Continue Reading + Desk Switcher + Pinned Folders */}
            {navSection === 'home' ? (
              <View style={{ width: '100%' }}>
                <EditorialHomeMasthead
                  stats={libraryStats}
                  vividEnabled={vividEnabled}
                  palette={palette}
                  uiFont={uiFont}
                  fontFamily={fontFamily}
                  homeBackground={homeBackground}
                  replaceHome={replaceHome}
                  onToggleReplaceHome={() => setReplaceHome(!replaceHome)}
                  onToggleKalam={toggleKalamQuick}
                  onCycleWallpaper={cycleWallpaperQuick}
                  onSelectFilter={(target) => {
                    if (target === '__folders__') {
                      changeNavSection('folders');
                    } else {
                      setFilter(target);
                      setSelectedAuthor(null);
                      setPage(0);
                    }
                  }}
                />

                {heroBook ? (
                  <ContinueReadingSpotlight
                    book={heroBook}
                    upNextBooks={upNextBooks}
                    vividEnabled={vividEnabled}
                    boldStatusBadges={boldStatusBadges}
                    fontFamily={fontFamily}
                    hasWallpaper={hasWallpaper}
                    highlightObj={highlightObj}
                    onOpenBook={openBook}
                    onOpenBookActions={(b) => setSelectedBook(b)}
                    onOpenVividSheet={() => setSheetOpen(true)}
                    onOpenFolder={jumpToFolder}
                  />
                ) : null}

                <PinnedFoldersRibbon
                  folders={rootExplorer.folders}
                  vividEnabled={vividEnabled}
                  fontFamily={fontFamily}
                  onOpenFolder={jumpToFolder}
                  onViewAllFolders={() => changeNavSection('folders')}
                />
              </View>
            ) : null}

            {/* 4. FOLDERS EXPLORER: Breadcrumb Path + Visual 3-Cover Collection Cards */}
            {navSection === 'folders' ? (
              <View style={{ width: '100%' }}>
                <FolderBreadcrumbBar
                  folderPath={folderPath}
                  fontFamily={fontFamily}
                  onNavigatePath={(nextPath) => {
                    setFolderPath(nextPath);
                    setPage(0);
                  }}
                />

                {activeExplorer && activeExplorer.folders.length > 0 ? (
                  <View style={{ width: '100%', marginBottom: 8 }}>
                    <View
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 8
                      }}
                    >
                      <FontText
                        variant="title"
                        size={19}
                        fontFamily={fontFamily}
                        style={{
                          color: '#000000',
                          backgroundColor: '#FFFFFF',
                          paddingHorizontal: hasWallpaper ? 6 : 0
                        }}
                      >
                        {folderPath ? 'Subfolders' : 'Collections & Folders'} (
                        {activeExplorer.folders.length})
                      </FontText>
                      {folderPath ? (
                        <NativeButton
                          accessibilityRole="button"
                          accessibilityLabel="Up one folder"
                          type={0}
                          active={false}
                          onClicked={() => {
                            const parent = folderPath.includes('/')
                              ? folderPath.slice(0, folderPath.lastIndexOf('/'))
                              : '';
                            setFolderPath(parent);
                            setPage(0);
                          }}
                          style={{
                            borderWidth: 2,
                            borderColor: '#000000',
                            backgroundColor: '#000000',
                            paddingHorizontal: 10,
                            paddingVertical: 4
                          }}
                        >
                          <FontText
                            size={12}
                            fontFamily={fontFamily}
                            style={{
                              fontWeight: 'bold',
                              color: '#FFFFFF',
                              backgroundColor: '#000000'
                            }}
                          >
                            ‹ Up Folder
                          </FontText>
                        </NativeButton>
                      ) : null}
                    </View>

                    <View
                      style={{
                        flexDirection: 'row',
                        flexWrap: 'wrap',
                        marginHorizontal: -6
                      }}
                    >
                      {activeExplorer.folders.map((folder) => (
                        <VisualCollectionCard
                          key={folder.path}
                          folder={folder}
                          vividEnabled={vividEnabled}
                          boldStatusBadges={boldStatusBadges}
                          fontFamily={fontFamily}
                          onSelect={() => jumpToFolder(folder.path)}
                        />
                      ))}
                    </View>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* 5. AUTHORS GALLERY (when By Author filter active) */}
            {authorGroups ? (
              <View style={{ width: '100%', marginBottom: 14 }}>
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 10
                  }}
                >
                  <FontText
                    variant="title"
                    size={20}
                    fontFamily={fontFamily}
                    style={{
                      color: '#000000',
                      backgroundColor: '#FFFFFF',
                      paddingHorizontal: hasWallpaper ? 6 : 0
                    }}
                  >
                    Authors ({authorGroups.length})
                  </FontText>
                  <NativeButton
                    accessibilityRole="button"
                    accessibilityLabel="Show all books"
                    type={0}
                    active={false}
                    onClicked={() => {
                      setFilter('all');
                      setPage(0);
                    }}
                    style={{
                      borderWidth: 2,
                      borderColor: '#000000',
                      backgroundColor: '#000000',
                      paddingHorizontal: 10,
                      paddingVertical: 4
                    }}
                  >
                    <FontText
                      size={12}
                      fontFamily={fontFamily}
                      style={{
                        fontWeight: 'bold',
                        color: '#FFFFFF',
                        backgroundColor: '#000000'
                      }}
                    >
                      ‹ All Books
                    </FontText>
                  </NativeButton>
                </View>

                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    marginHorizontal: -6
                  }}
                >
                  {authorGroups.map((grp) => (
                    <AuthorSpotlightCard
                      key={grp.name}
                      authorGroup={grp}
                      vividEnabled={vividEnabled}
                      boldStatusBadges={boldStatusBadges}
                      fontFamily={fontFamily}
                      onSelect={() => {
                        setSelectedAuthor(grp.name);
                        setPage(0);
                      }}
                    />
                  ))}
                </View>
              </View>
            ) : null}

            {/* 6. BOOK SHELF CONTROLS + PAGINATED COVER / LIST VIEW */}
            {showBookGrid ? (
              <View style={{ width: '100%' }}>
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
                    {selectedAuthor ? (
                      <NativeButton
                        accessibilityRole="button"
                        accessibilityLabel="Back to all authors"
                        type={0}
                        active={false}
                        onClicked={() => {
                          setSelectedAuthor(null);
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
                        <FontText
                          size={13}
                          fontFamily={fontFamily}
                          style={{
                            fontWeight: 'bold',
                            color: '#FFFFFF',
                            backgroundColor: '#000000'
                          }}
                        >
                          ‹ Authors
                        </FontText>
                      </NativeButton>
                    ) : null}

                    <FontText
                      variant="title"
                      size={20}
                      numberOfLines={1}
                      fontFamily={fontFamily}
                      style={{
                        color: '#000000',
                        backgroundColor: '#FFFFFF',
                        paddingHorizontal: hasWallpaper ? 6 : 0
                      }}
                    >
                      {navSection === 'folders'
                        ? `${folderPath || 'Root'} (${sortedBooks.length})`
                        : selectedAuthor
                          ? selectedAuthor
                          : navSection === 'comics'
                            ? 'Comics & Manga'
                            : 'Recently Opened'}
                    </FontText>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <NativeButton
                      accessibilityRole="button"
                      accessibilityLabel="Change sort order"
                      type={0}
                      active={false}
                      onClicked={cycleSortMode}
                      style={{
                        height: 36,
                        paddingHorizontal: 10,
                        borderWidth: 2,
                        borderColor: '#000000',
                        backgroundColor: '#FFFFFF',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginRight: 6
                      }}
                    >
                      <FontText
                        size={12}
                        fontFamily={fontFamily}
                        style={{ fontWeight: 'bold', color: '#000000' }}
                      >
                        Sort:{' '}
                        {sortMode === 'recent'
                          ? 'Recent'
                          : sortMode === 'title'
                            ? 'A–Z'
                            : 'Progress'}
                      </FontText>
                    </NativeButton>

                    {viewLayout === 'grid' ? (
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
                          marginRight: 6
                        }}
                      >
                        <FontText
                          size={12}
                          fontFamily={fontFamily}
                          style={{ fontWeight: 'bold', color: '#000000' }}
                        >
                          {columns === 2 ? 'Large 2×' : 'Shelf 4×'}
                        </FontText>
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

                {navSection !== 'folders' ? (
                  <View
                    style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 14 }}
                  >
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
                          onClicked={() => {
                            setFilter(pill.value);
                            setSelectedAuthor(null);
                            setPage(0);
                          }}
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
                          <FontText
                            size={13}
                            fontFamily={fontFamily}
                            style={{
                              fontWeight: 'bold',
                              color: pillFg,
                              backgroundColor: pillBg
                            }}
                          >
                            {pill.label}
                          </FontText>
                        </NativeButton>
                      );
                    })}
                  </View>
                ) : null}

                {viewLayout === 'list' ? (
                  <View
                    style={{ width: '100%', borderTopWidth: 2, borderColor: '#000000' }}
                  >
                    {pagedBooks.map((book) => (
                      <ShelfListRow
                        key={book.id}
                        book={book}
                        vividEnabled={vividEnabled}
                        boldStatusBadges={boldStatusBadges}
                        fontFamily={fontFamily}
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
                      minHeight: 200
                    }}
                  >
                    {pagedBooks.map((book) => (
                      <ShelfCoverTile
                        key={book.id}
                        book={book}
                        columns={columns}
                        vividEnabled={vividEnabled}
                        boldStatusBadges={boldStatusBadges}
                        fontFamily={fontFamily}
                        hasWallpaper={hasWallpaper}
                        onOpenBook={openBook}
                        onOpenBookActions={(b) => setSelectedBook(b)}
                      />
                    ))}
                  </View>
                )}
              </View>
            ) : null}

            {/* 7. Crisp Bottom E-Ink Status & Page Bar */}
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
                backgroundColor: '#FFFFFF',
                paddingHorizontal: hasWallpaper ? 8 : 0,
                paddingVertical: hasWallpaper ? 4 : 0,
                borderWidth: hasWallpaper ? 2 : 0,
                borderColor: '#000000',
                marginBottom: 12
              }}
            >
              <FontText size={14} fontFamily={fontFamily} style={{ color: '#000000' }}>
                {deviceBooks
                  ? `Up to date: ${catalogue.length} books · ${rootExplorer.folders.length} folders`
                  : `Preview edition: ${catalogue.length} sample books · ${rootExplorer.folders.length} folders`}{' '}
                · {uiFont === 'kalam' ? 'Kalam UI' : palette.label}
              </FontText>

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
                <FontText
                  size={14}
                  fontFamily={fontFamily}
                  style={{ fontWeight: 'bold', color: '#000000' }}
                >
                  {scanning ? 'Scanning…' : '↻ Refresh'}
                </FontText>
              </NativeButton>
            </View>

            {showBookGrid ? (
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
                  <FontText
                    size={15}
                    fontFamily={fontFamily}
                    style={{
                      fontWeight: 'bold',
                      color: safePage <= 0 ? '#999999' : '#000000'
                    }}
                  >
                    ‹ Previous
                  </FontText>
                </NativeButton>

                <View
                  style={{
                    alignItems: 'center',
                    backgroundColor: '#FFFFFF',
                    paddingHorizontal: hasWallpaper ? 8 : 0,
                    paddingVertical: hasWallpaper ? 2 : 0
                  }}
                >
                  <FontText
                    size={14}
                    fontFamily={fontFamily}
                    style={{ fontWeight: 'bold', color: '#000000' }}
                  >
                    Page {safePage + 1} of {totalPages}
                  </FontText>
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
                  <FontText
                    size={15}
                    fontFamily={fontFamily}
                    style={{
                      fontWeight: 'bold',
                      color: safePage >= totalPages - 1 ? '#999999' : '#000000'
                    }}
                  >
                    Next ›
                  </FontText>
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
                <FontText
                  size={13}
                  fontFamily={fontFamily}
                  style={{ color: '#222222' }}
                >
                  Storefront recommendations enabled (toggle off in Settings →
                  Extensions → Colorsoft Pro).
                </FontText>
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
                  <FontText
                    size={15}
                    fontFamily={fontFamily}
                    style={{ color: '#000000', marginBottom: 4 }}
                  >
                    Author: {selectedBook.author}
                  </FontText>
                  <FontText
                    size={14}
                    fontFamily={fontFamily}
                    style={{ color: '#333333', marginBottom: 12 }}
                  >
                    Progress: {selectedBook.progress}% · Format:{' '}
                    {selectedBook.format || 'BOOK'} · Folder:{' '}
                    {selectedBook.relFolder || selectedBook.folder || 'Unsorted'}
                  </FontText>

                  <View style={{ marginBottom: 8 }}>
                    <Button
                      variant="secondary"
                      onPress={() => {
                        const folderTarget =
                          selectedBook.relFolder || selectedBook.folder || '';
                        setSelectedBook(null);
                        jumpToFolder(folderTarget);
                      }}
                    >
                      Browse Folder ({selectedBook.folder || 'Unsorted'})
                    </Button>
                  </View>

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

            <VividControlSheet
              visible={sheetOpen}
              onClose={() => setSheetOpen(false)}
            />
            <CustomRestartSplashOverlay />
            <FlashRefreshOverlay />
          </ScrollView>
        </View>
      </KindleView>
    </KindleProvider>
  );
}
