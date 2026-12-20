import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {getSeDurationFrames, getSeSource, inferLineSe} from '../se';
import {THEME} from '../theme';
import {computeLineTimings} from '../timing';
import {
  type ChapterId,
  type CharacterProfile,
  type DialogueCutIn,
  type DialogueLine,
  type DialogueStamp,
  resolveCharacterAvatar,
  type SeAudioConfig,
} from '../types';
import {CutIn3DBurst} from './CutIn3DBurst';

const TONE_PALETTE = {
  accent: {
    bg: 'linear-gradient(180deg, rgba(20, 32, 58, 0.97) 0%, rgba(10, 16, 30, 0.99) 100%)',
    border: '#FFD60A',
    badgeBg: 'linear-gradient(180deg, #FFE66D 0%, #FFD60A 58%, #D97706 100%)',
    badgeText: '#080C16',
    textColor: '#FFFFFF',
    stampTextColor: '#FFE66D',
    stampShadowAccent: '#B45309',
    subColor: '#FDE68A',
  },
  ok: {
    bg: 'linear-gradient(180deg, rgba(14, 36, 32, 0.97) 0%, rgba(8, 20, 18, 0.99) 100%)',
    border: '#34D399',
    badgeBg: 'linear-gradient(180deg, #6EE7B7 0%, #34D399 58%, #059669 100%)',
    badgeText: '#051510',
    textColor: '#FFFFFF',
    stampTextColor: '#6EE7B7',
    stampShadowAccent: '#047857',
    subColor: '#A7F3D0',
  },
  warning: {
    bg: 'linear-gradient(180deg, rgba(44, 16, 24, 0.97) 0%, rgba(22, 8, 14, 0.99) 100%)',
    border: '#FB7185',
    badgeBg: 'linear-gradient(180deg, #FDA4AF 0%, #FB7185 58%, #E11D48 100%)',
    badgeText: '#1A060B',
    textColor: '#FFFFFF',
    stampTextColor: '#FFDF6B',
    stampShadowAccent: '#B91C1C',
    subColor: '#FECDD3',
  },
  surprise: {
    bg: 'linear-gradient(180deg, rgba(42, 30, 14, 0.97) 0%, rgba(20, 14, 8, 0.99) 100%)',
    border: '#FFD60A',
    badgeBg: 'linear-gradient(180deg, #FFE66D 0%, #FFD60A 58%, #D97706 100%)',
    badgeText: '#080C16',
    textColor: '#FFFFFF',
    stampTextColor: '#FFE66D',
    stampShadowAccent: '#B91C1C',
    subColor: '#FDE68A',
  },
} as const;

/**
 * Plan A TV News-Flash BarTelop Cut-In (ZERO rounded web toast look)
 */
