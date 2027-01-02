import type React from 'react';
import {Audio, interpolate, Sequence, staticFile, useVideoConfig} from 'remotion';

/**
 * Keep a gentle ducking floor instead of hard-muting to 0 so BGM never drops
 * into dead silence or leaves an awkward SE-only gap during chapter accents.
 */
const DUCK_FLOOR_RATIO = 0.25;

/**
 * Beat- and phrase-aligned seamless loop points for `public/media/bgm-theme.mp3`
 * (120 BPM, 1 bar = 2.0s, 32-bar repeat cycle = 64.0s, total track = 116.05s):
 * - Segment 0 plays 0.0s -> 102.0s (full intro + Chorus + Verse + Chorus).
 * - Segments 1+ start at 34.0s and play 34.0s -> 102.0s (68.0s), crossfading
 *   98.0s..102.0s into 34.0s..38.0s over 4.0s (2 bars) with equal-power gain.
 * - Stride is 64.0s (exact 32 bars, 0.89 spectral/rhythmic correlation), avoiding
 *   both off-beat skips and the 112s..116s outro fadeout.
 */
const DEFAULT_FIRST_SEG_SEC = 102.0;
const LOOP_START_OFFSET_SEC = 34.0;
const CROSSFADE_SEC = 4.0;

/** Per-track phrase-aligned loop presets so shorter tracks never hit their outro fadeout mid-video. */
const TRACK_LOOP_PRESETS: Record<string, {firstSegSec: number; loopStartOffsetSec: number}> = {
  'media/bgm-tech-horizon.mp3': {
    // 93.9s track: 0..17s intro, 17..35s drop 1, 35..53s break, 53..71s drop 2, 71..93.9s outro
    firstSegSec: 71.0,
    loopStartOffsetSec: 17.0,
  },
  'media/bgm-bright-horizons.mp3': {
    // 173.4s track (~108 BPM): 0..17.5s intro, 17.5..53s verse 1, 53..88.5s drop 1,
    // 88.5..91s break, 91..126.5s verse 2, 126.5..162s drop 2, 162..173.4s outro.
    // Crossfades 154.5..158.5s into 54.5..58.5s (0.96 envelope correlation, 100.0s stride).
    firstSegSec: 158.5,
    loopStartOffsetSec: 54.5,
  },
};

export type BgmSectionGain = {
  start: number;
  end: number;
  gain: number;
};

const SECTION_RAMP_FRAMES = 12;

const computeGlobalVolume = (
  frame: number,
  durationInFrames: number,
  volume: number,
  ranges: Array<[number, number]>,
  sectionGains: BgmSectionGain[] = [],
): number => {
  const fadeOutFrames = 45;
  let vol = interpolate(
    frame,
    [0, 10, Math.max(11, durationInFrames - fadeOutFrames), durationInFrames],
    [0, volume, volume, 0],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );

  for (const sg of sectionGains) {
    if (frame >= sg.start && frame <= sg.end) {
      let factor = sg.gain;
      if (frame < sg.start + SECTION_RAMP_FRAMES) {
        const t = (frame - sg.start) / SECTION_RAMP_FRAMES;
        factor = 1 + (sg.gain - 1) * t;
      } else if (frame > sg.end - SECTION_RAMP_FRAMES) {
        const t = (sg.end - frame) / SECTION_RAMP_FRAMES;
        factor = 1 + (sg.gain - 1) * Math.max(0, t);
      }
      vol *= factor;
      break;
    }
  }

  for (const [mStart, mEnd] of ranges) {
    if (frame >= mStart && frame <= mEnd) {
      vol *= DUCK_FLOOR_RATIO;
      break;
    }
    if (frame >= mStart - 4 && frame < mStart) {
      const t = (mStart - frame) / 4;
      vol *= DUCK_FLOOR_RATIO + (1 - DUCK_FLOOR_RATIO) * t;
    } else if (frame > mEnd && frame <= mEnd + 4) {
      const t = (frame - mEnd) / 4;
      vol *= DUCK_FLOOR_RATIO + (1 - DUCK_FLOOR_RATIO) * t;
    }
  }
  return vol;
};

