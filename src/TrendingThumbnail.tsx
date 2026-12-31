import type React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {useLoadFonts} from './fonts';
import type {TrendingDailyProps} from './TrendingDailyVideo';
import {THEME} from './theme';

export type TrendingThumbnailProps = TrendingDailyProps & {
  /**
   * Concrete headline for the day's top news, shown as the main thumbnail text.
   * e.g. "Google・SonicWall・Movable Typeに緊急パッチ".
   * Falls back to the series title when omitted.
   */
  thumbnailHeadline?: string;
  /** One-line supplement under the headline. e.g. "MAGI-2登場／NOCAとreverse-api-engineer". */
  thumbnailSub?: string;
  /**
   * Metaphor illustration for the day's top news, as a path under public/
   * (daily art lives in public/staged/, which is gitignored).
   * When omitted, the characters take the right side instead (fallback layout).
   */
  thumbnailArt?: string;
  /**
   * Short record of the metaphor motif used for thumbnailArt
   * (e.g. "ひび割れた盾と絆創膏"). Not rendered; daily production checks
   * recent days' props to avoid repeating the same motif.
   */
  thumbnailMotif?: string;
  /** Short keywords shown as chips (2-3) when no headline/sub is given. */
  thumbnailKeywords?: string[];
};

const CORAL = '#FF6B4A';
const TEAL = '#14B8A6';
const CHIP_COLORS = [CORAL, TEAL, THEME.accent];

/** "2026-12-30" -> "12/30" */
const shortDate = (date: string, dateLabel?: string): string => {
  const m = date.match(/^\d{4}-(\d{2})-(\d{2})$/);
  if (m) return `${Number(m[1])}/${Number(m[2])}`;
  return dateLabel ?? date;
};

const deriveKeywords = (props: TrendingThumbnailProps): string[] => {
  if (props.thumbnailKeywords && props.thumbnailKeywords.length > 0) {
    return props.thumbnailKeywords.slice(0, 3);
  }
  const summary = props.sections.find((s) => s.id === 'summary') ?? props.sections[0];
  return (summary?.topics ?? []).slice(0, 3).map((t) => t.name);
};

/** Rough advance width of a character in em units for M PLUS Rounded 1c bold. */
const charEm = (ch: string): number => {
  if (ch === ' ') return 0.32;
  // Half-width ASCII / digits / latin
  if (/[\x21-\x7e]/.test(ch)) return 0.58;
  // Narrow punctuation that can hang at a line end
  if ('・、。！？：；'.includes(ch)) return 0.5;
  return 1;
};

const textEm = (text: string): number => [...text].reduce((sum, ch) => sum + charEm(ch), 0);

/** Characters that must not start a line (small kana, long vowel, punctuation). */
const NO_LINE_START = 'ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮー・、。！？：；）」』】';

/**
 * Greedy wrap by estimated width. Latin words stay unbroken (a word longer
 * than a whole line is split by character); Japanese breaks anywhere
 * except before NO_LINE_START.
 */
const wrapHeadline = (text: string, maxEm: number): string[] => {
  const tokens = text.match(/[A-Za-z0-9][A-Za-z0-9._+-]*|\s+|./gsu) ?? [];
  const lines: string[] = [];
  let line = '';
  let width = 0;
  const pushLine = () => {
    if (line.trim()) lines.push(line.trimEnd());
    line = '';
    width = 0;
  };
  for (const token of tokens) {
    const w = textEm(token);
    const isSpace = /^\s+$/.test(token);
    if (line && width + w > maxEm && !isSpace && !NO_LINE_START.includes(token[0])) {
      pushLine();
    }
    if (!line && isSpace) continue;
    if (w > maxEm && token.length > 1) {
      // Single token wider than a line: split it by character.
      for (const ch of token) {
        const cw = charEm(ch);
        if (line && width + cw > maxEm) pushLine();
        line += ch;
        width += cw;
      }
      continue;
    }
    line += token;
    width += w;
  }
  pushLine();
  return lines;
};

/**
 * Pick the largest font size whose wrapped headline fits in 3 lines.
 * Keeps the headline readable on a phone-sized thumbnail even when long.
 */
const fitHeadline = (text: string, boxWidth: number): {fontSize: number; lines: string[]} => {
  // Explicit line breaks in the headline are honored as-is; only the
  // font size shrinks until the longest line fits.
  if (text.includes('\n')) {
    const lines = text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 3);
    const maxEm = Math.max(...lines.map(textEm));
    for (const fontSize of [94, 86, 78, 70, 62, 54]) {
      if (maxEm * fontSize <= boxWidth) return {fontSize, lines};
    }
    return {fontSize: 54, lines};
  }
  for (const fontSize of [94, 86, 78, 70, 62]) {
    const lines = wrapHeadline(text, boxWidth / fontSize);
    if (lines.length <= 3) return {fontSize, lines};
  }
  const fontSize = 62;
  return {fontSize, lines: wrapHeadline(text, boxWidth / fontSize).slice(0, 3)};
};

/**
 * 1280x720 thumbnail for the trending daily series.
 * The day's concrete headline is the main text; a metaphor illustration
 * (thumbnailArt) fills the right side when provided, otherwise the
 * characters do. Series title and date stay small so days look different.
 */
