import React from 'react';
import {Audio, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';

export const Bgm: React.FC<{
  src?: string;
  volume?: number;
  muteRange?: [number, number];
}> = ({src, volume = 0.14, muteRange}) => {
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

  // Brief silence window (e.g. 0.3s in opening hook before the "ドン！" drop)
  if (muteRange) {
    const [mStart, mEnd] = muteRange;
    if (frame >= mStart && frame <= mEnd) {
      vol = 0;
    }
  }

  return <Audio src={staticFile(src)} volume={vol} loop />;
};
