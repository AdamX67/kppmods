// Kaleido 3 color tokens, theme presets, stock Kindle Home wallpapers,
// default Kindle UI font options (Kalam / Bookerly / Ember), and custom
// restart splash presets for Kindle Colorsoft (firmware 5.20.3, kindlehf).

import iconPalette from './assets/palette.svg';
import iconFlash from './assets/flash-refresh.svg';
import iconRestart from './assets/restart.svg';
import iconToolkit from './assets/toolkit.svg';
import bgBauhausGrid from './assets/bg-bauhaus-grid.svg';
import bgBotanicalCream from './assets/bg-botanical-cream.svg';
import bgKyotoHorizon from './assets/bg-kyoto-horizon.svg';
import restartEditorialArt from './assets/restart-editorial.svg';
import restartCyberArt from './assets/restart-cyber.svg';

export const TOOLKIT_ICONS = Object.freeze({
  palette: iconPalette,
  flash: iconFlash,
  restart: iconRestart,
  toolkit: iconToolkit
});

export const UI_FONT_OPTIONS = Object.freeze([
  {
    id: 'kalam',
    label: 'Kalam (Handcrafted)',
    subtitle: 'Applies Kalam across stock Kindle Home, Library, Menus & Status Bar',
    family: 'Kalam'
  },
  {
    id: 'bookerly',
    label: 'Bookerly Serif',
    subtitle: 'Classic literary Kindle serif across stock Kindle UI & menus',
    family: 'Bookerly'
  },
  {
    id: 'ember',
    label: 'Amazon Ember (Stock)',
    subtitle: 'Default factory Kindle geometric sans-serif font',
    family: 'Amazon Ember'
  }
]);

export function resolveUiFontFamily(uiFontId) {
  if (uiFontId === 'kalam') return 'Kalam';
  if (uiFontId === 'bookerly') return 'Bookerly';
  return undefined;
}

export const HOME_BACKGROUNDS = Object.freeze([
  {
    id: 'none',
    label: 'Stock Pure White',
    tag: 'STOCK',
    source: null,
    paperFallback: '#FFFFFF',
    accent: '#000000'
  },
  {
    id: 'bauhaus-grid',
    label: 'Bauhaus Drafting Grid',
    tag: 'BLUEPRINT',
    source: bgBauhausGrid,
    paperFallback: '#FFFFFF',
    accent: '#0044CC'
  },
  {
    id: 'botanical-cream',
    label: 'Botanical Notebook',
    tag: 'RULED',
    source: bgBotanicalCream,
    paperFallback: '#FBF7EE',
    accent: '#007A33'
  },
  {
    id: 'kyoto-horizon',
    label: 'Kyoto Watercolor',
    tag: 'WASH',
    source: bgKyotoHorizon,
    paperFallback: '#FFFFFF',
    accent: '#D97706'
  }
]);

export const RESTART_THEMES = Object.freeze([
  {
    id: 'editorial',
    label: 'Colorsoft Editorial Crest',
    subtitle: '4-channel Kaleido calibration ribbon + stacked book crest',
    artwork: restartEditorialArt,
    headline: 'Restarting Kindle Colorsoft',
    caption: 'Applying Default Kindle UI Font · Wallpaper · Kaleido 3 Engine',
    accent: '#0044CC'
  },
  {
    id: 'kyoto',
    label: 'Kyoto Horizon Splash',
    subtitle: 'Rising sunburst amber + emerald/cobalt mountain woodblock',
    artwork: restartCyberArt,
    headline: 'Reloading Default Kindle UI',
    caption: 'Syncing Kalam Pango Typography & Stock Home Wallpaper',
    accent: '#D97706'
  },
  {
    id: 'minimal',
    label: 'Minimalist Studio Ink',
    subtitle: 'Ultra-clean typographic status card with zero ornament',
    artwork: null,
    headline: 'Kindle UI Reloading…',
    caption: 'Fast framework restart in progress — back in ~4 seconds',
    accent: '#000000'
  }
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
    secondaryAccent: '#C8102E'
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
    secondaryAccent: '#C8102E'
  },
  'warm-sepia': {
    id: 'warm-sepia',
    label: 'Warm Sepia',
    subtitle: 'Clean warm cream surfaces (#FBF7EE) across stock Kindle dialogs',
    paper: '#FBF7EE',
    surface: '#F6EFE2',
    cardSurface: '#FFFFFF',
    ink: '#000000',
    mutedInk: '#1F140A',
    border: '#000000',
    primaryAccent: '#D97706',
    secondaryAccent: '#007A33'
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
  secondaryAccent: '#000000'
});

export function resolvePalette(vividEnabled, presetId) {
  if (!vividEnabled) return STOCK_FALLBACK_THEME;
  return THEME_PRESETS[presetId] || THEME_PRESETS['vivid-editorial'];
}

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
