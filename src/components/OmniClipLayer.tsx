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
}> = ({videoSrc, videoDurationSec = 10, accent = THEME.accent, dimOpacity = 0.68}) => {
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
        <>
          <Loop durationInFrames={loopDurationInFrames}>
            <OffthreadVideo
              src={staticFile(videoSrc)}
              muted
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                filter: 'saturate(0.85) contrast(1.06)',
              }}
            />
          </Loop>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: `linear-gradient(180deg, rgba(15,22,36,${dimOpacity * 0.85}) 0%, rgba(15,22,36,${dimOpacity}) 68%, rgba(9,14,24,0.92) 100%)`,
            }}
          />
        </>
      ) : (
        <>
          {/* Dark Broadcast Studio Spotlight Backdrop (replaces flat SaaS gray + wireframe grid) */}
          <div
            style={{
              position: 'absolute',
              inset: -60,
              background: `radial-gradient(ellipse at ${24 + shiftX * 0.18}% ${14 + shiftY * 0.14}%, ${accent}20 0%, transparent 48%), radial-gradient(ellipse at ${80 - shiftX * 0.15}% ${84 - shiftY * 0.12}%, rgba(56, 189, 248, 0.14) 0%, transparent 46%), linear-gradient(180deg, #131D30 0%, ${THEME.bgDark} 58%, ${THEME.bgDeep} 100%)`,
            }}
          />
          {/* Subtle broadcast studio diagonal sheen */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage:
                'repeating-linear-gradient(135deg, rgba(255,255,255,0.018) 0px, rgba(255,255,255,0.018) 2px, transparent 2px, transparent 22px)',
            }}
          />
          {/* Soft studio vignette to keep focus on center content & characters */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'radial-gradient(ellipse at 50% 46%, transparent 55%, rgba(5, 8, 15, 0.55) 100%)',
            }}
          />
        </>
      )}
    </AbsoluteFill>
  );
};
