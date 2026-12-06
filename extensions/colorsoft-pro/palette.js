// Kaleido 3 color tokens, theme presets, highlight swatches, and sample library
// catalogue tuned for Kindle Colorsoft (firmware 5.20.3, 300 PPI BW / 150 PPI RGB).

import coverAtlas from './assets/cover-atlas.svg';
import coverManga from './assets/cover-manga.svg';
import coverBotany from './assets/cover-botany.svg';
import coverComics from './assets/cover-comics.svg';
import iconGridView from './assets/grid-view.svg';
import iconListView from './assets/list-view.svg';
import iconPalette from './assets/palette.svg';
import iconFlash from './assets/flash-refresh.svg';
import iconFolder from './assets/folder.svg';
import iconHomeSpark from './assets/home-spark.svg';

export const SHELF_ICONS = Object.freeze({
  grid: iconGridView,
  list: iconListView,
  palette: iconPalette,
  flash: iconFlash,
  folder: iconFolder,
  homeSpark: iconHomeSpark
});

export const SHELF_NAV_TABS = Object.freeze([
  { value: 'home', label: 'Home' },
  { value: 'folders', label: 'Folders' },
  { value: 'comics', label: 'Comics' },
  { value: 'authors', label: 'Authors' }
]);

export const JEWEL_TONES = Object.freeze({
  royalBlue: '#0044CC',
  crimson: '#C8102E',
  emerald: '#007A33',
  amber: '#D97706',
  pureBlack: '#000000',
  pureWhite: '#FFFFFF'
});

export const THEME_PRESETS = Object.freeze({
  'vivid-editorial': {
    id: 'vivid-editorial',
    label: 'Vivid Editorial',
    subtitle: 'Crisp pure white paper, deep black ink, saturated jewel-tone pills',
    paper: '#FFFFFF',
    surface: '#FFFFFF',
    cardSurface: '#FFFFFF',
    ink: '#000000',
    mutedInk: '#111111',
    border: '#000000',
    primaryAccent: '#0044CC',
    secondaryAccent: '#C8102E',
    heroSurface: '#FFFFFF',
    heroBorder: '#0044CC'
  },
  'high-contrast-ink': {
    id: 'high-contrast-ink',
    label: 'High-Contrast Ink',
    subtitle: 'Maximum 300 PPI monochrome edge sharpness + pure RGB pills',
    paper: '#FFFFFF',
    surface: '#FFFFFF',
    cardSurface: '#FFFFFF',
    ink: '#000000',
    mutedInk: '#000000',
    border: '#000000',
    primaryAccent: '#000000',
    secondaryAccent: '#C8102E',
    heroSurface: '#FFFFFF',
    heroBorder: '#000000'
  },
  'warm-sepia': {
    id: 'warm-sepia',
    label: 'Warm Sepia',
    subtitle: 'Clean warm cream accents (#F6EFE2) with pure black 300 PPI ink',
    paper: '#FBF7EE',
    surface: '#F6EFE2',
    cardSurface: '#FFFFFF',
    ink: '#000000',
    mutedInk: '#1F140A',
    border: '#000000',
    primaryAccent: '#D97706',
    secondaryAccent: '#007A33',
    heroSurface: '#FFFFFF',
    heroBorder: '#D97706'
  }
});

export const STOCK_FALLBACK_THEME = Object.freeze({
  id: 'stock-neutral',
  label: 'Stock Neutral (Vivid Off)',
  subtitle: 'Standard monochrome surface without Kaleido jewel-tone overrides',
  paper: '#FFFFFF',
  surface: '#FFFFFF',
  cardSurface: '#FFFFFF',
  ink: '#000000',
  mutedInk: '#222222',
  border: '#000000',
  primaryAccent: '#000000',
  secondaryAccent: '#000000',
  heroSurface: '#FFFFFF',
  heroBorder: '#000000'
});

export function resolvePalette(vividEnabled, presetId) {
  if (!vividEnabled) return STOCK_FALLBACK_THEME;
  return THEME_PRESETS[presetId] || THEME_PRESETS['vivid-editorial'];
}

// High-luminance Kaleido 3 highlight swatches: vivid enough to register on the
// 150 PPI CFA layer while keeping underlying 300 PPI black text razor-sharp.
export const HIGHLIGHT_SWATCHES = Object.freeze([
  {
    id: 'sunburst-amber',
    name: 'Sunburst Amber',
    fill: '#FFE066',
    border: '#D97706',
    accent: '#D97706',
    tag: 'WARM'
  },
  {
    id: 'glacier-cyan',
    name: 'Glacier Sky',
    fill: '#B8DCFF',
    border: '#0044CC',
    accent: '#0044CC',
    tag: 'NOTE'
  },
  {
    id: 'meadow-mint',
    name: 'Meadow Mint',
    fill: '#B9F2CE',
    border: '#007A33',
    accent: '#007A33',
    tag: 'KEY'
  },
  {
    id: 'coral-blush',
    name: 'Coral Rose',
    fill: '#FFC6D0',
    border: '#C8102E',
    accent: '#C8102E',
    tag: 'QUOTE'
  }
]);

