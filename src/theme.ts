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

export type ThemePreset =
  | 'studio-amber'
  | 'studio-cyan'
  | 'code-emerald'
  | 'creative-violet'
  | 'astryx-indigo';

export type ThemeAccentPalette = {
  accent: string;
  accentSoft: string;
  accentBorder: string;
  accentText: string;
  bgTint: string;
  chromeBg: string;
  /** Semantic resting card surface (Astryx defineTheme-inspired token layer) */
  surfaceCard: string;
  /** Semantic active/elevated card surface */
  surfaceElevated: string;
  /** Dual focus ring halo for active selectable cards */
  focusRing: string;
  /** Ambient active glow */
  glow: string;
};

export const THEME_PRESETS: Record<ThemePreset, ThemeAccentPalette> = {
  'studio-amber': {
    accent: THEME.accent,
    accentSoft: THEME.accentSoft,
    accentBorder: THEME.accentBorder,
    accentText: THEME.accentText,
    bgTint: THEME.bgDark,
    chromeBg: 'transparent',
    surfaceCard: '#172133',
    surfaceElevated: '#1F2C44',
    focusRing: 'rgba(255, 214, 10, 0.34)',
    glow: 'rgba(255, 214, 10, 0.22)',
  },
  'studio-cyan': {
    accent: '#38BDF8',
    accentSoft: 'rgba(56, 189, 248, 0.16)',
    accentBorder: 'rgba(56, 189, 248, 0.62)',
    accentText: '#7DD3FC',
    bgTint: '#0A1726',
    chromeBg: 'transparent',
    surfaceCard: '#132236',
    surfaceElevated: '#1A304A',
    focusRing: 'rgba(56, 189, 248, 0.36)',
    glow: 'rgba(56, 189, 248, 0.24)',
  },
  'code-emerald': {
    accent: '#10B981',
    accentSoft: 'rgba(16, 185, 129, 0.16)',
    accentBorder: 'rgba(16, 185, 129, 0.6)',
    accentText: '#6EE7B7',
    bgTint: '#0A191E',
    chromeBg: 'transparent',
    surfaceCard: '#12252A',
    surfaceElevated: '#18343B',
    focusRing: 'rgba(16, 185, 129, 0.36)',
    glow: 'rgba(16, 185, 129, 0.24)',
  },
  'creative-violet': {
    accent: '#A855F7',
    accentSoft: 'rgba(168, 85, 247, 0.16)',
    accentBorder: 'rgba(168, 85, 247, 0.6)',
    accentText: '#D8B4FE',
    bgTint: '#140E24',
    chromeBg: 'transparent',
    surfaceCard: '#1D1533',
    surfaceElevated: '#281E47',
    focusRing: 'rgba(168, 85, 247, 0.36)',
    glow: 'rgba(168, 85, 247, 0.24)',
  },
  'astryx-indigo': {
    accent: '#4F8BFF',
    accentSoft: 'rgba(79, 139, 255, 0.18)',
    accentBorder: 'rgba(96, 165, 250, 0.68)',
    accentText: '#93C5FD',
    bgTint: '#0B1328',
    chromeBg: 'transparent',
    surfaceCard: '#141E38',
    surfaceElevated: '#1C2B4F',
    focusRing: 'rgba(79, 139, 255, 0.42)',
    glow: 'rgba(79, 139, 255, 0.28)',
  },
};

export const VALID_THEME_PRESETS = Object.keys(THEME_PRESETS) as ThemePreset[];

export const resolveThemeAccent = (preset?: ThemePreset): ThemeAccentPalette =>
  THEME_PRESETS[preset ?? 'studio-amber'] ?? THEME_PRESETS['studio-amber'];
