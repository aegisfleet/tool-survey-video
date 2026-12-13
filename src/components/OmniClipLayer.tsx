import type React from 'react';
import {
  AbsoluteFill,
  interpolate,
  Loop,
  OffthreadVideo,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {THEME} from '../theme';

export const OmniClipLayer: React.FC<{
  videoSrc?: string;
  videoDurationSec?: number;
  accent?: string;
  dimOpacity?: number;
}> = ({videoSrc, videoDurationSec = 10, accent = THEME.accent, dimOpacity = 0.62}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const loopDurationInFrames = Math.max(
    1,
    Math.floor(Math.max(0.5, videoDurationSec - 0.15) * fps),
  );
  const shiftX = interpolate(frame % 360, [0, 180, 360], [-18, 18, -18]);
  const shiftY = interpolate(frame % 300, [0, 150, 300], [-12, 12, -12]);

  return (
    <AbsoluteFill style={{backgroundColor: THEME.bgDark, overflow: 'hidden'}}>
      {videoSrc ? (
        <Loop durationInFrames={loopDurationInFrames}>
          <OffthreadVideo
            src={staticFile(videoSrc)}
            muted
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              filter: 'saturate(0.88) contrast(1.04)',
            }}
          />
        </Loop>
      ) : (
        <>
          {/* Restrained Obsidian Graphite studio canvas with ultra-subtle architectural vignette */}
          <div
            style={{
              position: 'absolute',
              inset: -60,
              background: `radial-gradient(circle at ${24 + shiftX * 0.15}% ${18 + shiftY * 0.15}%, ${accent}14 0%, transparent 46%), linear-gradient(180deg, #14161B 0%, ${THEME.bgDark} 58%, ${THEME.bgDeep} 100%)`,
            }}
          />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage:
                'linear-gradient(rgba(244, 244, 245, 0.028) 1px, transparent 1px), linear-gradient(90deg, rgba(244, 244, 245, 0.028) 1px, transparent 1px)',
              backgroundSize: '72px 72px',
              transform: `translate(${(frame * 0.18) % 72}px, ${(frame * 0.1) % 72}px)`,
            }}
          />
        </>
      )}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: videoSrc
            ? `linear-gradient(180deg, rgba(18,19,22,${dimOpacity * 0.85}) 0%, rgba(18,19,22,${dimOpacity}) 68%, rgba(13,14,18,0.94) 100%)`
            : `linear-gradient(180deg, rgba(18,19,22,0.18) 0%, rgba(18,19,22,0.36) 72%, rgba(13,14,18,0.88) 100%)`,
        }}
      />
    </AbsoluteFill>
  );
};
