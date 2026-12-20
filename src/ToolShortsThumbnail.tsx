import type React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {useLoadFonts} from './fonts';
import {THEME} from './theme';
import {resolveCharacterAvatar, type ToolVideoProps} from './types';

const STROKE_STYLE: React.CSSProperties = {
  paintOrder: 'stroke fill',
  WebkitTextStroke: '18px #0A0C12',
  textShadow: '0 10px 28px rgba(0, 0, 0, 0.88)',
};

const SUB_STROKE_STYLE: React.CSSProperties = {
  paintOrder: 'stroke fill',
  WebkitTextStroke: '12px #0A0C12',
  textShadow: '0 6px 18px rgba(0, 0, 0, 0.85)',
};

function resolveShortsThumbCopy(props: ToolVideoProps): {
  headline: string;
  subtext: string;
} {
  const thumb = props.thumbnail;
  const opener = props.scenes.opener;
  const headline =
    thumb?.headline?.trim() || opener?.okConclusion?.trim() || props.scenes.hook.headline.trim();
  const subtext =
    thumb?.kicker?.trim() ||
    opener?.okSubtext?.trim() ||
    props.scenes.hook.subheadline?.trim() ||
    '';
  return {headline, subtext};
}

/**
 * 9:16 YouTube Shorts custom thumbnail (1080x1920).
 * Keeps tool name and headline centered so they stay legible both in
 * vertical 9:16 Shorts tabs and in 1:1 cropped channel/search previews.
 */
