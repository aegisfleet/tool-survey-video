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

function getToolNameFontSize(name: string): number {
  const len = [...name].length;
  if (len <= 8) return 120;
  if (len <= 13) return 92;
  if (len <= 18) return 72;
  return 58;
}

function getShowcaseHeadlineFontSize(headline: string): number {
  const len = [...headline].length;
  if (len <= 9) return 124;
  if (len <= 13) return 106;
  if (len <= 18) return 90;
  return 76;
}

export const ToolThumbnail: React.FC<ToolVideoProps> = (props) => {
  useLoadFonts();
  const {meta, thumbnail, scenes} = props;
  const variant = thumbnail?.variant ?? 'showcase';
  const priceBadge = meta.isOss ? `OSS · ${meta.startingPrice}` : meta.startingPrice;
  const {kicker, headline} = resolveCopy(props);
  const badgeText = thumbnail?.badge ?? '白石＆高橋のツール解説';

  if (variant === 'showcase') {
    const heroImage =
      thumbnail?.visual ??
      scenes.features?.uiSpotlight?.src ??
      scenes.features?.illustration ??
      scenes.hook?.illustration;
    const codePreview = scenes.features?.codePreview;
    const quickCommands = (scenes.quickstart?.commands ?? []).slice(0, 4);
    const accentTag = thumbnail?.accentTag ?? (meta.isOss ? '無料 OSS' : meta.startingPrice);
    const showCharacter = thumbnail?.character !== 'none';
    const characterSrc =
      thumbnail?.character && thumbnail.character !== 'none'
        ? thumbnail.character
        : 'characters/boss-explain.png';
    const explicitKicker = thumbnail?.kicker ?? '';
    const windowTitle = codePreview?.filename ?? `${meta.toolName} — Live Preview`;

    return (
      <AbsoluteFill
        style={{
          fontFamily: THEME.fontFamily,
          background: `radial-gradient(circle at 22% 24%, rgba(245, 158, 11, 0.22) 0%, transparent 48%), radial-gradient(circle at 82% 72%, rgba(56, 189, 248, 0.20) 0%, transparent 52%), linear-gradient(135deg, #090B10 0%, #111520 55%, #080A0F 100%)`,
          overflow: 'hidden',
        }}
      >
        {/* Subtle technical dot grid */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.065) 1.5px, transparent 1.5px)',
            backgroundSize: '36px 36px',
            opacity: 0.75,
          }}
        />

        {/* Top Series Identity Accent Bar */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 12,
            background: `linear-gradient(90deg, ${THEME.accent} 0%, #FCD34D 52%, #38BDF8 100%)`,
            zIndex: 30,
          }}
        />

        {/* Left Column: Element 1 (Tool Name + Logo) & Element 2 (Giant Benefit Headline) */}
        <div
          style={{
            position: 'absolute',
            top: 64,
            bottom: 52,
            left: 64,
            width: 820,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            zIndex: 20,
          }}
        >
          {/* Tool Identity Block */}
          <div style={{display: 'flex', flexDirection: 'column', gap: 18}}>
            <div style={{display: 'flex', alignItems: 'center', gap: 18}}>
              {thumbnail?.logo ? (
                <div
                  style={{
                    width: 84,
                    height: 84,
                    borderRadius: 20,
                    background: 'rgba(255, 255, 255, 0.08)',
                    border: '2px solid rgba(255, 255, 255, 0.18)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 10,
                    flexShrink: 0,
                  }}
                >
                  <Img
                    src={staticFile(thumbnail.logo)}
                    style={{width: '100%', height: '100%', objectFit: 'contain'}}
                  />
                </div>
              ) : null}

              <div
                style={{
                  fontSize: getToolNameFontSize(meta.toolName),
                  fontWeight: 900,
                  color: '#FFFFFF',
                  lineHeight: 1.02,
                  letterSpacing: '-0.03em',
                  ...STROKE_STYLE,
                }}
              >
                {meta.toolName}
              </div>
            </div>

            {accentTag ? (
              <div style={{display: 'flex', alignItems: 'center'}}>
                <span
                  style={{
                    background: 'rgba(16, 185, 129, 0.2)',
                    border: `3px solid ${THEME.emerald}`,
                    color: '#6EE7B7',
                    fontSize: 34,
                    fontWeight: 900,
                    padding: '6px 24px',
                    borderRadius: 12,
                    letterSpacing: '0.02em',
                  }}
                >
                  {accentTag}
                </span>
              </div>
            ) : null}
          </div>

          {/* Giant 1-Line / 2-Line Result Headline */}
          <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
            {explicitKicker ? (
              <div
                style={{
                  fontSize: 48,
                  fontWeight: 900,
                  color: '#E2E8F0',
                  lineHeight: 1.15,
                  ...SUB_STROKE_STYLE,
                }}
              >
                {explicitKicker}
              </div>
            ) : null}

            <div
              style={{
                fontSize: getShowcaseHeadlineFontSize(headline),
                fontWeight: 900,
                color: '#FBBF24',
                lineHeight: 1.12,
                letterSpacing: '-0.02em',
                whiteSpace: 'pre-line',
                textWrap: 'balance',
                ...STROKE_STYLE,
              }}
            >
              {headline}
            </div>
          </div>

          {/* Bottom-Left Compact Character Stamp (safe from YouTube bottom-right timestamp) */}
          <div style={{display: 'flex', alignItems: 'center', gap: 20}}>
            {showCharacter ? (
              <div
                style={{
                  width: 132,
                  height: 132,
                  borderRadius: '50%',
                  overflow: 'hidden',
                  border: `4px solid ${THEME.accent}`,
                  background:
                    'radial-gradient(circle at 50% 35%, rgba(245, 158, 11, 0.28) 0%, #141824 78%)',
                  boxShadow: '0 10px 28px rgba(0, 0, 0, 0.65)',
                  flexShrink: 0,
                }}
              >
                <Img
                  src={staticFile(characterSrc)}
                  style={{
                    width: '100%',
                    height: '128%',
                    objectFit: 'cover',
                    objectPosition: 'top center',
                  }}
                />
              </div>
            ) : null}

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 12,
                background: 'rgba(20, 24, 34, 0.9)',
                border: `2px solid ${THEME.borderStrong}`,
                borderLeft: `8px solid ${THEME.accent}`,
                borderRadius: 14,
                padding: '12px 24px',
                fontSize: 30,
                fontWeight: 800,
                color: '#E2E8F0',
              }}
            >
              {thumbnail?.badge ?? '@pochitools'}
            </div>
          </div>
        </div>

        {/* Right Hero Area: Element 3 (Actual UI Screenshot, Code Preview, or Tool Visual) */}
        <div
          style={{
            position: 'absolute',
            top: 64,
            right: 56,
            bottom: 64,
            width: 944,
            borderRadius: 28,
            background: '#0F131C',
            border: '3px solid rgba(245, 158, 11, 0.45)',
            boxShadow: '0 28px 70px rgba(0, 0, 0, 0.78), 0 0 42px rgba(56, 189, 248, 0.16)',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            zIndex: 15,
          }}
        >
          {/* Window Chrome Bar */}
          <div
            style={{
              height: 54,
              background: '#161B26',
              borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
              padding: '0 22px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexShrink: 0,
            }}
          >
            <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
              <span style={{width: 14, height: 14, borderRadius: '50%', background: '#F87171'}} />
              <span style={{width: 14, height: 14, borderRadius: '50%', background: '#FBBF24'}} />
              <span style={{width: 14, height: 14, borderRadius: '50%', background: '#34D399'}} />
            </div>
            <div
              style={{
                fontFamily: THEME.monoFamily,
                fontSize: 22,
                fontWeight: 700,
                color: '#94A3B8',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                maxWidth: 680,
              }}
            >
              {windowTitle}
            </div>
            <div style={{width: 48}} />
          </div>

          {/* Hero Visual Content */}
          {heroImage && !thumbnail?.visual && codePreview ? (
            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                padding: 30,
                gap: 20,
                background: 'linear-gradient(180deg, #0D1119 0%, #121826 100%)',
              }}
            >
              <div
                style={{
                  position: 'relative',
                  flex: 1,
                  borderRadius: 18,
                  overflow: 'hidden',
                  border: '2px solid rgba(255, 255, 255, 0.12)',
                }}
              >
                <Img
                  src={staticFile(heroImage)}
                  style={{width: '100%', height: '100%', objectFit: 'cover'}}
                />
              </div>
              <div
                style={{
                  background: 'rgba(15, 23, 42, 0.92)',
                  border: '2px solid rgba(56, 189, 248, 0.45)',
                  borderRadius: 16,
                  padding: '18px 24px',
                  fontFamily: THEME.monoFamily,
                  fontSize: 28,
                  fontWeight: 700,
                  color: '#E2E8F0',
                  lineHeight: 1.45,
                }}
              >
                {codePreview.codeLines.slice(0, 3).map((line, i) => (
                  <div
                    key={`${i}-${line}`}
                    style={{
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      color: i === 0 ? '#38BDF8' : '#E2E8F0',
                    }}
                  >
                    {line}
                  </div>
                ))}
              </div>
            </div>
          ) : heroImage ? (
            <div
              style={{
                flex: 1,
                position: 'relative',
                background: '#0B0E15',
                overflow: 'hidden',
              }}
            >
              <Img
                src={staticFile(heroImage)}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                }}
              />
            </div>
          ) : codePreview ? (
            <div
              style={{
                flex: 1,
                padding: 36,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                background: 'linear-gradient(180deg, #0C1018 0%, #131926 100%)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                  fontFamily: THEME.monoFamily,
                  fontSize: 30,
                  fontWeight: 700,
                  lineHeight: 1.4,
                }}
              >
                {codePreview.codeLines.slice(0, 6).map((line, i) => (
                  <div
                    key={`${i}-${line}`}
                    style={{
                      color:
                        line.trim().startsWith('#') || line.trim().startsWith('//')
                          ? '#64748B'
                          : i % 2 === 0
                            ? '#38BDF8'
                            : '#F8FAFC',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {line}
                  </div>
                ))}
              </div>
              <div
                style={{
                  background: 'rgba(245, 158, 11, 0.14)',
                  border: `2px solid ${THEME.accent}`,
                  borderRadius: 18,
                  padding: '22px 28px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{fontSize: 24, fontWeight: 800, color: '#FCD34D'}}>
                  {codePreview.previewTitle}
                </div>
                <div style={{fontSize: 40, fontWeight: 900, color: '#FFFFFF', lineHeight: 1.18}}>
                  {codePreview.previewHeadline}
                </div>
              </div>
            </div>
          ) : (
            <div
              style={{
                flex: 1,
                padding: 40,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: 22,
                background: 'linear-gradient(180deg, #0C1018 0%, #131926 100%)',
                fontFamily: THEME.monoFamily,
              }}
            >
              {quickCommands.map((cmd, i) => (
                <div
                  key={`${i}-${cmd}`}
                  style={{
                    background: 'rgba(30, 41, 59, 0.72)',
                    border: '2px solid rgba(56, 189, 248, 0.32)',
                    borderRadius: 16,
                    padding: '20px 26px',
                    fontSize: 30,
                    fontWeight: 700,
                    color: '#E2E8F0',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <span style={{color: '#34D399', marginRight: 14}}>$</span>
                  {cmd}
                </div>
              ))}
            </div>
          )}
        </div>
      </AbsoluteFill>
    );
  }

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
                border: `2px solid ${THEME.borderStrong}`,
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

  // Legacy Variant: 'duo-split' (Pointing Shiraishi & Thinking Takahashi Front-and-Center)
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
              lineHeight: 1.0,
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