const CutInBanner: React.FC<{
  cutIn: DialogueCutIn;
  profile: CharacterProfile;
  emotion?: string;
  durationFrames: number;
  fromLeft: boolean;
}> = ({cutIn, profile, emotion, durationFrames, fromLeft}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const tone = TONE_PALETTE[cutIn.tone ?? 'accent'];

  const enter = spring({
    frame,
    fps,
    config: {damping: 14, stiffness: 290},
    durationInFrames: 9,
  });
  const exitFrames = 7;
  const exitProgress = interpolate(
    frame,
    [Math.max(9, durationFrames - exitFrames), durationFrames],
    [0, 1],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );

  const dir = fromLeft ? -1 : 1;
  const translateX =
    interpolate(enter, [0, 1], [dir * 1200, 0]) +
    interpolate(exitProgress, [0, 1], [0, dir * 1200]);
  const rotY =
    interpolate(enter, [0, 1], [dir * -24, dir * 2.5]) +
    interpolate(exitProgress, [0, 1], [0, dir * 16]);
  const opacity = interpolate(enter, [0, 0.35, 1], [0, 1, 1]) * (1 - exitProgress);
  const avatar = resolveCharacterAvatar(profile, emotion);

  return (
    <div
      style={{
        position: 'absolute',
        top: 84,
        left: 0,
        right: 0,
        height: 240,
        display: 'flex',
        alignItems: 'center',
        justifyContent: fromLeft ? 'flex-start' : 'flex-end',
        padding: '0 48px',
        pointerEvents: 'none',
      }}
    >
      <CutIn3DBurst
        mode="cutin"
        tone={cutIn.tone ?? 'accent'}
        fromLeft={fromLeft}
        width={1920}
        height={240}
        durationFrames={durationFrames}
      />
      <div
        style={{
          position: 'relative',
          opacity,
          transform: `perspective(1200px) translateX(${translateX}px) rotateY(${rotY}deg)`,
          transformStyle: 'preserve-3d',
        }}
      >
        <div
          style={{
            position: 'relative',
            display: 'flex',
            flexDirection: fromLeft ? 'row' : 'row-reverse',
            alignItems: 'center',
            gap: 24,
            background: tone.bg,
            borderTop: `4px solid ${tone.border}`,
            borderBottom: `3px solid ${tone.border}99`,
            borderLeft: fromLeft ? `9px solid ${tone.border}` : '2px solid rgba(255,255,255,0.18)',
            borderRight: fromLeft ? '2px solid rgba(255,255,255,0.18)' : `9px solid ${tone.border}`,
            borderRadius: 2,
            padding: '16px 34px 16px 24px',
            maxWidth: 1280,
            boxShadow: `inset 0 1px 0 rgba(255,255,255,0.22), 8px 8px 0 rgba(0, 0, 0, 0.78), 0 22px 54px rgba(0, 0, 0, 0.68)`,
          }}
        >
          <div
            style={{
              width: 108,
              height: 108,
              borderRadius: 2,
              background: '#080C16',
              border: `2.5px solid ${tone.border}`,
              overflow: 'hidden',
              flexShrink: 0,
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'center',
              boxShadow: '4px 4px 0 rgba(0, 0, 0, 0.7)',
            }}
          >
            <Img
              src={staticFile(avatar)}
              style={{
                width: '132%',
                height: '132%',
                objectFit: 'cover',
                objectPosition: 'top center',
              }}
            />
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              textAlign: fromLeft ? 'left' : 'right',
            }}
          >
            {cutIn.badge ? (
              <div style={{display: 'flex', justifyContent: fromLeft ? 'flex-start' : 'flex-end'}}>
                <span
                  style={{
                    display: 'inline-block',
                    background: tone.badgeBg,
                    color: tone.badgeText,
                    fontFamily: THEME.monoFamily,
                    fontSize: 21,
                    fontWeight: 900,
                    padding: '4px 16px',
                    transform: 'skewX(-12deg)',
                    border: '2px solid #080C16',
                    boxShadow: '3px 3px 0 rgba(0, 0, 0, 0.72)',
                    letterSpacing: '0.08em',
                  }}
                >
                  <span style={{transform: 'skewX(12deg)', display: 'inline-block'}}>
                    {cutIn.badge}
                  </span>
                </span>
              </div>
            ) : null}
            <div
              style={{
                fontSize: 50,
                fontWeight: 900,
                color: tone.textColor,
                lineHeight: 1.15,
                fontFeatureSettings: '"palt" 1',
                wordBreak: 'keep-all',
                WebkitTextStroke: '5px #080C16',
                paintOrder: 'stroke fill',
                textShadow: '3px 3px 0 rgba(0, 0, 0, 0.92)',
              }}
            >
              {cutIn.text}
            </div>
            {cutIn.subtext ? (
              <div
                style={{
                  fontSize: 26,
                  fontWeight: 800,
                  color: tone.subColor,
                  textShadow: '2px 2px 0 rgba(0, 0, 0, 0.88)',
                }}
              >
                {cutIn.subtext}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Plan A Frameless Tilted TV ImpactTelop Stamp (NO Web modal card!)
 */
const StampOverlay: React.FC<{
  stamp: DialogueStamp;
  durationFrames: number;
}> = ({stamp, durationFrames}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const tone = TONE_PALETTE[stamp.tone ?? 'accent'];

  // ImpactTelop grammar: zero-bounce heavy slam (2.35 -> 1) + 4f subtle flash + 8f impact vibration
  const slam = spring({
    frame,
    fps,
    config: {damping: 14, stiffness: 310, mass: 0.4},
    durationInFrames: 10,
  });
  const exitFrames = 8;
  const exitProgress = interpolate(
    frame,
    [Math.max(10, durationFrames - exitFrames), durationFrames],
    [0, 1],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );

  const scale = interpolate(slam, [0, 1], [2.35, 1]) * interpolate(exitProgress, [0, 1], [1, 0.9]);
  const shakeDecay = frame < 8 ? 1 - frame / 8 : 0;
  const shakeX = Math.sin(frame * 2.8) * 11 * shakeDecay;
  const shakeY = Math.cos(frame * 3.1) * 5 * shakeDecay;
  const flashOpacity = interpolate(frame, [0, 1, 4], [0.24, 0.14, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const opacity = interpolate(slam, [0, 0.28, 1], [0, 1, 1]) * (1 - exitProgress);
  const blurPx = interpolate(opacity, [0, 1], [0, 4]);

  return (
    <div
      style={{
        position: 'absolute',
        top: 84,
        left: 0,
        right: 0,
        bottom: 274,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
        background: `rgba(8, 12, 22, ${0.56 * opacity})`,
        backdropFilter: `blur(${blurPx}px)`,
        WebkitBackdropFilter: `blur(${blurPx}px)`,
      }}
    >
      <CutIn3DBurst
        mode="stamp"
        tone={stamp.tone ?? 'accent'}
        width={1920}
        height={722}
        durationFrames={durationFrames}
      />
      {flashOpacity > 0.005 ? (
        <AbsoluteFill
          style={{
            backgroundColor: '#FFFBEB',
            opacity: flashOpacity,
            pointerEvents: 'none',
          }}
        />
      ) : null}
      {/* Frameless TV ImpactTelop (tilted -2.5deg, giant multi-stroke typography) */}
      <div
        style={{
          position: 'relative',
          transform: `translate(${shakeX.toFixed(1)}px, ${shakeY.toFixed(1)}px) rotate(-2.5deg) scale(${scale.toFixed(3)})`,
          opacity,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          maxWidth: 1640,
          padding: '0 40px',
        }}
      >
        {stamp.label ? (
          <div style={{marginBottom: 14}}>
            <span
              style={{
                display: 'inline-block',
                background: tone.badgeBg,
                color: tone.badgeText,
                fontFamily: THEME.monoFamily,
                fontSize: 28,
                fontWeight: 900,
                padding: '6px 28px',
                transform: 'skewX(-12deg)',
                border: '3px solid #080C16',
                boxShadow: '6px 6px 0 rgba(0, 0, 0, 0.85)',
                letterSpacing: '0.1em',
              }}
            >
              <span style={{transform: 'skewX(12deg)', display: 'inline-block'}}>
                {stamp.label}
              </span>
            </span>
          </div>
        ) : null}
        <div
          style={{
            fontSize: 102,
            fontWeight: 900,
            color: tone.stampTextColor,
            lineHeight: 1.12,
            letterSpacing: '-0.02em',
            fontFeatureSettings: '"palt" 1',
            wordBreak: 'keep-all',
            WebkitTextStroke: '15px #080C16',
            paintOrder: 'stroke fill',
            textShadow: `7px 7px 0 ${tone.stampShadowAccent}, 12px 12px 0 rgba(0, 0, 0, 0.88)`,
          }}
        >
          {stamp.bigText}
        </div>
      </div>
    </div>
  );
};

export const DialogueCueLayer: React.FC<{
  chapterId?: ChapterId;
  dialogue?: DialogueLine[];
  narrationOffset: number;
  narrationFrames: number;
  lead: CharacterProfile;
  junior: CharacterProfile;
  seConfig?: SeAudioConfig;
  enableAutoStepPop?: boolean;
}> = ({
  chapterId,
  dialogue = [],
  narrationOffset,
  narrationFrames,
  lead,
  junior,
  seConfig,
  enableAutoStepPop = true,
}) => {
  const {fps} = useVideoConfig();
  const timings = computeLineTimings(dialogue, narrationOffset, narrationFrames);
  if (timings.length === 0) return null;

  return (
    <AbsoluteFill style={{pointerEvents: 'none', fontFamily: THEME.fontFamily}}>
      {timings.map((lt, idx) => {
        const line = lt.line;
        const profile = line.speaker === 'lead' ? lead : junior;
        const seSpec = inferLineSe(line, idx, enableAutoStepPop, chapterId);

        const cutInDelay = Math.min(
          Math.max(0, Math.round((line.cutIn?.delaySec ?? 0.04) * fps)),
          Math.max(0, lt.durationFrames - 45),
        );
        const cutInDuration = Math.min(
          Math.max(45, Math.round((line.cutIn?.durationSec ?? 3.4) * fps)),
          Math.max(30, lt.durationFrames - cutInDelay),
        );
        const cutInFromLeft =
          line.cutIn?.side !== undefined ? line.cutIn.side === 'left' : line.speaker === 'lead';

        const stampDelay = Math.min(
          Math.max(0, Math.round((line.stamp?.delaySec ?? 0.06) * fps)),
          Math.max(0, lt.durationFrames - 45),
        );
        const stampDuration = Math.min(
          Math.max(45, Math.round((line.stamp?.durationSec ?? 3.0) * fps)),
          Math.max(30, lt.durationFrames - stampDelay),
        );

        const visualDelay = line.stamp ? stampDelay : line.cutIn ? cutInDelay : 0;
        const seStart = Math.max(0, lt.startFrame + visualDelay);

        return (
          <React.Fragment key={idx}>
            {line.stamp ? (
              <Sequence from={lt.startFrame + stampDelay} durationInFrames={stampDuration}>
                <StampOverlay stamp={line.stamp} durationFrames={stampDuration} />
              </Sequence>
            ) : null}

            {line.cutIn ? (
              <Sequence from={lt.startFrame + cutInDelay} durationInFrames={cutInDuration}>
                <CutInBanner
                  cutIn={line.cutIn}
                  profile={profile}
                  emotion={line.emotion}
                  durationFrames={cutInDuration}
                  fromLeft={cutInFromLeft}
                />
              </Sequence>
            ) : null}

            {seSpec ? (
              <Sequence from={seStart} durationInFrames={getSeDurationFrames(seSpec.kind)}>
                <Audio src={getSeSource(seSpec.kind, seConfig)} volume={seSpec.volume} />
              </Sequence>
            ) : null}
          </React.Fragment>
        );
      })}
    </AbsoluteFill>
  );
};
