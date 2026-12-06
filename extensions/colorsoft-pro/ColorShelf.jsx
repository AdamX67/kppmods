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

function FormatChip({ format }) {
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
      <Text
        size={10}
        numberOfLines={1}
        style={{ fontWeight: 'bold', color: '#000000', backgroundColor: '#FFFFFF' }}
      >
        {label}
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
              />
            ) : (
              <FormatChip format={book.format} />
            )}
            <View>
              <Text
                variant="title"
                size={compact ? 11 : 15}
                numberOfLines={compact ? 2 : 3}
                style={{ color: '#000000', marginBottom: 2 }}
              >
                {book.title}
              </Text>
              {!compact ? (
                <Text size={12} numberOfLines={1} style={{ color: '#222222' }}>
                  {book.author}
                </Text>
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
  replaceHome,
  onToggleReplaceHome,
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
      {/* Top Issue Ribbon */}
      <View
        style={{
          width: '100%',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 8
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
          <View
            style={{
              backgroundColor: accentBg,
              borderWidth: 2,
              borderColor: '#000000',
              paddingHorizontal: 8,
              paddingVertical: 2,
              marginRight: 10
            }}
          >
            <Text
              size={11}
              style={{
                fontWeight: 'bold',
                color: '#FFFFFF',
                backgroundColor: accentBg
              }}
            >
              {greeting}
            </Text>
          </View>
          <Text size={13} style={{ fontWeight: 'bold', color: '#000000' }}>
            {dateLabel} · Storefront-Free Home
          </Text>
        </View>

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
            paddingHorizontal: 10,
            paddingVertical: 4
          }}
        >
          <Text
            size={12}
            style={{
              fontWeight: 'bold',
              color: replaceHome ? '#FFFFFF' : '#000000',
              backgroundColor: replaceHome ? '#000000' : '#FFFFFF'
            }}
          >
            {replaceHome ? '★ Active Home (Reset)' : '☆ Set as Kindle Home'}
          </Text>
        </NativeButton>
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
              <Text size={13} style={{ fontWeight: 'bold', color: '#000000' }}>
                In Progress
              </Text>
            </View>
            <Text variant="title" size={18} style={{ color: '#000000' }}>
              {stats.reading}
            </Text>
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
              <Text size={13} style={{ fontWeight: 'bold', color: '#000000' }}>
                Finished
              </Text>
            </View>
            <Text variant="title" size={18} style={{ color: '#000000' }}>
              {stats.finished}
            </Text>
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
              <Text size={13} style={{ fontWeight: 'bold', color: '#000000' }}>
                Collections
              </Text>
            </View>
            <Text variant="title" size={18} style={{ color: '#000000' }}>
              {stats.folders}
            </Text>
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
        paddingBottom: 14,
        borderBottomWidth: 2,
        borderColor: '#000000',
        marginBottom: 14
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'stretch' }}>
        {/* Left: Crisp Hero Cover with Architectural Offset Shadow */}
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
                showBadge={false}
              />
            </View>
          </View>
        </NativeButton>

        {/* Right: Clean Editorial Metadata, Folder Pill, Progress & Actions */}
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
                <Text
                  size={12}
                  style={{
                    fontWeight: 'bold',
                    color: accentColor,
                    marginRight: 8
                  }}
                >
                  CONTINUE READING
                </Text>
                <FormatChip format={book.format} />
              </View>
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
              style={{ color: '#222222', marginBottom: 8 }}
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

            {/* Folder Shortcut + Kaleido 3 Highlight Swatch Pill */}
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
                <Text size={12} style={{ fontWeight: 'bold', color: '#000000' }}>
                  {book.relFolder || book.folder || 'Unsorted'}
                </Text>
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
                <Text
                  size={12}
                  style={{
                    fontWeight: 'bold',
                    color: '#000000',
                    backgroundColor: swatchFill
                  }}
                >
                  Highlight: {highlightObj.name}
                </Text>
              </NativeButton>
            </View>
          </View>

          {/* Action Row: Solid Resume + Clean Book Actions */}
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
              <Text size={15} style={{ fontWeight: 'bold', color: '#000000' }}>
                Book actions
              </Text>
            </NativeButton>
          </View>
        </View>
      </View>

      {/* Up Next On Your Desk Strip (2 instant-resume runners-up, zero clutter) */}
      {upNextBooks && upNextBooks.length > 0 ? (
        <View style={{ marginTop: 12 }}>
          <Text
            size={11}
            style={{
              fontWeight: 'bold',
              color: '#000000',
              marginBottom: 6
            }}
          >
            ON YOUR DESK · QUICK SWITCH
          </Text>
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
                      showBadge={false}
                      compact
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      variant="title"
                      size={14}
                      numberOfLines={1}
                      style={{ color: '#000000' }}
                    >
                      {item.title}
                    </Text>
                    <Text
                      size={12}
                      numberOfLines={1}
                      style={{ color: '#222222', marginBottom: 4 }}
                    >
                      {item.author}
                    </Text>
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
        <Text size={12} style={{ fontWeight: 'bold', color: '#000000' }}>
          YOUR COLLECTIONS & FOLDERS
        </Text>
        <NativeButton
          accessibilityRole="button"
          accessibilityLabel="Browse all folders"
          type={0}
          active={false}
          onClicked={onViewAllFolders}
          style={{
            paddingHorizontal: 6,
            paddingVertical: 2,
            backgroundColor: '#FFFFFF'
          }}
        >
          <Text size={12} style={{ fontWeight: 'bold', color: '#000000' }}>
            Browse all ›
          </Text>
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
                  <Text
                    variant="title"
                    size={13}
                    numberOfLines={1}
                    style={{ color: '#000000' }}
                  >
                    {folder.name}
                  </Text>
                  <Text size={11} numberOfLines={1} style={{ color: '#333333' }}>
                    {folder.count} {folder.count === 1 ? 'book' : 'books'}
                  </Text>
                </View>
              </NativeButton>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function VisualCollectionCard({ folder, vividEnabled, boldStatusBadges, onSelect }) {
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
        {/* Top Jewel-Tone Folder Tab Strip */}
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
          <Text
            size={11}
            numberOfLines={1}
            style={{
              fontWeight: 'bold',
              color: '#FFFFFF',
              backgroundColor: accentBg
            }}
          >
            {folder.subfolders > 0
              ? `${folder.subfolders} SUBFOLDER${folder.subfolders > 1 ? 'S' : ''}`
              : 'COLLECTION'}
          </Text>
          <Text
            size={11}
            style={{
              fontWeight: 'bold',
              color: '#FFFFFF',
              backgroundColor: accentBg
            }}
          >
            {folder.count} {folder.count === 1 ? 'ITEM' : 'ITEMS'}
          </Text>
        </View>

        <View style={{ padding: 10 }}>
          {/* 3-Cover Fan Preview Inside Folder! (What Amazon Collections wishes it looked like) */}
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
                <Text
                  size={13}
                  style={{
                    fontWeight: 'bold',
                    color: '#000000',
                    backgroundColor: '#F5F5F5'
                  }}
                >
                  +{folder.count - 3}
                </Text>
              </View>
            ) : null}
          </View>

          {/* Folder Name & Subtitle */}
          <Text
            variant="title"
            size={17}
            numberOfLines={1}
            style={{ color: '#000000', marginBottom: 2 }}
          >
            {folder.name}
          </Text>
          <Text
            size={12}
            numberOfLines={1}
            style={{ color: '#333333', marginBottom: 8 }}
          >
            {folder.readingCount > 0
              ? `${folder.readingCount} reading · ${folder.avgProgress}% avg`
              : `${folder.avgProgress}% complete`}
          </Text>

          {/* Collection Aggregate Progress Bar */}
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

function FolderBreadcrumbBar({ folderPath, onNavigatePath }) {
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
        <Text
          size={13}
          style={{
            fontWeight: 'bold',
            color: segments.length === 0 ? '#FFFFFF' : '#000000',
            backgroundColor: segments.length === 0 ? '#000000' : '#FFFFFF'
          }}
        >
          Library Root
        </Text>
      </NativeButton>

      {segments.map((seg, idx) => {
        const target = segments.slice(0, idx + 1).join('/');
        const isLast = idx === segments.length - 1;
        return (
          <View key={target} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text
              size={14}
              style={{ fontWeight: 'bold', color: '#000000', marginHorizontal: 6 }}
            >
              /
            </Text>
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
              <Text
                size={13}
                style={{
                  fontWeight: 'bold',
                  color: isLast ? '#FFFFFF' : '#000000',
                  backgroundColor: isLast ? '#000000' : '#FFFFFF'
                }}
              >
                {seg}
              </Text>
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
        <Text size={12} numberOfLines={1} style={{ color: '#222222', marginTop: 2 }}>
          {book.progress >= 100
            ? `${book.format || 'BOOK'} · Read`
            : book.progress > 0
              ? `${book.progress}% · ${book.format || 'BOOK'}`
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
            size={13}
            numberOfLines={1}
            style={{ color: '#222222', marginBottom: 6 }}
          >
            {book.author} · {book.relFolder || book.folder || 'Unsorted'} ·{' '}
            {book.format || 'BOOK'}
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

function AuthorSpotlightCard({
  authorGroup,
  vividEnabled,
  boldStatusBadges,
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
              showBadge={false}
              compact
            />
          </View>
        ) : null}
        <View style={{ flex: 1 }}>
          <Text
            variant="title"
            size={16}
            numberOfLines={1}
            style={{ color: '#000000', marginBottom: 4 }}
          >
            {authorGroup.name}
          </Text>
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
            <Text
              size={11}
              style={{
                fontWeight: 'bold',
                color: '#FFFFFF',
                backgroundColor: accentBg
              }}
            >
              {authorGroup.count} {authorGroup.count === 1 ? 'BOOK' : 'BOOKS'}
            </Text>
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
  const [hideStorefront] = useSetting('hideStorefront', true);
  const [gridMode, setGridMode] = useSetting('gridMode', 'compact');
  const [boldStatusBadges] = useSetting('boldStatusBadges', true);
  const [replaceHome, setReplaceHome] = useSetting('replaceHome', false);

  const [navSection, setNavSection] = useState('home');
  const [folderPath, setFolderPath] = useState('');
  const [selectedAuthor, setSelectedAuthor] = useState(null);
  const [filter, setFilter] = useState('all');
  const [sortMode, setSortMode] = useState('recent'); // 'recent' | 'title' | 'progress'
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

  const catalogue = deviceBooks && deviceBooks.length ? deviceBooks : LIBRARY_BOOKS;
  const palette = resolvePalette(vividEnabled, themePreset);
  const highlightObj =
    HIGHLIGHT_SWATCHES.find((item) => item.id === highlightSwatch) ||
    HIGHLIGHT_SWATCHES[0];

  const heroBook = catalogue.find((item) => item.status === 'Reading') || catalogue[0];
  const upNextBooks = catalogue
    .filter((item) => heroBook && item.id !== heroBook.id)
    .slice(0, 2);

  // Root folder collections for Home ribbon & Folders explorer
  const rootExplorer = buildFolderExplorer(catalogue, '');
  const activeExplorer =
    navSection === 'folders' ? buildFolderExplorer(catalogue, folderPath) : null;

  // Library telemetry for Home masthead
  const libraryStats = {
    total: catalogue.length,
    reading: catalogue.filter((b) => b.status === 'Reading').length,
    finished: catalogue.filter((b) => b.status === 'Finished').length,
    folders: rootExplorer.folders.length
  };

  // Author directory cards
  const authorGroups = (() => {
    if (navSection !== 'authors' || selectedAuthor) return null;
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

  // Books displayed in current shelf section
  const baseBooks = (() => {
    if (navSection === 'folders') {
      return activeExplorer ? activeExplorer.directBooks : [];
    }
    return catalogue.filter((book) => {
      if (navSection === 'comics' && book.category !== 'comics') return false;
      if (navSection === 'authors' && selectedAuthor && book.author !== selectedAuthor)
        return false;
      if (filter === 'reading') return book.status === 'Reading';
      if (filter === 'unread') return book.status === 'Up Next' || book.progress === 0;
      if (filter === 'comics') return book.category === 'comics';
      return true;
    });
  })();

  const sortedBooks = [...baseBooks].sort((a, b) => {
    if (sortMode === 'title') return a.title.localeCompare(b.title);
    if (sortMode === 'progress') return (b.progress || 0) - (a.progress || 0);
    return 0; // 'recent' keeps cc.db lastAccess DESC order
  });

  // Pagination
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
    (navSection !== 'authors' || !!selectedAuthor) &&
    (navSection !== 'folders' || sortedBooks.length > 0);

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
          {/* 1. Top Sub-Bar: Home | Folders | Comics | Authors + Vivid Studio & Flash */}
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

          {/* 2. HOME SCREEN: Editorial Masthead + Continue Reading + Desk Switcher + Pinned Folders */}
          {navSection === 'home' ? (
            <View style={{ width: '100%' }}>
              <EditorialHomeMasthead
                stats={libraryStats}
                vividEnabled={vividEnabled}
                palette={palette}
                replaceHome={replaceHome}
                onToggleReplaceHome={() => setReplaceHome(!replaceHome)}
                onSelectFilter={(target) => {
                  if (target === '__folders__') {
                    changeNavSection('folders');
                  } else {
                    setFilter(target);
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
                onOpenFolder={jumpToFolder}
                onViewAllFolders={() => changeNavSection('folders')}
              />
            </View>
          ) : null}

          {/* 3. FOLDERS EXPLORER: Breadcrumb Path + Visual 3-Cover Collection Cards */}
          {navSection === 'folders' ? (
            <View style={{ width: '100%' }}>
              <FolderBreadcrumbBar
                folderPath={folderPath}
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
                    <Text variant="title" size={19} style={{ color: '#000000' }}>
                      {folderPath ? 'Subfolders' : 'Collections & Folders'} (
                      {activeExplorer.folders.length})
                    </Text>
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
                        <Text
                          size={12}
                          style={{
                            fontWeight: 'bold',
                            color: '#FFFFFF',
                            backgroundColor: '#000000'
                          }}
                        >
                          ‹ Up Folder
                        </Text>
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
                        onSelect={() => jumpToFolder(folder.path)}
                      />
                    ))}
                  </View>
                </View>
              ) : null}
            </View>
          ) : null}

          {/* 4. AUTHORS GALLERY */}
          {authorGroups ? (
            <View style={{ width: '100%', marginBottom: 14 }}>
              <Text
                variant="title"
                size={20}
                style={{ color: '#000000', marginBottom: 10 }}
              >
                Authors ({authorGroups.length})
              </Text>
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
                    onSelect={() => {
                      setSelectedAuthor(grp.name);
                      setPage(0);
                    }}
                  />
                ))}
              </View>
            </View>
          ) : null}

          {/* 5. BOOK SHELF CONTROLS + PAGINATED COVER / LIST VIEW */}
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
                      <Text
                        size={13}
                        style={{
                          fontWeight: 'bold',
                          color: '#FFFFFF',
                          backgroundColor: '#000000'
                        }}
                      >
                        ‹ Authors
                      </Text>
                    </NativeButton>
                  ) : null}

                  <Text
                    variant="title"
                    size={20}
                    numberOfLines={1}
                    style={{ color: '#000000' }}
                  >
                    {navSection === 'folders'
                      ? `${folderPath || 'Root'} (${sortedBooks.length})`
                      : selectedAuthor
                        ? selectedAuthor
                        : navSection === 'comics'
                          ? 'Comics & Manga'
                          : 'Recently Opened'}
                  </Text>
                </View>

                {/* Sort + Density + Grid/List Controls */}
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
                    <Text size={12} style={{ fontWeight: 'bold', color: '#000000' }}>
                      Sort:{' '}
                      {sortMode === 'recent'
                        ? 'Recent'
                        : sortMode === 'title'
                          ? 'A–Z'
                          : 'Progress'}
                    </Text>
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

              {/* Quick-Filter Pills on Home / Comics / Author views */}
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
                      onOpenBook={openBook}
                      onOpenBookActions={(b) => setSelectedBook(b)}
                    />
                  ))}
                </View>
              )}
            </View>
          ) : null}

          {/* 6. Crisp Bottom E-Ink Status & Page Bar */}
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
                ? `Up to date: ${catalogue.length} books · ${rootExplorer.folders.length} folders`
                : `Preview edition: ${catalogue.length} sample books · ${rootExplorer.folders.length} folders`}{' '}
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
                <Text size={15} style={{ color: '#000000', marginBottom: 4 }}>
                  Author: {selectedBook.author}
                </Text>
                <Text size={14} style={{ color: '#333333', marginBottom: 12 }}>
                  Progress: {selectedBook.progress}% · Format:{' '}
                  {selectedBook.format || 'BOOK'} · Folder:{' '}
                  {selectedBook.relFolder || selectedBook.folder || 'Unsorted'}
                </Text>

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

          <VividControlSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} />
          <FlashRefreshOverlay />
        </ScrollView>
      </KindleView>
    </KindleProvider>
  );
}
