import type React from 'react';
import {
  AbsoluteFill,
  Audio,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {getSeDefaultVolume, getSeDurationFrames, getSeSource} from '../se';
import {resolveThemeAccent, THEME} from '../theme';
import {resolveCharacterAvatar, type ToolVideoProps} from '../types';
import {EndCard3DBackdrop} from './EndCard3DBackdrop';
import {PlayIcon} from './Icons';
import {Live2DAvatar} from './Live2DAvatar';
import {OmniClipLayer} from './OmniClipLayer';

const PARTICLES = [
  {x: 180, y: 880, r: 6, speed: 1.3, color: '#F59E0B'},
  {x: 380, y: 740, r: 9, speed: 0.9, color: '#71717A'},
  {x: 620, y: 920, r: 5, speed: 1.5, color: '#F59E0B'},
  {x: 840, y: 820, r: 8, speed: 1.1, color: '#A1A1AA'},
  {x: 1120, y: 950, r: 7, speed: 1.4, color: '#F59E0B'},
  {x: 1380, y: 860, r: 9, speed: 0.9, color: '#71717A'},
  {x: 1620, y: 780, r: 6, speed: 1.2, color: '#F59E0B'},
];

export const EndingOutroSlide: React.FC<{props: ToolVideoProps}> = ({props}) => {
  const frame = useCurrentFrame();
  const {fps, width, height, durationInFrames} = useVideoConfig();
  const ending = props.scenes.ending;
  if (!ending) return null;
  const palette = resolveThemeAccent(props.meta.themePreset);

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

  const pulse = interpolate(Math.sin(frame * 0.16), [-1, 1], [0.98, 1.02]);

  return (
    <AbsoluteFill style={{backgroundColor: palette.bgTint, overflow: 'hidden', opacity: fadeOut}}>
      <OmniClipLayer
        videoSrc={ending.omniVideo}
        videoDurationSec={ending.omniVideoDurationSec}
        accent={palette.accent}
        bgTint={palette.bgTint}
        bgPattern={palette.bgPattern}
        dimOpacity={0.58}
      />

      <Sequence from={4} durationInFrames={getSeDurationFrames('outro')}>
        <Audio src={getSeSource('outro', props.audio.se)} volume={getSeDefaultVolume('outro')} />
      </Sequence>

      <EndCard3DBackdrop width={width} height={height} />

      <svg
        width="1920"
        height="1080"
        viewBox="0 0 1920 1080"
        style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}
      >
        {PARTICLES.map((p, i) => {
          const cy = ((((p.y - frame * p.speed * 1.8) % 1160) + 1160) % 1160) - 40;
          return (
            <g key={i}>
              <circle
                cx={p.x}
                cy={cy}
                r={p.r}
                fill={i % 2 === 0 ? palette.accent : p.color}
                opacity={0.32}
              />
            </g>
          );
        })}
      </svg>

      <div
        style={{
          position: 'absolute',
          left: 20,
          bottom: 0,
          width: 380,
          height: 410,
          transform: `translateY(${interpolate(enter, [0, 1], [60, 0])}px)`,
          opacity: interpolate(enter, [0, 1], [0, 0.96]),
          filter: 'drop-shadow(0 16px 32px rgba(0, 0, 0, 0.65))',
        }}
      >
        <Live2DAvatar
          speakerRole="lead"
          mangaEmote="none"
          emotion="playful"
          gesture="nod"
          isSpeaking={false}
          elapsedInLine={frame}
          audioFrames={0}
          width={380}
          height={410}
          bustFraction={0.42}
          fallbackSrc={staticFile(resolveCharacterAvatar(props.characters.lead, 'playful'))}
        />
      </div>
      <div
        style={{
          position: 'absolute',
          right: 20,
          bottom: 0,
          width: 380,
          height: 410,
          transform: `translateY(${interpolate(enter, [0, 1], [60, 0])}px)`,
          opacity: interpolate(enter, [0, 1], [0, 0.96]),
          filter: 'drop-shadow(0 16px 32px rgba(0, 0, 0, 0.65))',
        }}
      >
        <Live2DAvatar
          speakerRole="junior"
          mangaEmote="none"
          emotion="sparkle"
          gesture="wave"
          isSpeaking={false}
          elapsedInLine={frame}
          audioFrames={0}
          width={380}
          height={410}
          bustFraction={0.42}
          fallbackSrc={staticFile(resolveCharacterAvatar(props.characters.junior, 'sparkle'))}
        />
      </div>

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
              background: palette.accentSoft,
              border: `1.5px solid ${palette.accentBorder}`,
              borderRadius: 999,
              padding: '8px 26px',
              marginBottom: 16,
              fontFamily: THEME.monoFamily,
            }}
          >
            <span
              style={{
                color: palette.accentText,
                fontSize: 23,
                fontWeight: 800,
                letterSpacing: '0.08em',
              }}
            >
              THANKS FOR WATCHING
            </span>
            <span style={{color: THEME.textPrimary, fontSize: 23, fontWeight: 700}}>
              · {props.meta.toolName}
            </span>
          </div>
          <div
            style={{
              fontSize: 62,
              fontWeight: 800,
              color: THEME.textPrimary,
              lineHeight: 1.18,
              letterSpacing: '-0.02em',
            }}
          >
            {ending.heading}
          </div>
          {ending.subheading ? (
            <div style={{fontSize: 28, fontWeight: 600, color: THEME.textSecondary, marginTop: 10}}>
              {ending.subheading}
            </div>
          ) : null}
        </div>

        <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 28, width: '100%'}}>
          <div
            style={{
              background: 'rgba(27, 29, 35, 0.88)',
              border: `2px dashed ${THEME.borderStrong}`,
              borderRadius: 18,
              height: 300,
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
                width: 78,
                height: 78,
                borderRadius: 999,
                background: palette.accentSoft,
                border: `2px solid ${palette.accent}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 34,
                color: palette.accentText,
                paddingLeft: 6,
              }}
            >
              <PlayIcon size={32} color={palette.accentText} />
            </div>
            <div
              style={{fontSize: 28, fontWeight: 700, color: THEME.textPrimary, textAlign: 'center'}}
            >
              {ending.nextVideoLabel ?? 'おすすめ動画はこちら'}
            </div>
          </div>

          <div
            style={{
              background: palette.surfaceCard,
              borderRight: `1.5px solid ${THEME.borderStrong}`,
              borderBottom: `1.5px solid ${THEME.borderStrong}`,
              borderLeft: `1.5px solid ${THEME.borderStrong}`,
              borderTop: `4px solid ${palette.accent}`,
              borderRadius: 18,
              height: 300,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 16,
              padding: '28px 32px',
              textAlign: 'center',
              boxShadow: '0 20px 50px rgba(0,0,0,0.48)',
            }}
          >
            <div
              style={{
                fontFamily: THEME.monoFamily,
                fontSize: 21,
                fontWeight: 700,
                color: palette.accentText,
                letterSpacing: '0.08em',
              }}
            >
              FULL SURVEY REPORT
            </div>
            <div
              style={{fontSize: 30, fontWeight: 800, color: THEME.textPrimary, lineHeight: 1.32}}
            >
              {ending.reportTitle ?? '比較表・導入コマンドは概要欄へ'}
            </div>
            {ending.reportUrlLabel ? (
              <div
                style={{
                  fontFamily: THEME.monoFamily,
                  fontSize: 21,
                  fontWeight: 700,
                  color: THEME.emeraldText,
                  background: THEME.emeraldSoft,
                  border: `1px solid ${THEME.emerald}`,
                  padding: '6px 18px',
                  borderRadius: 8,
                }}
              >
                {ending.reportUrlLabel}
              </div>
            ) : null}
          </div>
        </div>

        <div
          style={{
            transform: `scale(${pulse})`,
            background: palette.accent,
            color: palette.accentOnSolid,
            textShadow:
              palette.accentOnSolid === '#FFFFFF' ? '0 2px 6px rgba(0, 0, 0, 0.45)' : 'none',
            fontSize: 32,
            fontWeight: 800,
            padding: '16px 46px',
            borderRadius: 12,
            boxShadow: '0 14px 36px rgba(0, 0, 0, 0.5)',
            letterSpacing: '0.02em',
          }}
        >
          {ending.subscribeLabel ?? 'チャンネル登録 & 高評価で応援よろしくお願いします！'}
        </div>
      </div>
    </AbsoluteFill>
  );
};
