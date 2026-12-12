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
import {getSeDefaultVolume, getSeDurationFrames, getSeSource} from '../se';
import {THEME} from '../theme';
import {computeLineTimings} from '../timing';
import {
  CharacterProfile,
  DialogueCutIn,
  DialogueLine,
  DialogueStamp,
  SeAudioConfig,
  SeKind,
  resolveCharacterAvatar,
} from '../types';

const TONE_PALETTE = {
  accent: {
    bg: 'linear-gradient(135deg, rgba(79, 70, 229, 0.96), rgba(14, 165, 233, 0.94))',
    border: '#67E8F9',
    badgeBg: '#0F172A',
    badgeText: '#67E8F9',
    glow: 'rgba(56, 189, 248, 0.55)',
  },
  ok: {
    bg: 'linear-gradient(135deg, rgba(5, 150, 105, 0.96), rgba(16, 185, 129, 0.92))',
    border: '#6EE7B7',
    badgeBg: '#064E3B',
    badgeText: '#A7F3D0',
    glow: 'rgba(16, 185, 129, 0.55)',
  },
  warning: {
    bg: 'linear-gradient(135deg, rgba(225, 29, 72, 0.96), rgba(245, 158, 11, 0.94))',
    border: '#FDE047',
    badgeBg: '#4C0519',
    badgeText: '#FDE047',
    glow: 'rgba(244, 63, 94, 0.6)',
  },
  surprise: {
    bg: 'linear-gradient(135deg, rgba(2, 132, 199, 0.96), rgba(99, 102, 241, 0.94))',
    border: '#FDE047',
    badgeBg: '#0C4A6E',
    badgeText: '#FEF08A',
    glow: 'rgba(56, 189, 248, 0.6)',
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

  // Fast entrance (< 0.25s) matching the "画面割り込み (0.5秒以内に差し込む)" rule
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
  const opacity = interpolate(enter, [0, 0.4, 1], [0, 1, 1]) * (1 - exitProgress);
  const avatar = resolveCharacterAvatar(profile, emotion);

  return (
    <div
      style={{
        position: 'absolute',
        top: 132,
        left: 0,
        right: 0,
        display: 'flex',
        justifyContent: fromLeft ? 'flex-start' : 'flex-end',
        padding: '0 44px',
        pointerEvents: 'none',
        opacity,
        transform: `translateX(${translateX}px)`,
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
          border: `3.5px solid ${tone.border}`,
          borderRadius: 24,
          padding: '16px 36px 16px 24px',
          maxWidth: 1260,
          boxShadow: `0 18px 48px rgba(0,0,0,0.58), 0 0 36px ${tone.glow}`,
          transform: fromLeft ? 'skewX(-5deg)' : 'skewX(5deg)',
        }}
      >
        {/* Character portrait medallion */}
        <div
          style={{
            width: 112,
            height: 112,
            borderRadius: 999,
            background: 'rgba(15, 23, 42, 0.85)',
            border: `3px solid ${tone.border}`,
            overflow: 'hidden',
            flexShrink: 0,
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'center',
            transform: fromLeft ? 'skewX(5deg)' : 'skewX(-5deg)',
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

        {/* Text block */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            textAlign: fromLeft ? 'left' : 'right',
            transform: fromLeft ? 'skewX(5deg)' : 'skewX(-5deg)',
          }}
        >
          {cutIn.badge ? (
            <div style={{display: 'flex', justifyContent: fromLeft ? 'flex-start' : 'flex-end'}}>
              <span
                style={{
                  background: tone.badgeBg,
                  color: tone.badgeText,
                  fontSize: 24,
                  fontWeight: 800,
                  padding: '4px 16px',
                  borderRadius: 999,
                  letterSpacing: '0.08em',
                }}
              >
                {cutIn.badge}
              </span>
            </div>
          ) : null}
          <div
            style={{
              fontSize: 52,
              fontWeight: 800,
              color: '#FFFFFF',
              lineHeight: 1.15,
              textShadow: '0 4px 16px rgba(0,0,0,0.45)',
            }}
          >
            {cutIn.text}
          </div>
          {cutIn.subtext ? (
            <div
              style={{
                fontSize: 28,
                fontWeight: 700,
                color: '#F8FAFC',
                opacity: 0.94,
              }}
            >
              {cutIn.subtext}
            </div>
          ) : null}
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

  const slam = spring({
    frame,
    fps,
    config: {damping: 13, stiffness: 240},
    durationInFrames: 11,
  });
  const exitFrames = 8;
  const exitProgress = interpolate(
    frame,
    [Math.max(11, durationFrames - exitFrames), durationFrames],
    [0, 1],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );

  const scale =
    interpolate(slam, [0, 1], [1.28, 1]) * interpolate(exitProgress, [0, 1], [1, 0.94]);
  const opacity = interpolate(slam, [0, 0.35, 1], [0, 1, 1]) * (1 - exitProgress);
  const blurPx = interpolate(opacity, [0, 1], [0, 6]);

  return (
    <div
      style={{
        position: 'absolute',
        top: 100,
        left: 0,
        right: 0,
        bottom: 295,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
        background: `rgba(7, 11, 22, ${0.56 * opacity})`,
        backdropFilter: `blur(${blurPx}px)`,
        WebkitBackdropFilter: `blur(${blurPx}px)`,
      }}
    >
      <div
        style={{
          transform: `scale(${scale})`,
          opacity,
          background: tone.bg,
          border: `4px solid ${tone.border}`,
          borderRadius: 32,
          padding: '34px 68px',
          textAlign: 'center',
          boxShadow: `0 28px 72px rgba(0,0,0,0.65), 0 0 56px ${tone.glow}`,
          maxWidth: 1540,
        }}
      >
        {stamp.label ? (
          <div style={{marginBottom: 14}}>
            <span
              style={{
                background: tone.badgeBg,
                color: tone.badgeText,
                fontSize: 30,
                fontWeight: 800,
                padding: '6px 24px',
                borderRadius: 999,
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
            fontWeight: 800,
            color: '#FFFFFF',
            lineHeight: 1.12,
            letterSpacing: '-0.01em',
            textShadow: '0 6px 24px rgba(0,0,0,0.45)',
          }}
        >
          {stamp.bigText}
        </div>
      </div>
    </div>
  );
};

const inferLineSe = (
  line: DialogueLine,
  lineIdx: number,
  enableAutoStepPop: boolean,
): {kind: SeKind; volume: number} | null => {
  if (line.se) {
    return {kind: line.se, volume: getSeDefaultVolume(line.se)};
  }
  if (line.stamp) {
    const kind: SeKind = line.stamp.tone === 'warning' ? 'alert' : 'impact';
    return {kind, volume: getSeDefaultVolume(kind)};
  }
  if (line.cutIn) {
    const kind: SeKind =
      line.cutIn.tone === 'warning'
        ? 'alert'
        : line.cutIn.tone === 'ok'
          ? 'sparkle'
          : 'chime';
    return {kind, volume: getSeDefaultVolume(kind)};
  }
  if (enableAutoStepPop && lineIdx > 0) {
    return {kind: 'pop', volume: 0.16};
  }
  return null;
};

export const DialogueCueLayer: React.FC<{
  dialogue?: DialogueLine[];
  narrationOffset: number;
  narrationFrames: number;
  lead: CharacterProfile;
  junior: CharacterProfile;
  seConfig?: SeAudioConfig;
  enableAutoStepPop?: boolean;
}> = ({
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
        const seSpec = inferLineSe(line, idx, enableAutoStepPop);

        const cutInDelay = Math.round((line.cutIn?.delaySec ?? 0.04) * fps);
        const cutInDuration = Math.min(
          Math.max(18, Math.round((line.cutIn?.durationSec ?? 1.2) * fps)),
          Math.max(18, lt.durationFrames - cutInDelay),
        );
        const cutInFromLeft =
          line.cutIn?.side !== undefined ? line.cutIn.side === 'left' : line.speaker === 'lead';

        const stampDelay = Math.round((line.stamp?.delaySec ?? 0.06) * fps);
        const stampDuration = Math.min(
          Math.max(20, Math.round((line.stamp?.durationSec ?? 1.15) * fps)),
          Math.max(20, lt.durationFrames - stampDelay),
        );

        const seStart = Math.max(0, lt.startFrame + (line.bgmDropSec ? 0 : 1));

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
