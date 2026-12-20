/**
 * Dark Broadcast YouTube Studio Design System
 * Deep studio navy-charcoal canvas + Pattern 2 golden-yellow accent + broadcast-grade contrast.
 * Replaces generic Tailwind/SaaS dark-gray dashboard styling with YouTube show aesthetics.
 */
export const THEME = {
  // Core Canvas & Surfaces (Rich Deep Studio Navy-Charcoal)
  bgDark: '#0F1624',
  bgDeep: '#090E18',
  bgPanel: '#162033',
  bgCard: '#172133',
  bgCardElevated: '#1F2C44',
  bgCardLight: 'rgba(23, 33, 51, 0.90)',

  // Structural Broadcast Borders
  border: '#2A3A55',
  borderStrong: '#475D82',

  // High-Contrast Broadcast Typography
  textPrimary: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',

  // Primary Brand Accent (Pattern 2 Golden Yellow / Warm Amber)
  accent: '#FFD60A',
  accentSoft: 'rgba(255, 214, 10, 0.14)',
  accentBorder: 'rgba(255, 214, 10, 0.65)',
  accentText: '#FDE047',

  // Semantic Contrast Markers (strictly for NG/OK and Pros/Cons)
  emerald: '#34D399',
  emeraldSoft: 'rgba(52, 211, 153, 0.14)',
  emeraldText: '#6EE7B7',
  rose: '#FB7185',
  roseSoft: 'rgba(251, 113, 133, 0.14)',
  roseText: '#FDA4AF',

  // Legacy token aliases for compatibility
  indigo: '#FFD60A',
  cyan: '#38BDF8',
  amber: '#FFD60A',

  // Broadcast Typography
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
    chromeBg: 'transparent',
  },
  'code-emerald': {
    accent: '#10B981',
    accentSoft: 'rgba(16, 185, 129, 0.16)',
    accentBorder: 'rgba(16, 185, 129, 0.6)',
    accentText: '#6EE7B7',
    bgTint: '#0A191E',
    chromeBg: 'transparent',
  },
  'creative-violet': {
    accent: '#A855F7',
    accentSoft: 'rgba(168, 85, 247, 0.16)',
    accentBorder: 'rgba(168, 85, 247, 0.6)',
    accentText: '#D8B4FE',
    bgTint: '#140E24',
    chromeBg: 'transparent',
  },
};

export const resolveThemeAccent = (preset?: ThemePreset): ThemeAccentPalette =>
  THEME_PRESETS[preset ?? 'studio-amber'] ?? THEME_PRESETS['studio-amber'];