export const TrendingThumbnail: React.FC<TrendingThumbnailProps> = (props) => {
  useLoadFonts();
  const hasArt = Boolean(props.thumbnailArt);
  const headline = props.thumbnailHeadline?.trim() || props.title;
  const sub = props.thumbnailSub?.trim();
  const keywords = deriveKeywords(props);
  const leadAvatar = props.characters.lead.avatars?.playful ?? props.characters.lead.avatar;
  const juniorAvatar = props.characters.junior.avatars?.normal ?? props.characters.junior.avatar;

  const textWidth = hasArt ? 720 : 660;
  const {fontSize, lines} = fitHeadline(headline, textWidth);
  const subFontSize = (() => {
    if (!sub) return 40;
    const maxSubWidth = textWidth - 68;
    const em = textEm(sub);
    for (const sz of [40, 36, 32, 28, 24]) {
      if (em * sz <= maxSubWidth) return sz;
    }
    return 24;
  })();

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(820px 480px at 14% 0%, rgba(255, 107, 74, 0.24), transparent 60%), radial-gradient(760px 450px at 90% 10%, rgba(20, 184, 166, 0.20), transparent 60%), linear-gradient(180deg, ${THEME.bgDark} 0%, ${THEME.bgDeep} 100%)`,
        fontFamily: "'M PLUS Rounded 1c', sans-serif",
        color: THEME.textPrimary,
        overflow: 'hidden',
      }}
    >
      {hasArt ? (
        <>
          {/* Metaphor art, full bleed; subject is generated on the right side */}
          <Img
            src={staticFile(props.thumbnailArt as string)}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
            }}
          />
          {/* Darken the left side so the headline stays readable over any art */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(90deg, rgba(9,14,24,0.88) 0%, rgba(9,14,24,0.72) 42%, rgba(9,14,24,0.18) 68%, rgba(9,14,24,0) 82%)',
            }}
          />
          {/* Characters stand large in front of the art, bottom-right,
              clear of the duration badge */}
          <Img
            src={staticFile(juniorAvatar)}
            style={{
              position: 'absolute',
              right: 322,
              bottom: 58,
              width: 252,
              height: 252,
              objectFit: 'contain',
            }}
          />
          <Img
            src={staticFile(leadAvatar)}
            style={{
              position: 'absolute',
              right: 12,
              bottom: 66,
              width: 362,
              height: 362,
              objectFit: 'contain',
            }}
          />
        </>
      ) : (
        <>
          {/* Fallback: characters on the right (clear of the duration badge) */}
          <Img
            src={staticFile(leadAvatar)}
            style={{
              position: 'absolute',
              right: 24,
              bottom: 60,
              width: 520,
              height: 520,
              objectFit: 'contain',
            }}
          />
          <Img
            src={staticFile(juniorAvatar)}
            style={{
              position: 'absolute',
              right: 428,
              bottom: 36,
              width: 340,
              height: 340,
              objectFit: 'contain',
            }}
          />
        </>
      )}

      {/* Text block (left) */}
      <div
        style={{
          position: 'absolute',
          left: 56,
          top: 40,
          width: textWidth,
          display: 'flex',
          flexDirection: 'column',
          gap: 24,
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 18}}>
          <div
            style={{
              background: CORAL,
              color: '#FFFFFF',
              fontWeight: 800,
              fontSize: 44,
              lineHeight: 1,
              padding: '10px 22px 13px',
              borderRadius: 18,
              letterSpacing: 1,
            }}
          >
            {shortDate(props.date, props.dateLabel)}
          </div>
          <div
            style={{
              color: TEAL,
              fontWeight: 800,
              fontSize: 32,
              letterSpacing: 2,
              textShadow: '0 3px 12px rgba(0,0,0,0.8)',
            }}
          >
            {props.title}
          </div>
        </div>

        <div>
          <div
            style={{
              fontWeight: 800,
              fontSize,
              lineHeight: 1.18,
              letterSpacing: 1,
              textShadow: '0 6px 24px rgba(0,0,0,0.65)',
            }}
          >
            {lines.map((line) => (
              <div key={line} style={{whiteSpace: 'nowrap'}}>
                {line}
              </div>
            ))}
          </div>
          <div
            style={{
              marginTop: 18,
              width: 168,
              height: 12,
              borderRadius: 6,
              background: `linear-gradient(90deg, ${CORAL}, ${TEAL})`,
            }}
          />
        </div>

        {sub ? (
          <div
            style={{
              alignSelf: 'flex-start',
              background: 'rgba(23, 33, 51, 0.9)',
              border: `4px solid ${TEAL}`,
              borderRadius: 999,
              padding: '8px 30px 12px',
              fontWeight: 800,
              fontSize: subFontSize,
              lineHeight: 1.2,
              whiteSpace: 'nowrap',
              maxWidth: textWidth,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {sub}
          </div>
        ) : (
          <div style={{display: 'flex', flexDirection: 'column', gap: 14}}>
            {keywords.map((keyword, i) => (
              <div
                key={keyword}
                style={{
                  alignSelf: 'flex-start',
                  background: 'rgba(23, 33, 51, 0.88)',
                  border: `4px solid ${CHIP_COLORS[i % CHIP_COLORS.length]}`,
                  borderRadius: 999,
                  padding: '8px 30px 12px',
                  fontWeight: 800,
                  fontSize: 42,
                  lineHeight: 1.2,
                  whiteSpace: 'nowrap',
                }}
              >
                {keyword}
              </div>
            ))}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
