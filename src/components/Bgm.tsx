import React from 'react';
import {Audio, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';

export const Bgm: React.FC<{src?: string; volume?: number}> = ({
  src,
  volume = 0.14,
}) => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  if (!src) return null;

  const fadeOutFrames = 45;
  const vol = interpolate(
    frame,
    [0, 15, Math.max(16, durationInFrames - fadeOutFrames), durationInFrames],
    [0, volume, volume, 0],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );

  return <Audio src={staticFile(src)} volume={vol} loop />;
};
