#!/usr/bin/env node
/**
 * Automated WCAG 2.1 Contrast & Theme Audit for tool-survey-video.
 *
 * 1. Verifies every preset in src/theme.ts:
 *    - accentOnSolid vs accent >= 4.5:1 (WCAG 2.1 AA)
 *    - accentText vs bgTint, surfaceCard, surfaceElevated, and #0B1220 (subtitle box) >= 7.0:1 (WCAG 2.1 AAA)
 * 2. Audits all src/**\/*.tsx files to catch regressions:
 *    - Hardcoded dark text (#080C16 / #121316 / #0F1624 / #0B1220 / #000) paired with palette.accent / palette.accentGradient backgrounds
 *    - Raw palette.accent / speakerAccent passed to KineticSubtitleText (must use high-contrast accentText / speakerRoleColor)
 */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const hexToRgb = (hex) => {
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

const relLum = (hex) => {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrastRatio = (fg, bg) => {
  const l1 = relLum(fg);
  const l2 = relLum(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
};

const themeSrc = fs.readFileSync(path.join(ROOT, 'src/theme.ts'), 'utf8');
const themeTokens = {};
for (const m of themeSrc.matchAll(/^\s+(\w+):\s*'(#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}))'/gm)) {
  if (!(m[1] in themeTokens)) themeTokens[m[1]] = m[2];
}

const resolveVal = (raw) => {
  const trimmed = raw.trim().replace(/^'|'$/g, '');
  if (trimmed.startsWith('THEME.')) {
    const key = trimmed.slice('THEME.'.length);
    return themeTokens[key] ?? null;
  }
  return trimmed.startsWith('#') ? trimmed : null;
};

const presetsMatch = themeSrc.match(/export const THEME_PRESETS[\s\S]*?=\s*\{([\s\S]*?)\n\};/);
if (!presetsMatch) {
  console.error('[contrast FAIL] Could not parse THEME_PRESETS from src/theme.ts');
  process.exit(1);
}

const errors = [];
const presetBlocks = [...presetsMatch[1].matchAll(/'([a-z0-9-]+)':\s*\{([\s\S]*?)\n {2}\},/g)];
if (presetBlocks.length === 0) {
  console.error('[contrast FAIL] No presets found in THEME_PRESETS');
  process.exit(1);
}

for (const [, name, body] of presetBlocks) {
  const getField = (field) => {
    const m = body.match(new RegExp(`${field}:\\s*([^,\\n]+)`));
    return m ? resolveVal(m[1]) : null;
  };
  const accent = getField('accent');
  const accentText = getField('accentText');
  const accentOnSolid = getField('accentOnSolid');
  const bgTint = getField('bgTint');
  const surfaceCard = getField('surfaceCard');
  const surfaceElevated = getField('surfaceElevated');

  if (!accent || !accentText || !accentOnSolid || !bgTint || !surfaceCard || !surfaceElevated) {
    errors.push(`Preset "${name}" is missing required color fields for contrast verification.`);
    continue;
  }

  const solidRatio = contrastRatio(accentOnSolid, accent);
  if (solidRatio < 4.5) {
    errors.push(
      `Preset "${name}": accentOnSolid (${accentOnSolid}) on accent (${accent}) = ${solidRatio.toFixed(2)}:1 (< 4.5:1 WCAG AA)`,
    );
  }

  for (const [bgLabel, bgHex] of [
    ['bgTint', bgTint],
    ['surfaceCard', surfaceCard],
    ['surfaceElevated', surfaceElevated],
    ['subtitleBox(#0B1220)', '#0B1220'],
  ]) {
    const textRatio = contrastRatio(accentText, bgHex);
    if (textRatio < 7.0) {
      errors.push(
        `Preset "${name}": accentText (${accentText}) on ${bgLabel} (${bgHex}) = ${textRatio.toFixed(2)}:1 (< 7.0:1 WCAG AAA)`,
      );
    }
  }

  console.log(
    `[contrast OK] ${name.padEnd(16)} solid(${accentOnSolid} on ${accent})=${solidRatio.toFixed(2)}:1 | darkText(${accentText} on #0B1220)=${contrastRatio(accentText, '#0B1220').toFixed(2)}:1`,
  );
}

// Static TSX audit across src/
const walk = (dir) => {
  const out = [];
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.endsWith('.tsx')) out.push(full);
  }
  return out;
};

const HARDCODED_DARK_RE = /color:\s*['"]#(080C16|121316|0F1624|0B1220|000000|000)['"]/i;
const ACCENT_BG_RE = /background(?:Color)?:\s*palette\.accent(?:Gradient)?\b/;

for (const file of walk(path.join(ROOT, 'src'))) {
  const rel = path.relative(ROOT, file);
  const src = fs.readFileSync(file, 'utf8');

  // Check 1: JSX style blocks pairing palette.accent / accentGradient background with hardcoded dark text
  for (const m of src.matchAll(/style=\{\{([\s\S]*?)\}\}/g)) {
    const block = m[1];
    if (ACCENT_BG_RE.test(block) && HARDCODED_DARK_RE.test(block)) {
      const line = src.slice(0, m.index).split('\n').length;
      errors.push(
        `${rel}:${line}: hardcoded dark text paired with palette.accent/accentGradient background — use palette.accentOnSolid instead.`,
      );
    }
  }

  // Check 2: KineticSubtitleText must not receive raw speakerAccent or palette.accent (use speakerRoleColor / palette.accentText)
  for (const m of src.matchAll(/<KineticSubtitleText([\s\S]*?)\/>/g)) {
    const attrs = m[1];
    if (/accentColor=\{\s*(speakerAccent|accentColor|palette\.accent)\s*\}/.test(attrs)) {
      const line = src.slice(0, m.index).split('\n').length;
      errors.push(
        `${rel}:${line}: <KineticSubtitleText> uses raw accent color instead of WCAG-AAA palette.accentText / speakerRoleColor.`,
      );
    }
  }
}

if (errors.length > 0) {
  console.error('\n[contrast FAIL] Contrast & theme audit failed:');
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log('\n[contrast PASS] All presets and TSX components satisfy WCAG 2.1 contrast rules.');
