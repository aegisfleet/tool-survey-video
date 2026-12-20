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
import {ShineSweep} from './MotionEffects';

const TONE_PALETTE = {
  accent: {
    bg: '#1E2028',
    border: THEME.accent,
    badgeBg: THEME.accent,
    badgeText: '#121316',
    textColor: THEME.textPrimary,
    subColor: THEME.textSecondary,
  },
  ok: {
    bg: '#172320',
    border: THEME.emerald,
    badgeBg: THEME.emerald,
    badgeText: '#0B1612',
    textColor: THEME.textPrimary,
    subColor: THEME.emeraldText,
  },
  warning: {
    bg: '#24181C',
    border: THEME.rose,
    badgeBg: THEME.rose,
    badgeText: '#1A0B0E',
    textColor: THEME.textPrimary,
    subColor: THEME.roseText,
  },
  surprise: {
    bg: '#231F16',
    border: THEME.accent,
    badgeBg: THEME.accent,
    badgeText: '#121316',
    textColor: THEME.textPrimary,
    subColor: THEME.accentText,
  },
} as const;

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
    config: {damping: 14, stiffness: 280},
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
    interpolate(enter, [0, 1], [dir * -28, dir * 3.5]) +
    interpolate(exitProgress, [0, 1], [0, dir * 18]);
  const opacity = interpolate(enter, [0, 0.4, 1], [0, 1, 1]) * (1 - exitProgress);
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
            border: `2px solid ${tone.border}`,
            borderLeft: fromLeft ? `8px solid ${tone.border}` : `2px solid ${tone.border}`,
            borderRight: fromLeft ? `2px solid ${tone.border}` : `8px solid ${tone.border}`,
            borderRadius: 16,
            padding: '16px 34px 16px 24px',
            maxWidth: 1260,
            boxShadow: '0 22px 54px rgba(0, 0, 0, 0.68)',
          }}
        >
          <div
            style={{
              width: 108,
              height: 108,
              borderRadius: 14,
              background: THEME.bgDeep,
              border: `2px solid ${tone.border}`,
              overflow: 'hidden',
              flexShrink: 0,
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'center',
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
                    background: tone.badgeBg,
                    color: tone.badgeText,
                    fontFamily: THEME.monoFamily,
                    fontSize: 22,
                    fontWeight: 800,
                    padding: '4px 14px',
                    borderRadius: 6,
                    letterSpacing: '0.08em',
                  }}
                >
                  {cutIn.badge}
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
                WebkitTextStroke: '4px rgba(8, 12, 22, 0.9)',
                paintOrder: 'stroke fill',
              }}
            >
              {cutIn.text}
            </div>
            {cutIn.subtext ? (
              <div
                style={{
                  fontSize: 26,
                  fontWeight: 700,
                  color: tone.subColor,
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
    config: {damping: 14, stiffness: 300, mass: 0.4},
    durationInFrames: 10,
  });
  const exitFrames = 8;
  const exitProgress = interpolate(
    frame,
    [Math.max(10, durationFrames - exitFrames), durationFrames],
    [0, 1],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );

  const scale = interpolate(slam, [0, 1], [2.35, 1]) * interpolate(exitProgress, [0, 1], [1, 0.92]);
  const rotX = interpolate(slam, [0, 1], [16, 0]);
  const shakeDecay = frame < 8 ? 1 - frame / 8 : 0;
  const shakeX = Math.sin(frame * 2.8) * 10 * shakeDecay;
  const flashOpacity = interpolate(frame, [0, 1, 4], [0.22, 0.14, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const opacity = interpolate(slam, [0, 0.3, 1], [0, 1, 1]) * (1 - exitProgress);
  const blurPx = interpolate(opacity, [0, 1], [0, 6]);

  return (
    <div
      style={{
        position: 'absolute',
        top: 88,
        left: 0,
        right: 0,
        bottom: 288,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
        background: `rgba(13, 14, 18, ${0.68 * opacity})`,
        backdropFilter: `blur(${blurPx}px)`,
        WebkitBackdropFilter: `blur(${blurPx}px)`,
      }}
    >
      <CutIn3DBurst
        mode="stamp"
        tone={stamp.tone ?? 'accent'}
        width={1920}
        height={704}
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
      <div
        style={{
          position: 'relative',
          overflow: 'hidden',
          transform: `perspective(1200px) translateX(${shakeX.toFixed(1)}px) rotateX(${rotX}deg) scale(${scale})`,
          opacity,
          background: tone.bg,
          border: `2.5px solid ${tone.border}`,
          borderTop: `8px solid ${tone.border}`,
          borderRadius: 20,
          padding: '34px 72px',
          textAlign: 'center',
          boxShadow: '0 28px 72px rgba(0, 0, 0, 0.72)',
          maxWidth: 1540,
        }}
      >
        <ShineSweep active triggerFrame={6} durationFrames={18} />
        {stamp.label ? (
          <div style={{marginBottom: 16}}>
            <span
              style={{
                background: tone.badgeBg,
                color: tone.badgeText,
                fontFamily: THEME.monoFamily,
                fontSize: 26,
                fontWeight: 800,
                padding: '6px 22px',
                borderRadius: 8,
                letterSpacing: '0.08em',
              }}
            >
              {stamp.label}
            </span>
          </div>
        ) : null}
        <div
          style={{
            fontSize: 92,
            fontWeight: 900,
            color: tone.textColor,
            lineHeight: 1.14,
            letterSpacing: '-0.015em',
            fontFeatureSettings: '"palt" 1',
            wordBreak: 'keep-all',
            WebkitTextStroke: '6px rgba(8, 12, 22, 0.94)',
            paintOrder: 'stroke fill',
            textShadow: '0 6px 0 rgba(0, 0, 0, 0.82)',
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
