/**
 * Dark Broadcast YouTube Studio Design System
 * Deep studio navy-charcoal canvas + category-driven broadcast accent presets + high contrast.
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
  | 'astryx-indigo'
  | 'rust-orange'
  | 'sec-crimson';

export type ThemeBgPattern = 'studio' | 'blueprint' | 'dots' | 'grid' | 'glow' | 'radar';

export type ThemeAccentPalette = {
  accent: string;
  accentSoft: string;
  accentBorder: string;
  accentText: string;
  /** Contrast-safe foreground text color rendered on top of solid accent / accentGradient fills */
  accentOnSolid: string;
  /** Metallic/broadcast gradient for skewed chapter numbers and speaker badges */
  accentGradient: string;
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
  /** Subtle category-matched studio background texture */
  bgPattern: ThemeBgPattern;
  /** Recommended default BGM track path under public/ */
  defaultBgm: string;
};

export const THEME_PRESETS: Record<ThemePreset, ThemeAccentPalette> = {
  'studio-amber': {
    accent: THEME.accent,
    accentSoft: THEME.accentSoft,
    accentBorder: THEME.accentBorder,
    accentText: THEME.accentText,
    accentOnSolid: '#080C16',
    accentGradient: 'linear-gradient(180deg, #FFE66D 0%, #FFD60A 55%, #D97706 100%)',
    bgTint: THEME.bgDark,
    chromeBg: 'transparent',
    surfaceCard: '#172133',
    surfaceElevated: '#1F2C44',
    focusRing: 'rgba(255, 214, 10, 0.34)',
    glow: 'rgba(255, 214, 10, 0.22)',
    bgPattern: 'studio',
    defaultBgm: 'media/bgm-theme.mp3',
  },
  'studio-cyan': {
    accent: '#38BDF8',
    accentSoft: 'rgba(56, 189, 248, 0.16)',
    accentBorder: 'rgba(56, 189, 248, 0.62)',
    accentText: '#7DD3FC',
    accentOnSolid: '#080C16',
    accentGradient: 'linear-gradient(180deg, #BAE6FD 0%, #38BDF8 55%, #0284C7 100%)',
    bgTint: '#0A1726',
    chromeBg: 'transparent',
    surfaceCard: '#132236',
    surfaceElevated: '#1A304A',
    focusRing: 'rgba(56, 189, 248, 0.36)',
    glow: 'rgba(56, 189, 248, 0.24)',
    bgPattern: 'dots',
    defaultBgm: 'media/bgm-future-pulse.mp3',
  },
  'code-emerald': {
    accent: '#10B981',
    accentSoft: 'rgba(16, 185, 129, 0.16)',
    accentBorder: 'rgba(16, 185, 129, 0.6)',
    accentText: '#6EE7B7',
    accentOnSolid: '#080C16',
    accentGradient: 'linear-gradient(180deg, #A7F3D0 0%, #10B981 55%, #047857 100%)',
    bgTint: '#0A191E',
    chromeBg: 'transparent',
    surfaceCard: '#12252A',
    surfaceElevated: '#18343B',
    focusRing: 'rgba(16, 185, 129, 0.36)',
    glow: 'rgba(16, 185, 129, 0.24)',
    bgPattern: 'grid',
    defaultBgm: 'media/bgm-cyber-tech.mp3',
  },
  'creative-violet': {
    accent: '#A855F7',
    accentSoft: 'rgba(168, 85, 247, 0.16)',
    accentBorder: 'rgba(168, 85, 247, 0.6)',
    accentText: '#D8B4FE',
    accentOnSolid: '#080C16',
    accentGradient: 'linear-gradient(180deg, #E9D5FF 0%, #A855F7 55%, #7E22CE 100%)',
    bgTint: '#140E24',
    chromeBg: 'transparent',
    surfaceCard: '#1D1533',
    surfaceElevated: '#281E47',
    focusRing: 'rgba(168, 85, 247, 0.36)',
    glow: 'rgba(168, 85, 247, 0.24)',
    bgPattern: 'glow',
    defaultBgm: 'media/bgm-future-pulse.mp3',
  },
  'astryx-indigo': {
    accent: '#4F8BFF',
    accentSoft: 'rgba(79, 139, 255, 0.18)',
    accentBorder: 'rgba(96, 165, 250, 0.68)',
    accentText: '#93C5FD',
    accentOnSolid: '#080C16',
    accentGradient: 'linear-gradient(180deg, #BFDBFE 0%, #4F8BFF 55%, #1D4ED8 100%)',
    bgTint: '#0B1328',
    chromeBg: 'transparent',
    surfaceCard: '#141E38',
    surfaceElevated: '#1C2B4F',
    focusRing: 'rgba(79, 139, 255, 0.42)',
    glow: 'rgba(79, 139, 255, 0.28)',
    bgPattern: 'grid',
    defaultBgm: 'media/bgm-cyber-tech.mp3',
  },
  'rust-orange': {
    accent: '#F97316',
    accentSoft: 'rgba(249, 115, 22, 0.16)',
    accentBorder: 'rgba(249, 115, 22, 0.65)',
    accentText: '#FDBA74',
    accentOnSolid: '#080C16',
    accentGradient: 'linear-gradient(180deg, #FED7AA 0%, #F97316 55%, #C2410C 100%)',
    bgTint: '#16110D',
    chromeBg: 'transparent',
    surfaceCard: '#221A14',
    surfaceElevated: '#2E2219',
    focusRing: 'rgba(249, 115, 22, 0.38)',
    glow: 'rgba(249, 115, 22, 0.26)',
    bgPattern: 'blueprint',
    defaultBgm: 'media/bgm-rust-craft.mp3',
  },
  'sec-crimson': {
    accent: '#E11D48',
    accentSoft: 'rgba(244, 63, 94, 0.18)',
    accentBorder: 'rgba(244, 63, 94, 0.72)',
    accentText: '#FDA4AF',
    accentOnSolid: '#FFFFFF',
    accentGradient: 'linear-gradient(180deg, #FB7185 0%, #E11D48 55%, #9F1239 100%)',
    bgTint: '#0B0F1A',
    chromeBg: 'transparent',
    surfaceCard: '#141B2D',
    surfaceElevated: '#1D263E',
    focusRing: 'rgba(244, 63, 94, 0.40)',
    glow: 'rgba(244, 63, 94, 0.28)',
    bgPattern: 'radar',
    defaultBgm: 'media/bgm-cyber-shield.mp3',
  },
};

