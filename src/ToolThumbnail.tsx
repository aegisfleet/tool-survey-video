import type React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {useLoadFonts} from './fonts';
import {THEME} from './theme';
import type {ToolVideoProps} from './types';

const STROKE_STYLE: React.CSSProperties = {
  paintOrder: 'stroke fill',
  WebkitTextStroke: '18px #0A0C12',
  textShadow: '0 10px 28px rgba(0, 0, 0, 0.85)',
};

const SUB_STROKE_STYLE: React.CSSProperties = {
  paintOrder: 'stroke fill',
  WebkitTextStroke: '12px #0A0C12',
  textShadow: '0 6px 18px rgba(0, 0, 0, 0.85)',
};

/**
 * Derive a punchy mobile-readable kicker + headline from scenes.hook.headline
 * when explicit thumbnail overrides are not provided.
 */
function resolveCopy(props: ToolVideoProps): {kicker: string; headline: string} {
  const thumb = props.thumbnail;
  if (thumb?.headline) {
    return {
      kicker: thumb.kicker ?? '',
      headline: thumb.headline,
    };
  }
  const raw = (props.scenes.hook.headline || '').trim();
  const quoteMatch = raw.match(/^(.+?の)(『.+?』.+)$/);
  if (quoteMatch) {
    return {
      kicker: thumb?.kicker ?? quoteMatch[1],
      headline: quoteMatch[2],
    };
  }
  return {
    kicker: thumb?.kicker ?? props.meta.category,
    headline: raw.length > 22 ? `${raw.slice(0, 21)}…` : raw,
  };
}

