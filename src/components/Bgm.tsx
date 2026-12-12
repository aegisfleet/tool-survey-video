import React from 'react';
import {Audio, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';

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

  // Brief silence windows (e.g. 0.3s in opening hook or dramatic mid-video turns before "ドン！")
  const ranges: Array<[number, number]> = [];
  if (muteRange) ranges.push(muteRange);
  if (muteRanges) ranges.push(...muteRanges);

  for (const [mStart, mEnd] of ranges) {
    if (frame >= mStart && frame <= mEnd) {
      vol = 0;
      break;
    }
    // 2-frame smooth ramp into and out of silence to prevent audio clicks
    if (frame >= mStart - 2 && frame < mStart) {
      vol *= (mStart - frame) / 2;
    } else if (frame > mEnd && frame <= mEnd + 2) {
      vol *= (frame - mEnd) / 2;
    }
  }

  return <Audio src={staticFile(src)} volume={vol} loop />;
};