export const VALID_THEME_PRESETS = Object.keys(THEME_PRESETS) as ThemePreset[];

export const resolveThemeAccent = (preset?: ThemePreset): ThemeAccentPalette =>
  THEME_PRESETS[preset ?? 'studio-amber'] ?? THEME_PRESETS['studio-amber'];

export const buildPatternOverlayStyle = (
  pattern: ThemeBgPattern,
  accent: string,
): {backgroundImage: string; backgroundSize?: string} => {
  switch (pattern) {
    case 'blueprint':
      return {
        backgroundImage: `linear-gradient(${accent}16 1px, transparent 1px), linear-gradient(90deg, ${accent}16 1px, transparent 1px), linear-gradient(${accent}28 1px, transparent 1px), linear-gradient(90deg, ${accent}28 1px, transparent 1px)`,
        backgroundSize: '48px 48px, 48px 48px, 192px 192px, 192px 192px',
      };
    case 'dots':
      return {
        backgroundImage: `radial-gradient(${accent}26 1.5px, transparent 1.5px)`,
        backgroundSize: '28px 28px',
      };
    case 'grid':
      return {
        backgroundImage: `linear-gradient(${accent}18 1px, transparent 1px), linear-gradient(90deg, ${accent}18 1px, transparent 1px)`,
        backgroundSize: '44px 44px',
      };
    case 'glow':
      return {
        backgroundImage: `radial-gradient(circle at 18% 72%, ${accent}1a 0%, transparent 42%), radial-gradient(circle at 82% 24%, rgba(244, 114, 182, 0.10) 0%, transparent 40%)`,
      };
    case 'radar':
      return {
        backgroundImage: `repeating-radial-gradient(circle at 50% 48%, ${accent}1c 0px, ${accent}1c 1px, transparent 1px, transparent 88px), linear-gradient(${accent}12 1px, transparent 1px), linear-gradient(90deg, ${accent}12 1px, transparent 1px)`,
        backgroundSize: '100% 100%, 64px 64px, 64px 64px',
      };
    default:
      return {
        backgroundImage:
          'repeating-linear-gradient(135deg, rgba(255,255,255,0.018) 0px, rgba(255,255,255,0.018) 2px, transparent 2px, transparent 22px)',
      };
  }
};

const hexToRgb = (hex: string): [number, number, number] | null => {
  const clean = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return [
      Number.parseInt(clean[0] + clean[0], 16),
      Number.parseInt(clean[1] + clean[1], 16),
      Number.parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      Number.parseInt(clean.slice(0, 2), 16),
      Number.parseInt(clean.slice(2, 4), 16),
      Number.parseInt(clean.slice(4, 6), 16),
    ];
  }
  return null;
};

const relativeLuminance = (hex: string): number => {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Exact WCAG 2.1 contrast ratio (1.0 - 21.0) between two hex colors. */
export const contrastRatio = (fgHex: string, bgHex: string): number => {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
};

/** Automatically picks the higher-contrast foreground text color for any solid hex background. */
export const pickReadableText = (
  bgHex: string,
  darkHex = '#080C16',
  lightHex = '#FFFFFF',
): string => (contrastRatio(lightHex, bgHex) >= contrastRatio(darkHex, bgHex) ? lightHex : darkHex);