export const STATUS_STYLES = Object.freeze({
  Reading: {
    label: 'READING',
    bg: '#0044CC',
    fg: '#FFFFFF',
    border: '#000000'
  },
  'Up Next': {
    label: 'UP NEXT',
    bg: '#D97706',
    fg: '#FFFFFF',
    border: '#000000'
  },
  Finished: {
    label: 'FINISHED',
    bg: '#007A33',
    fg: '#FFFFFF',
    border: '#000000'
  }
});

export const QUICK_FILTERS = Object.freeze([
  { value: 'all', label: 'All' },
  { value: 'reading', label: 'Reading' },
  { value: 'unread', label: 'Unread' },
  { value: 'comics', label: 'Comics/Manga' }
]);

export const CALIBRATION_BLOCKS = Object.freeze([
  { code: 'R', name: 'Red', hex: '#FF0000', fg: '#FFFFFF' },
  { code: 'G', name: 'Green', hex: '#00A800', fg: '#FFFFFF' },
  { code: 'B', name: 'Blue', hex: '#0033FF', fg: '#FFFFFF' },
  { code: 'C', name: 'Cyan', hex: '#00CCFF', fg: '#000000' },
  { code: 'M', name: 'Magenta', hex: '#E60099', fg: '#FFFFFF' },
  { code: 'Y', name: 'Yellow', hex: '#FFE600', fg: '#000000' }
]);

export const GRAYSCALE_BLOCKS = Object.freeze([
  { code: 'K100', hex: '#000000', fg: '#FFFFFF' },
  { code: 'K75', hex: '#404040', fg: '#FFFFFF' },
  { code: 'K50', hex: '#808080', fg: '#FFFFFF' },
  { code: 'K25', hex: '#BFBFBF', fg: '#000000' },
  { code: 'K0', hex: '#FFFFFF', fg: '#000000' }
]);

export const LIBRARY_BOOKS = Object.freeze([
  {
    id: 'chromatic-atlas',
    title: 'The Chromatic Atlas of Cartography',
    author: 'Elena Vance & K. Takahashi',
    folder: 'Cartography',
    relFolder: 'Reference/Cartography',
    format: 'KFX',
    status: 'Reading',
    category: 'book',
    progress: 68,
    chapter: 'Opened today',
    pagesLeft: '68% read',
    accent: JEWEL_TONES.royalBlue,
    cover: coverAtlas,
    uri: 'app://com.lab126.KPPMainApp/?view=KPP_LIBRARY'
  },
  {
    id: 'orbital-rail-vol4',
    title: 'Orbital Railworks · Vol. 4',
    author: 'Haruto Sato',
    folder: 'Sci-Fi',
    relFolder: 'Manga/Sci-Fi',
    format: 'CBZ',
    status: 'Reading',
    category: 'comics',
    progress: 45,
    chapter: 'Opened yesterday',
    pagesLeft: '45% read',
    accent: JEWEL_TONES.crimson,
    cover: coverManga,
    uri: 'app://com.lab126.KPPMainApp/?view=KPP_LIBRARY'
  },
  {
    id: 'alpine-flora',
    title: 'Field Guide to Taiwan Alpine Flora',
    author: 'Dr. Mei-Ling Chen',
    folder: 'Botany',
    relFolder: 'Reference/Botany',
    format: 'AZW3',
    status: 'Up Next',
    category: 'book',
    progress: 0,
    chapter: '184 Color Plates',
    pagesLeft: 'New',
    accent: JEWEL_TONES.emerald,
    cover: coverBotany,
    uri: 'app://com.lab126.KPPMainApp/?view=KPP_LIBRARY'
  },
  {
    id: 'prism-city-omnibus',
    title: 'Prism City Detective · Omnibus',
    author: 'Marco Bellini',
    folder: 'Noir',
    relFolder: 'Comics/Noir',
    format: 'CBZ',
    status: 'Up Next',
    category: 'comics',
    progress: 12,
    chapter: 'Issues #1–#12',
    pagesLeft: '12% read',
    accent: JEWEL_TONES.amber,
    cover: coverComics,
    uri: 'app://com.lab126.KPPMainApp/?view=KPP_LIBRARY'
  },
  {
    id: 'bauhaus-color-theory',
    title: 'Interaction of Pigment & Light',
    author: 'Josef & Anni Archive',
    folder: 'Art & Design',
    relFolder: 'Art & Design',
    format: 'EPUB',
    status: 'Finished',
    category: 'book',
    progress: 100,
    chapter: 'Completed',
    pagesLeft: 'Read',
    accent: JEWEL_TONES.emerald,
    cover: coverAtlas,
    uri: 'app://com.lab126.KPPMainApp/?view=KPP_LIBRARY'
  },
  {
    id: 'kaleido-sketchbook',
    title: 'Kyoto Watercolor Tramways',
    author: 'Aoi Nakamura',
    folder: 'Slice of Life',
    relFolder: 'Manga/Slice of Life',
    format: 'PDF',
    status: 'Finished',
    category: 'comics',
    progress: 100,
    chapter: 'Completed',
    pagesLeft: 'Read',
    accent: JEWEL_TONES.crimson,
    cover: coverManga,
    uri: 'app://com.lab126.KPPMainApp/?view=KPP_LIBRARY'
  }
]);
