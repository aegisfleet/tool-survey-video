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
import {getSeDefaultVolume, getSeDurationFrames, getSeSource} from '../se';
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
  type SeKind,
} from '../types';
import {CutIn3DBurst} from './CutIn3DBurst';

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
                fontWeight: 800,
                color: tone.textColor,
                lineHeight: 1.15,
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

  const scale = interpolate(slam, [0, 1], [1.38, 1]) * interpolate(exitProgress, [0, 1], [1, 0.92]);
  const rotX = interpolate(slam, [0, 1], [24, 0]);
  const opacity = interpolate(slam, [0, 0.35, 1], [0, 1, 1]) * (1 - exitProgress);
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
      <div
        style={{
          position: 'relative',
          transform: `perspective(1200px) rotateX(${rotX}deg) scale(${scale})`,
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
            fontSize: 90,
            fontWeight: 800,
            color: tone.textColor,
            lineHeight: 1.12,
            letterSpacing: '-0.02em',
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
  chapterId?: ChapterId,
): {kind: SeKind; volume: number} | null => {
  if (line.se) {
    // Reserve "outro" exclusively for EndingOutroSlide so Closing never plays the ending jingle twice
    const safeKind: SeKind = chapterId === 'closing' && line.se === 'outro' ? 'shimmer' : line.se;
    return {kind: safeKind, volume: getSeDefaultVolume(safeKind)};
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
          : line.cutIn.tone === 'surprise'
            ? 'riser'
            : lineIdx % 2 === 0
              ? 'chime'
              : 'shimmer';
    return {kind, volume: getSeDefaultVolume(kind)};
  }
  if (enableAutoStepPop && lineIdx > 0) {
    if (chapterId === 'quickstart') {
      return {kind: lineIdx % 2 === 1 ? 'type' : 'tick', volume: 0.16};
    }
    return {kind: lineIdx % 2 === 1 ? 'pop' : 'tick', volume: 0.16};
  }
  return null;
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