export const ToolThumbnail: React.FC<ToolVideoProps> = (props) => {
  useLoadFonts();
  const {meta, thumbnail} = props;
  const variant = thumbnail?.variant ?? 'duo-desk';
  const priceBadge = meta.isOss ? `OSS · ${meta.startingPrice}` : meta.startingPrice;
  const {kicker, headline} = resolveCopy(props);
  const badgeText = thumbnail?.badge ?? '白石＆高橋のツール解説';

  if (variant === 'duo-desk') {
    const artwork = thumbnail?.artwork ?? 'thumbnails/duo-desk-ideas.png';
    return (
      <AbsoluteFill
        style={{
          fontFamily: THEME.fontFamily,
          background: `radial-gradient(circle at 72% 54%, rgba(245, 158, 11, 0.24) 0%, rgba(56, 189, 248, 0.10) 34%, ${THEME.bgDark} 68%, #090A0E 100%)`,
          overflow: 'hidden',
        }}
      >
        {/* Subtle technical dot grid */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.06) 1.5px, transparent 1.5px)',
            backgroundSize: '36px 36px',
            opacity: 0.7,
          }}
        />

        {/* Diagonal accent beam behind characters */}
        <div
          style={{
            position: 'absolute',
            top: -120,
            right: 120,
            width: 820,
            height: 1400,
            background:
              'linear-gradient(180deg, rgba(245, 158, 11, 0.16) 0%, rgba(56, 189, 248, 0.08) 100%)',
            transform: 'rotate(14deg)',
            filter: 'blur(32px)',
          }}
        />

        {/* Top Amber Accent Bar */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 10,
            background: `linear-gradient(90deg, ${THEME.accent} 0%, #FCD34D 55%, #38BDF8 100%)`,
            zIndex: 30,
          }}
        />

        {/* Right Hero Artwork: Duo at Desk */}
        <Img
          src={staticFile(artwork)}
          style={{
            position: 'absolute',
            right: 16,
            bottom: -14,
            height: 940,
            maxWidth: 1180,
            objectFit: 'contain',
            objectPosition: 'bottom right',
            filter:
              'drop-shadow(0 0 18px rgba(255, 255, 255, 0.18)) drop-shadow(0 24px 48px rgba(0, 0, 0, 0.85))',
            zIndex: 10,
          }}
        />

        {/* Left Side Subtle Scrim for Razor-Sharp Copy Contrast */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: 0,
            width: 980,
            background:
              'linear-gradient(90deg, rgba(12, 14, 19, 0.94) 0%, rgba(12, 14, 19, 0.78) 68%, rgba(12, 14, 19, 0) 100%)',
            zIndex: 12,
          }}
        />

        {/* Left High-Impact Typography Stack */}
        <div
          style={{
            position: 'absolute',
            top: 64,
            bottom: 64,
            left: 68,
            width: 780,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            zIndex: 20,
          }}
        >
          {/* Top Badges */}
          <div style={{display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap'}}>
            <span
              style={{
                background: THEME.accent,
                color: '#111318',
                fontSize: 34,
                fontWeight: 900,
                padding: '10px 26px',
                borderRadius: 12,
                boxShadow: '0 8px 24px rgba(245, 158, 11, 0.35)',
              }}
            >
              {meta.category}
            </span>
            <span
              style={{
                background: 'rgba(16, 185, 129, 0.18)',
                border: `3px solid ${THEME.emerald}`,
                color: '#6EE7B7',
                fontFamily: THEME.monoFamily,
                fontSize: 34,
                fontWeight: 900,
                padding: '8px 24px',
                borderRadius: 12,
              }}
            >
              {priceBadge}
            </span>
          </div>

          {/* Tool Name + Killer Hook */}
          <div style={{display: 'flex', flexDirection: 'column', gap: 20}}>
            <div
              style={{display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 10}}
            >
              <div
                style={{
                  fontSize: 156,
                  fontWeight: 900,
                  color: '#FFFFFF',
                  lineHeight: 0.98,
                  letterSpacing: '-0.03em',
                  ...STROKE_STYLE,
                }}
              >
                {meta.toolName}
              </div>
              {meta.toolReading && meta.toolReading !== meta.toolName ? (
                <span
                  style={{
                    fontSize: 36,
                    fontWeight: 800,
                    color: '#FCD34D',
                    background: 'rgba(245, 158, 11, 0.16)',
                    border: '2px solid rgba(245, 158, 11, 0.5)',
                    padding: '6px 18px',
                    borderRadius: 10,
                  }}
                >
                  {meta.toolReading}
                </span>
              ) : null}
            </div>

            {kicker ? (
              <div
                style={{
                  fontSize: 56,
                  fontWeight: 900,
                  color: '#F1F5F9',
                  lineHeight: 1.15,
                  ...SUB_STROKE_STYLE,
                }}
              >
                {kicker}
              </div>
            ) : null}

            <div
              style={{
                fontSize: 82,
                fontWeight: 900,
                color: '#FBBF24',
                lineHeight: 1.14,
                letterSpacing: '-0.01em',
                textWrap: 'balance',
                ...STROKE_STYLE,
              }}
            >
              {headline}
            </div>
          </div>

          {/* Bottom-Left Series Pill (far from YouTube bottom-right timestamp) */}
          <div style={{display: 'flex', alignItems: 'center'}}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 14,
                background: 'rgba(24, 27, 36, 0.92)',
                borderTop: `2px solid ${THEME.borderStrong}`,
                borderRight: `2px solid ${THEME.borderStrong}`,
                borderBottom: `2px solid ${THEME.borderStrong}`,
                borderLeft: `8px solid ${THEME.accent}`,
                borderRadius: 14,
                padding: '14px 28px',
                fontSize: 32,
                fontWeight: 800,
                color: '#E2E8F0',
                boxShadow: '0 12px 30px rgba(0, 0, 0, 0.6)',
              }}
            >
              <span
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: '50%',
                  background: THEME.accent,
                  boxShadow: `0 0 12px ${THEME.accent}`,
                }}
              />
              {badgeText}
            </div>
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  // Default Variant: 'duo-split' (Pointing Shiraishi & Thinking Takahashi Front-and-Center)
  const artwork = thumbnail?.artwork ?? 'thumbnails/duo-point-think.png';
  return (
    <AbsoluteFill
      style={{
        fontFamily: THEME.fontFamily,
        background: `radial-gradient(circle at 24% 62%, rgba(245, 158, 11, 0.28) 0%, transparent 45%), radial-gradient(circle at 78% 62%, rgba(56, 189, 248, 0.22) 0%, transparent 45%), linear-gradient(180deg, #101218 0%, #161922 52%, #0B0D12 100%)`,
        overflow: 'hidden',
      }}
    >
      {/* Subtle technical grid */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.065) 1.5px, transparent 1.5px)',
          backgroundSize: '36px 36px',
          opacity: 0.75,
        }}
      />

      {/* Top Amber Accent Bar */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 10,
          background: `linear-gradient(90deg, ${THEME.accent} 0%, #FCD34D 50%, #38BDF8 100%)`,
          zIndex: 30,
        }}
      />

      {/* Top Header: Category + Price Badges + Giant Tool Name */}
      <div
        style={{
          position: 'absolute',
          top: 32,
          left: 56,
          right: 56,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10,
          zIndex: 18,
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 16}}>
          <span
            style={{
              background: THEME.accent,
              color: '#111318',
              fontSize: 34,
              fontWeight: 900,
              padding: '8px 26px',
              borderRadius: 12,
              boxShadow: '0 8px 24px rgba(245, 158, 11, 0.4)',
            }}
          >
            {meta.category}
          </span>
          <span
            style={{
              background: 'rgba(16, 185, 129, 0.2)',
              border: `3px solid ${THEME.emerald}`,
              color: '#6EE7B7',
              fontFamily: THEME.monoFamily,
              fontSize: 34,
              fontWeight: 900,
              padding: '6px 24px',
              borderRadius: 12,
            }}
          >
            {priceBadge}
          </span>
          <span
            style={{
              background: 'rgba(24, 27, 36, 0.88)',
              border: `2px solid ${THEME.borderStrong}`,
              color: '#E2E8F0',
              fontSize: 30,
              fontWeight: 800,
              padding: '8px 22px',
              borderRadius: 12,
            }}
          >
            {badgeText}
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'center',
            gap: 24,
          }}
        >
          <div
            style={{
              fontSize: 164,
              fontWeight: 900,
              color: '#FFFFFF',
              lineHeight: 1.15,
              letterSpacing: '-0.03em',
              ...STROKE_STYLE,
            }}
          >
            {meta.toolName}
          </div>
          {meta.toolReading && meta.toolReading !== meta.toolName ? (
            <div
              style={{
                fontSize: 44,
                fontWeight: 900,
                color: '#FCD34D',
                ...SUB_STROKE_STYLE,
              }}
            >
              （{meta.toolReading}）
            </div>
          ) : null}
        </div>
      </div>

      {/* Front-and-Center Hero Characters (Pointing Shiraishi + Thinking Takahashi) */}
      <Img
        src={staticFile(artwork)}
        style={{
          position: 'absolute',
          left: '50%',
          bottom: -46,
          transform: 'translateX(-50%)',
          width: 1720,
          height: 860,
          objectFit: 'contain',
          objectPosition: 'bottom center',
          filter:
            'drop-shadow(0 0 22px rgba(255, 255, 255, 0.14)) drop-shadow(0 24px 50px rgba(0, 0, 0, 0.9))',
          zIndex: 10,
        }}
      />

      {/* Bottom Foreground Gradient Scrim (keeps faces & pointing hand 100% clear) */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 360,
          background:
            'linear-gradient(180deg, rgba(10, 12, 18, 0) 0%, rgba(10, 12, 18, 0.72) 45%, rgba(10, 12, 18, 0.96) 100%)',
          zIndex: 15,
        }}
      />

      {/* Bottom High-Impact Killer Catchcopy Band */}
      <div
        style={{
          position: 'absolute',
          left: 80,
          right: 80,
          bottom: 36,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 8,
          zIndex: 25,
        }}
      >
        {kicker ? (
          <div
            style={{
              background: '#111318',
              border: `3px solid ${THEME.accent}`,
              color: '#FDE68A',
              fontSize: 42,
              fontWeight: 900,
              padding: '6px 32px',
              borderRadius: 999,
              boxShadow: '0 10px 28px rgba(0, 0, 0, 0.75)',
            }}
          >
            {kicker}
          </div>
        ) : null}

        <div
          style={{
            fontSize: 94,
            fontWeight: 900,
            color: '#FBBF24',
            lineHeight: 1.1,
            letterSpacing: '-0.02em',
            textWrap: 'balance',
            ...STROKE_STYLE,
          }}
        >
          {headline}
        </div>
      </div>
    </AbsoluteFill>
  );
};
