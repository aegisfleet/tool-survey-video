import type React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {useLoadFonts} from './fonts';
import type {TrendingDailyProps} from './TrendingDailyVideo';
import {THEME} from './theme';

export type TrendingThumbnailProps = TrendingDailyProps & {
  /** Short keywords shown as chips (2-3). Falls back to the summary topic names. */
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

/**
 * 1280x720 thumbnail for the trending daily series.
 * Same canvas gradient / coral x teal palette / M PLUS Rounded 1c as TrendingDailyVideo.
 */
export const TrendingThumbnail: React.FC<TrendingThumbnailProps> = (props) => {
  useLoadFonts();
  const keywords = deriveKeywords(props);
  const leadAvatar = props.characters.lead.avatars?.playful ?? props.characters.lead.avatar;
  const juniorAvatar = props.characters.junior.avatars?.normal ?? props.characters.junior.avatar;

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(820px 480px at 14% 0%, rgba(255, 107, 74, 0.24), transparent 60%), radial-gradient(760px 450px at 90% 10%, rgba(20, 184, 166, 0.20), transparent 60%), linear-gradient(180deg, ${THEME.bgDark} 0%, ${THEME.bgDeep} 100%)`,
        fontFamily: "'M PLUS Rounded 1c', sans-serif",
        color: THEME.textPrimary,
        overflow: 'hidden',
      }}
    >
      {/* Characters (right side; keep clear of the bottom-right duration badge) */}
      <Img
        src={staticFile(leadAvatar)}
        style={{
          position: 'absolute',
          right: 36,
          bottom: 64,
          width: 470,
          height: 470,
          objectFit: 'contain',
        }}
      />
      <Img
        src={staticFile(juniorAvatar)}
        style={{
          position: 'absolute',
          right: 392,
          bottom: 40,
          width: 300,
          height: 300,
          objectFit: 'contain',
        }}
      />

      {/* Text block (left) */}
      <div
        style={{
          position: 'absolute',
          left: 56,
          top: 44,
          width: 660,
          display: 'flex',
          flexDirection: 'column',
          gap: 26,
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 20}}>
          <div
            style={{
              background: CORAL,
              color: '#FFFFFF',
              fontWeight: 800,
              fontSize: 64,
              lineHeight: 1,
              padding: '14px 30px 18px',
              borderRadius: 24,
              letterSpacing: 1,
            }}
          >
            {shortDate(props.date, props.dateLabel)}
          </div>
          <div style={{color: TEAL, fontWeight: 800, fontSize: 34, letterSpacing: 3}}>
            AI開発ダイジェスト
          </div>
        </div>

        <div
          style={{
            fontWeight: 800,
            fontSize: 96,
            lineHeight: 1.14,
            letterSpacing: 1,
            textShadow: '0 6px 24px rgba(0,0,0,0.55)',
          }}
        >
          {props.title}
        </div>

        <div style={{display: 'flex', flexDirection: 'column', gap: 16, marginTop: 6}}>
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
      </div>
    </AbsoluteFill>
  );
};