export const ToolShortsThumbnail: React.FC<ToolVideoProps> = (props) => {
  useLoadFonts();
  const {meta, thumbnail, characters} = props;
  const priceBadge = meta.isOss ? `OSS · ${meta.startingPrice}` : meta.startingPrice;
  const {headline, subtext} = resolveShortsThumbCopy(props);
  const badgeText = thumbnail?.badge ?? '白石＆高橋のツール解説';

  const leadSrc = staticFile(resolveCharacterAvatar(characters.lead, 'explain'));
  const juniorSrc = staticFile(resolveCharacterAvatar(characters.junior, 'sparkle'));

  // Scale toolName dynamically so longer names (e.g. "AWS Emulator") never overflow 1080px width
  const nameLen = meta.toolName.length;
  const toolNameSize = nameLen <= 8 ? 144 : nameLen <= 13 ? 116 : 94;
  const headlineSize = headline.length <= 14 ? 86 : headline.length <= 22 ? 74 : 64;

  return (
    <AbsoluteFill
      style={{
        fontFamily: THEME.fontFamily,
        background: `radial-gradient(circle at 50% 42%, rgba(245, 158, 11, 0.24) 0%, rgba(56, 189, 248, 0.12) 38%, ${THEME.bgDark} 72%, #08090D 100%)`,
        overflow: 'hidden',
      }}
    >
      {/* Subtle dot grid */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.07) 1.5px, transparent 1.5px)',
          backgroundSize: '36px 36px',
          opacity: 0.75,
        }}
      />

      {/* Diagonal light beam */}
      <div
        style={{
          position: 'absolute',
          top: -120,
          left: 140,
          width: 820,
          height: 2200,
          background:
            'linear-gradient(180deg, rgba(245, 158, 11, 0.14) 0%, rgba(56, 189, 248, 0.08) 60%, rgba(18, 19, 22, 0) 100%)',
          transform: 'rotate(12deg)',
          filter: 'blur(36px)',
        }}
      />

      {/* Top Amber-Cyan Accent Bar */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 14,
          background: `linear-gradient(90deg, ${THEME.accent} 0%, #FCD34D 52%, #38BDF8 100%)`,
          zIndex: 30,
        }}
      />

      {/* Main vertical stack */}
      <div
        style={{
          position: 'absolute',
          top: 86,
          left: 52,
          right: 52,
          bottom: 58,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          zIndex: 20,
        }}
      >
        {/* Top Badges Row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          <div style={{display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap'}}>
            <span
              style={{
                background: THEME.accent,
                color: '#111318',
                fontSize: 34,
                fontWeight: 900,
                padding: '10px 26px',
                borderRadius: 14,
                boxShadow: '0 8px 24px rgba(245, 158, 11, 0.35)',
              }}
            >
              {meta.category}
            </span>
            <span
              style={{
                background: 'rgba(16, 185, 129, 0.20)',
                border: `3px solid ${THEME.emerald}`,
                color: '#6EE7B7',
                fontFamily: THEME.monoFamily,
                fontSize: 32,
                fontWeight: 900,
                padding: '8px 22px',
                borderRadius: 14,
              }}
            >
              {priceBadge}
            </span>
          </div>
        </div>

        {/* Center Safe-Zone Hero Typography (visible even under 1:1 center crop) */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            gap: 28,
            padding: '20px 8px',
          }}
        >
          {/* Tool Name */}
          <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14}}>
            <div
              style={{
                fontSize: toolNameSize,
                fontWeight: 900,
                color: '#FFFFFF',
                lineHeight: 1.15,
                letterSpacing: '-0.03em',
                ...STROKE_STYLE,
              }}
            >
              {meta.toolName}
            </div>
            {meta.developer ? (
              <span
                style={{
                  fontSize: 32,
                  fontWeight: 800,
                  color: '#FCD34D',
                  background: 'rgba(245, 158, 11, 0.16)',
                  border: '2.5px solid rgba(245, 158, 11, 0.55)',
                  padding: '6px 24px',
                  borderRadius: 999,
                }}
              >
                {meta.developer}
              </span>
            ) : null}
          </div>

          {/* Killer Amber Headline */}
          <div
            style={{
              fontSize: headlineSize,
              fontWeight: 900,
              color: '#FBBF24',
              lineHeight: 1.18,
              letterSpacing: '-0.01em',
              textWrap: 'balance',
              whiteSpace: 'pre-line',
              ...STROKE_STYLE,
            }}
          >
            {headline}
          </div>

          {/* Subtext Banner */}
          {subtext ? (
            <div
              style={{
                background: 'rgba(18, 21, 29, 0.92)',
                border: `3px solid ${THEME.accent}`,
                borderRadius: 22,
                padding: '18px 32px',
                fontSize: 40,
                fontWeight: 900,
                color: '#F8FAFC',
                lineHeight: 1.32,
                textWrap: 'balance',
                boxShadow: '0 14px 36px rgba(0, 0, 0, 0.65)',
                ...SUB_STROKE_STYLE,
              }}
            >
              {subtext}
            </div>
          ) : null}
        </div>

        {/* Bottom Character Duo + Series Pill */}
        <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0}}>
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              gap: 24,
              width: '100%',
              height: 540,
            }}
          >
            <Img
              src={leadSrc}
              style={{
                height: 530,
                objectFit: 'contain',
                filter:
                  'drop-shadow(0 0 18px rgba(245, 158, 11, 0.25)) drop-shadow(0 20px 36px rgba(0, 0, 0, 0.85))',
              }}
            />
            <Img
              src={juniorSrc}
              style={{
                height: 530,
                objectFit: 'contain',
                filter:
                  'drop-shadow(0 0 18px rgba(56, 189, 248, 0.25)) drop-shadow(0 20px 36px rgba(0, 0, 0, 0.85))',
              }}
            />
          </div>

          <div
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 16,
              background: 'rgba(20, 23, 31, 0.96)',
              borderRight: `2.5px solid ${THEME.borderStrong}`,
              borderBottom: `2.5px solid ${THEME.borderStrong}`,
              borderLeft: `2.5px solid ${THEME.borderStrong}`,
              borderTop: `6px solid ${THEME.accent}`,
              borderRadius: 20,
              padding: '18px 32px',
              boxShadow: '0 12px 32px rgba(0, 0, 0, 0.7)',
            }}
          >
            <span
              style={{
                width: 14,
                height: 14,
                borderRadius: '50%',
                backgroundColor: THEME.accent,
              }}
            />
            <span
              style={{fontSize: 34, fontWeight: 900, color: '#F3F4F6', letterSpacing: '0.03em'}}
            >
              {badgeText}
            </span>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
