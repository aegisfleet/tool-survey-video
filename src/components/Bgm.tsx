import type React from 'react';
import {Audio, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';

/**
 * Keep a gentle ducking floor instead of hard-muting to 0 so BGM never drops
 * into dead silence or leaves an awkward SE-only gap during chapter accents.
 */
const DUCK_FLOOR_RATIO = 0.25;

/**
 * Default trimmed length of `public/media/bgm-theme.mp3` (116.1s).
 * Crossfading slightly before the track tail eliminates loop-boundary volume dips
 * in long-form (5+ min) videos.
 */
const DEFAULT_LOOP_SEC = 100.0;
const LOOP_START_OFFSET_SEC = 15.0;
const CROSSFADE_SEC = 2.0;

const computeGlobalVolume = (
  frame: number,
  durationInFrames: number,
  volume: number,
  ranges: Array<[number, number]>,
): number => {
  const fadeOutFrames = 45;
  let vol = interpolate(
    frame,
    [0, 10, Math.max(11, durationInFrames - fadeOutFrames), durationInFrames],
    [0, volume, volume, 0],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );

  for (const [mStart, mEnd] of ranges) {
    if (frame >= mStart && frame <= mEnd) {
      vol *= DUCK_FLOOR_RATIO;
      break;
    }
    if (frame >= mStart - 2 && frame < mStart) {
      const t = (mStart - frame) / 2;
      vol *= DUCK_FLOOR_RATIO + (1 - DUCK_FLOOR_RATIO) * t;
    } else if (frame > mEnd && frame <= mEnd + 2) {
      const t = (frame - mEnd) / 2;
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
}) => {
  const localFrame = useCurrentFrame();
  const globalFrame = segStartFrame + localFrame;
  const globalVol = computeGlobalVolume(globalFrame, totalDurationFrames, volume, ranges);

  let segGain = 1;
  if (!isFirst && localFrame < crossfadeFrames) {
    segGain *= interpolate(localFrame, [0, crossfadeFrames], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
  }
  if (!isLast && localFrame > segDurationFrames - crossfadeFrames) {
    segGain *= interpolate(
      localFrame,
      [segDurationFrames - crossfadeFrames, segDurationFrames],
      [1, 0],
      {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      },
    );
  }

  const {fps} = useVideoConfig();
  const startFrom = isFirst ? 0 : Math.round(LOOP_START_OFFSET_SEC * fps);
  return <Audio src={resolvedSrc} startFrom={startFrom} volume={globalVol * segGain} />;
};

export const Bgm: React.FC<{
  src?: string;
  volume?: number;
  muteRange?: [number, number];
  muteRanges?: Array<[number, number]>;
  loopDurationSec?: number;
}> = ({src, volume = 0.14, muteRange, muteRanges, loopDurationSec = DEFAULT_LOOP_SEC}) => {
  const {durationInFrames, fps} = useVideoConfig();
  if (!src) return null;

  const resolvedSrc = staticFile(src);
  const ranges: Array<[number, number]> = [];
  if (muteRange) ranges.push(muteRange);
  if (muteRanges) ranges.push(...muteRanges);

  const segFrames = Math.max(Math.round(loopDurationSec * fps), 120);
  const crossfadeFrames = Math.min(Math.round(CROSSFADE_SEC * fps), Math.floor(segFrames / 4));
  const stride = segFrames - crossfadeFrames;

  // Build overlapping loop segments covering the entire composition without gaps
  const segmentStarts: number[] = [];
  let cursor = 0;
  while (cursor < durationInFrames) {
    segmentStarts.push(cursor);
    if (cursor + segFrames >= durationInFrames) break;
    cursor += stride;
  }

  return (
    <>
      {segmentStarts.map((start, idx) => {
        const remaining = durationInFrames - start;
        const segDur = Math.min(segFrames, remaining);
        return (
          <Sequence key={start} from={start} durationInFrames={segDur}>
            <BgmSegment
              resolvedSrc={resolvedSrc}
              segStartFrame={start}
              segDurationFrames={segDur}
              crossfadeFrames={crossfadeFrames}
              isFirst={idx === 0}
              isLast={idx === segmentStarts.length - 1}
              totalDurationFrames={durationInFrames}
              volume={volume}
              ranges={ranges}
            />
          </Sequence>
        );
      })}
    </>
  );
};