const BgmSegment: React.FC<{
  resolvedSrc: string;
  segStartFrame: number;
  segDurationFrames: number;
  crossfadeFrames: number;
  isFirst: boolean;
  isLast: boolean;
  totalDurationFrames: number;
  volume: number;
  ranges: Array<[number, number]>;
  sectionGains: BgmSectionGain[];
  loopStartOffsetSec: number;
}> = ({
  resolvedSrc,
  segStartFrame,
  segDurationFrames,
  crossfadeFrames,
  isFirst,
  isLast,
  totalDurationFrames,
  volume,
  ranges,
  sectionGains,
  loopStartOffsetSec,
}) => {
  const {fps} = useVideoConfig();
  const startFrom = isFirst ? 0 : Math.round(loopStartOffsetSec * fps);

  return (
    <Audio
      src={resolvedSrc}
      startFrom={startFrom}
      volume={(localFrame) => {
        const globalFrame = segStartFrame + localFrame;
        const globalVol = computeGlobalVolume(
          globalFrame,
          totalDurationFrames,
          volume,
          ranges,
          sectionGains,
        );

        let segGain = 1;
        if (!isFirst && localFrame < crossfadeFrames) {
          const t = Math.max(0, Math.min(1, localFrame / Math.max(1, crossfadeFrames)));
          segGain *= Math.sin((t * Math.PI) / 2);
        }
        if (!isLast && localFrame > segDurationFrames - crossfadeFrames) {
          const t = Math.max(
            0,
            Math.min(
              1,
              (localFrame - (segDurationFrames - crossfadeFrames)) / Math.max(1, crossfadeFrames),
            ),
          );
          segGain *= Math.cos((t * Math.PI) / 2);
        }
        return globalVol * segGain;
      }}
    />
  );
};

export const Bgm: React.FC<{
  src?: string;
  volume?: number;
  muteRange?: [number, number];
  muteRanges?: Array<[number, number]>;
  sectionGains?: BgmSectionGain[];
  loopDurationSec?: number;
  loopStartOffsetSec?: number;
  /** When false, play the track once from start and fade out cleanly instead of looping near the end. */
  loop?: boolean;
  /** When > 0 and remaining duration after a segment is within this threshold, fade out cleanly instead of starting a tiny tail loop. */
  minLoopTailSec?: number;
}> = ({
  src,
  volume = 0.14,
  muteRange,
  muteRanges,
  sectionGains = [],
  loopDurationSec,
  loopStartOffsetSec,
  loop = true,
  minLoopTailSec = 0,
}) => {
  const {durationInFrames, fps} = useVideoConfig();
  if (!src) return null;

  const resolvedSrc = staticFile(src);
  const ranges: Array<[number, number]> = [];
  if (muteRange) ranges.push(muteRange);
  if (muteRanges) ranges.push(...muteRanges);

  const normalizedSrc = src.replace(/^\/+/, '');
  const trackPreset = TRACK_LOOP_PRESETS[normalizedSrc];
  const resolvedLoopStartOffsetSec =
    loopStartOffsetSec ?? trackPreset?.loopStartOffsetSec ?? LOOP_START_OFFSET_SEC;
  const firstSegSec = loopDurationSec ?? trackPreset?.firstSegSec ?? DEFAULT_FIRST_SEG_SEC;
  const repeatSegSec = Math.max(10, firstSegSec - resolvedLoopStartOffsetSec);

  const firstSegFrames = Math.max(Math.round(firstSegSec * fps), 120);
  const repeatSegFrames = Math.max(Math.round(repeatSegSec * fps), 120);
  const crossfadeFrames = Math.min(
    Math.round(CROSSFADE_SEC * fps),
    Math.floor(Math.min(firstSegFrames, repeatSegFrames) / 4),
  );

  // Build overlapping beat-aligned loop segments (or fade out cleanly when loop=false or only a tiny tail remains)
  const minLoopTailFrames = Math.max(0, Math.round(minLoopTailSec * fps));
  const segments: Array<{start: number; dur: number; isFirst: boolean}> = [];
  let cursor = 0;
  let isFirst = true;
  while (cursor < durationInFrames) {
    const nominalFrames = isFirst ? firstSegFrames : repeatSegFrames;
    const remaining = durationInFrames - cursor;
    const dur = Math.min(nominalFrames, remaining);
    segments.push({start: cursor, dur, isFirst});
    const remainingAfter = durationInFrames - (cursor + nominalFrames);
    if (
      !loop ||
      remainingAfter <= 0 ||
      (minLoopTailFrames > 0 && remainingAfter <= minLoopTailFrames)
    ) {
      break;
    }
    cursor += nominalFrames - crossfadeFrames;
    isFirst = false;
  }
  const lastSeg = segments[segments.length - 1];
  const effectiveTotalFrames = lastSeg ? lastSeg.start + lastSeg.dur : durationInFrames;

  return (
    <>
      {segments.map((seg, idx) => (
        <Sequence key={seg.start} from={seg.start} durationInFrames={seg.dur}>
          <BgmSegment
            resolvedSrc={resolvedSrc}
            segStartFrame={seg.start}
            segDurationFrames={seg.dur}
            crossfadeFrames={crossfadeFrames}
            isFirst={seg.isFirst}
            isLast={idx === segments.length - 1}
            totalDurationFrames={effectiveTotalFrames}
            volume={volume}
            ranges={ranges}
            sectionGains={sectionGains}
            loopStartOffsetSec={resolvedLoopStartOffsetSec}
          />
        </Sequence>
      ))}
    </>
  );
};
