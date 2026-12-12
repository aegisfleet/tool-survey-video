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
