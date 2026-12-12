import type React from 'react';
import {Audio, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';

/**
 * Keep a gentle ducking floor instead of hard-muting to 0 so BGM never drops
 * into dead silence or leaves an awkward SE-only gap during chapter accents.
 */
const DUCK_FLOOR_RATIO = 0.25;

export const Bgm: React.FC<{
  src?: string;
  volume?: number;
  muteRange?: [number, number];
  muteRanges?: Array<[number, number]>;
}> = ({src, volume = 0.14, muteRange, muteRanges}) => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  if (!src) return null;

  const fadeOutFrames = 45;
  let vol = interpolate(
    frame,
    [0, 10, Math.max(11, durationInFrames - fadeOutFrames), durationInFrames],
    [0, volume, volume, 0],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );

  // Brief ducking windows (e.g. 0.3s in opening hook or dramatic mid-video turns)
  const ranges: Array<[number, number]> = [];
  if (muteRange) ranges.push(muteRange);
  if (muteRanges) ranges.push(...muteRanges);

  for (const [mStart, mEnd] of ranges) {
    if (frame >= mStart && frame <= mEnd) {
      vol *= DUCK_FLOOR_RATIO;
      break;
    }
    // 2-frame smooth ramp into and out of ducking to prevent audio clicks
    if (frame >= mStart - 2 && frame < mStart) {
      const t = (mStart - frame) / 2; // 1 -> 0.5 -> 0
      vol *= DUCK_FLOOR_RATIO + (1 - DUCK_FLOOR_RATIO) * t;
    } else if (frame > mEnd && frame <= mEnd + 2) {
      const t = (frame - mEnd) / 2; // 0 -> 0.5 -> 1
      vol *= DUCK_FLOOR_RATIO + (1 - DUCK_FLOOR_RATIO) * t;
    }
  }

  return <Audio src={staticFile(src)} volume={vol} loop />;
};
