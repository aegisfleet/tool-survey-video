import type React from 'react';
import {
  interpolate,
  Loop,
  OffthreadVideo,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {THEME} from '../theme';
import type {VideoShowcaseSpec} from '../types';

export const VideoShowcaseCard: React.FC<{
  spec: VideoShowcaseSpec;
  activeLineIndex: number;
  startFrame?: number;
  compact?: boolean;
}> = ({spec, activeLineIndex, startFrame = 4, compact = false}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const clips = spec.clips ?? [];
  if (clips.length === 0) return null;

  let activeClipIdx = clips.findIndex(
    (c) => Array.isArray(c.lineIndices) && c.lineIndices.includes(activeLineIndex),
  );
  if (activeClipIdx < 0) activeClipIdx = 0;
  const activeClip = clips[activeClipIdx];

  const enter = spring({
    frame: Math.max(0, frame - startFrame),
    fps,
    config: {damping: 20, stiffness: 180, mass: 0.7},
  });
  const opacity = interpolate(enter, [0, 1], [0, 1]);
  const translateY = interpolate(enter, [0, 1], [16, 0]);

  const loopDurationFrames = Math.max(30, Math.round((activeClip.durationSec || 6) * fps));
  const videoSrc = /^https?:\/\//i.test(activeClip.src)
    ? activeClip.src
    : staticFile(activeClip.src.replace(/^\/+/, ''));
  const isPortrait = activeClip.orientation === 'portrait';

  if (compact) {
    return (
      <div
        style={{
          opacity,
          transform: `translateY(${translateY}px)`,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          backgroundColor: THEME.bgCard,
          borderTop: `4px solid ${THEME.accent}`,
          borderRight: `2px solid ${THEME.border}`,
          borderBottom: `2px solid ${THEME.border}`,
          borderLeft: `2px solid ${THEME.border}`,
          borderRadius: 22,
          padding: '18px 20px',
          boxShadow: '0 18px 42px rgba(0, 0, 0, 0.5)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div style={{display: 'flex', alignItems: 'center', gap: 10, minWidth: 0}}>
            <span
              style={{
                backgroundColor: THEME.accent,
                color: '#0B1120',
                fontWeight: 900,
                fontSize: 18,
                padding: '4px 12px',
                borderRadius: 999,
                flexShrink: 0,
                letterSpacing: '0.04em',
              }}
            >
              {activeClip.badge}
            </span>
            <span
              style={{
                color: THEME.textPrimary,
                fontWeight: 800,
                fontSize: 24,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {activeClip.title}
            </span>
          </div>
          <span
            style={{
              color: THEME.accentText,
              fontWeight: 800,
              fontSize: 18,
              flexShrink: 0,
            }}
          >
            {`${activeClipIdx + 1} / ${clips.length}`}
          </span>
        </div>

        <div
          style={{
            position: 'relative',
            width: '100%',
            height: 520,
            borderRadius: 16,
            overflow: 'hidden',
            backgroundColor: '#050811',
            border: `2px solid ${THEME.border}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              position: 'relative',
              width: isPortrait ? 292 : '100%',
              height: isPortrait ? '100%' : '100%',
              borderRadius: isPortrait ? 18 : 0,
              overflow: 'hidden',
              border: isPortrait ? `3px solid ${THEME.accent}` : 'none',
              backgroundColor: '#000',
            }}
          >
            <Sequence from={0} key={activeClip.src}>
              <Loop durationInFrames={loopDurationFrames}>
                <OffthreadVideo
                  src={videoSrc}
                  muted
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                  }}
                />
              </Loop>
            </Sequence>
          </div>
          <div
            style={{
              position: 'absolute',
              top: 12,
              right: 12,
              backgroundColor: 'rgba(15, 23, 42, 0.86)',
              border: `1px solid ${THEME.accent}`,
              color: THEME.accentText,
              fontSize: 16,
              fontWeight: 800,
              padding: '4px 12px',
              borderRadius: 999,
              letterSpacing: '0.06em',
            }}
          >
            REAL OUTPUT
          </div>
        </div>

        <div
          style={{
            color: THEME.textSecondary,
            fontSize: 22,
            fontWeight: 600,
            lineHeight: 1.4,
          }}
        >
          {activeClip.caption}
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        opacity,
        transform: `translateY(${translateY}px)`,
        display: 'grid',
        gridTemplateColumns: '1.38fr 0.62fr',
        gap: 24,
        alignItems: 'stretch',
        height: 516,
      }}
    >
      {/* Left: Real playing output monitor */}
      <div
        style={{
          position: 'relative',
          backgroundColor: '#050811',
          borderTop: `4px solid ${THEME.accent}`,
          borderRight: `2px solid ${THEME.border}`,
          borderBottom: `2px solid ${THEME.border}`,
          borderLeft: `2px solid ${THEME.border}`,
          borderRadius: 22,
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 22px 48px rgba(0, 0, 0, 0.55)',
          padding: isPortrait ? '14px 0' : 0,
        }}
      >
        <div
          style={{
            position: 'relative',
            width: isPortrait ? 276 : '100%',
            height: '100%',
            borderRadius: isPortrait ? 22 : 0,
            overflow: 'hidden',
            border: isPortrait ? `3px solid ${THEME.accent}` : 'none',
            backgroundColor: '#000',
            boxShadow: isPortrait ? '0 14px 36px rgba(0, 0, 0, 0.7)' : 'none',
          }}
        >
          <Sequence from={0} key={activeClip.src}>
            <Loop durationInFrames={loopDurationFrames}>
              <OffthreadVideo
                src={videoSrc}
                muted
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                }}
              />
            </Loop>
          </Sequence>
        </div>

        <div
          style={{
            position: 'absolute',
            top: 16,
            left: 18,
            backgroundColor: 'rgba(15, 23, 42, 0.88)',
            border: `1.5px solid ${THEME.accent}`,
            color: THEME.accentText,
            fontSize: 18,
            fontWeight: 800,
            padding: '5px 14px',
            borderRadius: 999,
            letterSpacing: '0.06em',
          }}
        >
          {`▶ REAL OUTPUT · ${activeClip.badge}`}
        </div>
      </div>

      {/* Right: Clip details + selector strip */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 14,
          backgroundColor: THEME.bgCard,
          border: `2px solid ${THEME.border}`,
          borderRadius: 22,
          padding: '22px 24px',
          boxShadow: '0 16px 36px rgba(0, 0, 0, 0.42)',
        }}
      >
        <div style={{display: 'flex', flexDirection: 'column', gap: 12}}>
          <div
            style={{
              display: 'inline-flex',
              alignSelf: 'flex-start',
              backgroundColor: THEME.accent,
              color: '#0B1120',
              fontSize: 18,
              fontWeight: 900,
              padding: '4px 12px',
              borderRadius: 999,
              letterSpacing: '0.04em',
            }}
          >
            {spec.title ?? '公式デモ実物'}
          </div>
          <div
            style={{
              color: THEME.textPrimary,
              fontSize: 30,
              fontWeight: 800,
              lineHeight: 1.28,
            }}
          >
            {activeClip.title}
          </div>
          <div
            style={{
              color: THEME.textSecondary,
              fontSize: 21,
              fontWeight: 500,
              lineHeight: 1.5,
            }}
          >
            {activeClip.caption}
          </div>
        </div>

        <div style={{display: 'flex', flexDirection: 'column', gap: 8}}>
          {clips.map((c, idx) => {
            const isActive = idx === activeClipIdx;
            return (
              <div
                key={c.src}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '8px 12px',
                  borderRadius: 12,
                  backgroundColor: isActive ? THEME.bgCardElevated : 'rgba(15, 23, 42, 0.4)',
                  borderLeft: `4px solid ${isActive ? THEME.accent : 'transparent'}`,
                  opacity: isActive ? 1 : 0.55,
                }}
              >
                <span
                  style={{
                    color: isActive ? THEME.accentText : THEME.textSecondary,
                    fontSize: 17,
                    fontWeight: 900,
                    minWidth: 28,
                  }}
                >
                  {`0${idx + 1}`}
                </span>
                <span
                  style={{
                    color: THEME.textPrimary,
                    fontSize: 18,
                    fontWeight: isActive ? 800 : 600,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {c.title}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
