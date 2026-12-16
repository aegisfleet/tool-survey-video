/**
 * Studio Minimal Dark Design System (from .stitch/DESIGN.md)
 * Achromatic Obsidian Graphite canvas + single Amber Gold accent + restrained semantic markers.
 */
export const THEME = {
  // Core Canvas & Surfaces (Obsidian Graphite — never pure #000000)
  bgDark: '#121316',
  bgDeep: '#0D0E12',
  bgPanel: '#1B1D23',
  bgCard: '#1B1D23',
  bgCardElevated: '#23262F',
  bgCardLight: 'rgba(35, 38, 47, 0.85)',

  // Structural Hairline Borders
  border: '#2E323D',
  borderStrong: '#3F4454',

  // Typography Colors
  textPrimary: '#F4F4F5',
  textSecondary: '#A1A1AA',
  textMuted: '#71717A',

  // Primary Brand Accent (Single Accent: Amber Gold)
  accent: '#F59E0B',
  accentSoft: 'rgba(245, 158, 11, 0.14)',
  accentBorder: 'rgba(245, 158, 11, 0.55)',
  accentText: '#FCD34D',

  // Semantic Contrast Markers (strictly for NG/OK and Pros/Cons)
  emerald: '#34D399',
  emeraldSoft: 'rgba(52, 211, 153, 0.12)',
  emeraldText: '#6EE7B7',
  rose: '#FB7185',
  roseSoft: 'rgba(251, 113, 133, 0.12)',
  roseText: '#FDA4AF',

  // Legacy token aliases mapped to Studio Minimal Dark for compatibility
  indigo: '#F59E0B',
  cyan: '#E4E4E7',
  amber: '#F59E0B',

  // Sharp Editorial Typography
  fontFamily: "'Noto Sans JP', 'Noto Sans CJK JP', 'Hiragino Sans', sans-serif",
  monoFamily: "'JetBrains Mono', 'Noto Sans Mono CJK JP', 'SFMono-Regular', Consolas, monospace",
} as const;

export type ThemePreset = 'studio-amber' | 'code-emerald' | 'creative-violet';

export type ThemeAccentPalette = {
  accent: string;
  accentSoft: string;
  accentBorder: string;
  accentText: string;
  bgTint: string;
  chromeBg: string;
};

export const THEME_PRESETS: Record<ThemePreset, ThemeAccentPalette> = {
  'studio-amber': {
    accent: THEME.accent,
    accentSoft: THEME.accentSoft,
    accentBorder: THEME.accentBorder,
    accentText: THEME.accentText,
    bgTint: THEME.bgDark,
    chromeBg: 'rgba(18, 19, 22, 0.94)',
  },
  'code-emerald': {
    accent: '#10B981',
    accentSoft: 'rgba(16, 185, 129, 0.15)',
    accentBorder: 'rgba(16, 185, 129, 0.55)',
    accentText: '#6EE7B7',
    bgTint: '#091318',
    chromeBg: 'rgba(9, 19, 24, 0.94)',
  },
  'creative-violet': {
    accent: '#A855F7',
    accentSoft: 'rgba(168, 85, 247, 0.15)',
    accentBorder: 'rgba(168, 85, 247, 0.55)',
    accentText: '#D8B4FE',
    bgTint: '#110D1B',
    chromeBg: 'rgba(17, 13, 27, 0.94)',
  },
};

export const resolveThemeAccent = (preset?: ThemePreset): ThemeAccentPalette =>
  THEME_PRESETS[preset ?? 'studio-amber'] ?? THEME_PRESETS['studio-amber'];
