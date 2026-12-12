import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {SE_OUTRO, resolveSeSrc} from '../se';
import {THEME} from '../theme';
import {ToolVideoProps, resolveCharacterAvatar} from '../types';
import {OmniClipLayer} from './OmniClipLayer';

const PARTICLES = [
  {x: 160, y: 880, r: 10, speed: 1.4, color: '#22D3EE'},
  {x: 340, y: 740, r: 16, speed: 1.0, color: '#6366F1'},
  {x: 560, y: 920, r: 8, speed: 1.7, color: '#34D399'},
  {x: 780, y: 820, r: 14, speed: 1.2, color: '#22D3EE'},
  {x: 1020, y: 950, r: 12, speed: 1.5, color: '#818CF8'},
  {x: 1260, y: 860, r: 18, speed: 0.9, color: '#34D399'},
  {x: 1480, y: 900, r: 10, speed: 1.6, color: '#22D3EE'},
  {x: 1720, y: 780, r: 15, speed: 1.1, color: '#6366F1'},
];

export const EndingOutroSlide: React.FC<{props: ToolVideoProps}> = ({props}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const ending = props.scenes.ending;
  if (!ending) return null;

  const enter = spring({
    frame,
    fps,
    config: {damping: 16, stiffness: 150},
    durationInFrames: 22,
  });

  const fadeOut = interpolate(
    frame,
    [Math.max(0, durationInFrames - 18), durationInFrames],
    [1, 0],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );

  const pulse = interpolate(Math.sin(frame * 0.16), [-1, 1], [0.97, 1.03]);

  return (
    <AbsoluteFill style={{backgroundColor: '#070B16', overflow: 'hidden', opacity: fadeOut}}>
      <OmniClipLayer videoSrc={ending.omniVideo} accent={THEME.indigo} dimOpacity={0.5} />

      <Sequence from={4} durationInFrames={36}>
        <Audio src={resolveSeSrc(props.audio.se?.outro, SE_OUTRO)} volume={0.42} />
      </Sequence>

      {/* Upward-drifting bokeh particles */}
      <svg
        width="1920"
        height="1080"
        viewBox="0 0 1920 1080"
        style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}
      >
        {PARTICLES.map((p, i) => {
          const cy = ((p.y - frame * p.speed * 2.2) % 1160 + 1160) % 1160 - 40;
          return (
            <g key={i}>
              <circle cx={p.x} cy={cy} r={p.r * 2.4} fill={p.color} opacity={0.12} />
              <circle cx={p.x} cy={cy} r={p.r} fill={p.color} opacity={0.45} />
            </g>
          );
        })}
      </svg>

      {/* Corner characters framing the end screen */}
      <Img
        src={staticFile(resolveCharacterAvatar(props.characters.lead, 'playful'))}
        style={{
          position: 'absolute',
          left: 24,
          bottom: -18,
          height: 500,
          objectFit: 'contain',
          transform: `translateY(${interpolate(enter, [0, 1], [60, 0])}px)`,
          opacity: interpolate(enter, [0, 1], [0, 0.96]),
          filter: 'drop-shadow(0 0 24px rgba(99, 102, 241, 0.5))',
        }}
      />
      <Img
        src={staticFile(resolveCharacterAvatar(props.characters.junior, 'sparkle'))}
        style={{
          position: 'absolute',
          right: 24,
          bottom: -18,
          height: 500,
          objectFit: 'contain',
          transform: `translateY(${interpolate(enter, [0, 1], [60, 0])}px)`,
          opacity: interpolate(enter, [0, 1], [0, 0.96]),
          filter: 'drop-shadow(0 0 24px rgba(14, 165, 233, 0.5))',
        }}
      />

      {/* Main End-Screen Content */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '60px 260px 90px',
          gap: 32,
          transform: `translateY(${interpolate(enter, [0, 1], [28, 0])}px)`,
          opacity: interpolate(enter, [0, 1], [0, 1]),
        }}
      >
        <div style={{textAlign: 'center'}}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 14,
              background: 'rgba(99, 102, 241, 0.22)',
              border: `2px solid ${THEME.cyan}`,
              borderRadius: 999,
              padding: '8px 28px',
              marginBottom: 16,
            }}
          >
            <span style={{color: THEME.cyan, fontSize: 26, fontWeight: 900, letterSpacing: '0.08em'}}>
              THANKS FOR WATCHING
            </span>
            <span style={{color: '#E2E8F0', fontSize: 26, fontWeight: 800}}>
              • {props.meta.toolName}
            </span>
          </div>
          <div
            style={{
              fontSize: 64,
              fontWeight: 900,
              color: '#FFFFFF',
              lineHeight: 1.18,
              textShadow: '0 6px 28px rgba(0,0,0,0.55)',
            }}
          >
            {ending.heading}
          </div>
          {ending.subheading ? (
            <div style={{fontSize: 30, fontWeight: 700, color: THEME.textSecondary, marginTop: 10}}>
              {ending.subheading}
            </div>
          ) : null}
        </div>

        {/* Two balanced End-Screen cards */}
        <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 30, width: '100%'}}>
          {/* Left: YouTube Next Video End-Screen Slot */}
          <div
            style={{
              background: 'rgba(15, 23, 42, 0.78)',
              border: '3px dashed rgba(34, 211, 238, 0.55)',
              borderRadius: 24,
              height: 310,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 16,
              padding: 28,
            }}
          >
            <div
              style={{
                width: 82,
                height: 82,
                borderRadius: 999,
                background: 'rgba(34, 211, 238, 0.18)',
                border: `2.5px solid ${THEME.cyan}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 38,
                color: '#67E8F9',
                paddingLeft: 6,
              }}
            >
              ▶
            </div>
            <div style={{fontSize: 30, fontWeight: 800, color: '#FFFFFF', textAlign: 'center'}}>
              {ending.nextVideoLabel ?? 'おすすめ動画はこちら'}
            </div>
          </div>

          {/* Right: Report & Channel CTA Card */}
          <div
            style={{
              background: THEME.bgCard,
              border: `2.5px solid ${THEME.borderStrong}`,
              borderRadius: 24,
              height: 310,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 18,
              padding: '28px 32px',
              textAlign: 'center',
              boxShadow: '0 20px 50px rgba(0,0,0,0.45)',
            }}
          >
            <div style={{fontSize: 24, fontWeight: 800, color: THEME.cyan, letterSpacing: '0.06em'}}>
              FULL SURVEY REPORT
            </div>
            <div style={{fontSize: 32, fontWeight: 900, color: '#FFFFFF', lineHeight: 1.3}}>
              {ending.reportTitle ?? '比較表・導入コマンドは概要欄へ'}
            </div>
            {ending.reportUrlLabel ? (
              <div
                style={{
                  fontFamily: THEME.monoFamily,
                  fontSize: 22,
                  fontWeight: 700,
                  color: '#A7F3D0',
                  background: 'rgba(16, 185, 129, 0.14)',
                  border: `1.5px solid ${THEME.emerald}`,
                  padding: '6px 18px',
                  borderRadius: 10,
                }}
              >
                {ending.reportUrlLabel}
              </div>
            ) : null}
          </div>
        </div>

        {/* Glowing Subscribe & Like Pill */}
        <div
          style={{
            transform: `scale(${pulse})`,
            background: `linear-gradient(135deg, ${THEME.indigo} 0%, ${THEME.cyan} 100%)`,
            color: '#FFFFFF',
            fontSize: 34,
            fontWeight: 900,
            padding: '16px 48px',
            borderRadius: 999,
            boxShadow: '0 12px 38px rgba(99, 102, 241, 0.55)',
            letterSpacing: '0.03em',
          }}
        >
          {ending.subscribeLabel ?? 'チャンネル登録 & 高評価で応援よろしくお願いします！'}
        </div>
      </div>
    </AbsoluteFill>
  );
};
