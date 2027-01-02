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
import {buildPatternOverlayStyle, THEME, type ThemeBgPattern} from '../theme';

export const OmniClipLayer: React.FC<{
  videoSrc?: string;
  videoDurationSec?: number;
  accent?: string;
  bgTint?: string;
  bgPattern?: ThemeBgPattern;
  dimOpacity?: number;
}> = ({
  videoSrc,
  videoDurationSec = 10,
  accent = THEME.accent,
  bgTint = THEME.bgDark,
  bgPattern = 'studio',
  dimOpacity = 0.68,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const loopDurationInFrames = Math.max(
    1,
    Math.floor(Math.max(0.5, videoDurationSec - 0.15) * fps),
  );
  const shiftX = interpolate(frame % 360, [0, 180, 360], [-18, 18, -18]);
  const shiftY = interpolate(frame % 300, [0, 150, 300], [-12, 12, -12]);
  const patternStyle = buildPatternOverlayStyle(bgPattern, accent);

  return (
    <AbsoluteFill style={{backgroundColor: bgTint, overflow: 'hidden'}}>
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
          {/* Dark Broadcast Studio Spotlight Backdrop tinted by category themePreset */}
          <div
            style={{
              position: 'absolute',
              inset: -60,
              background: `radial-gradient(ellipse at ${24 + shiftX * 0.18}% ${14 + shiftY * 0.14}%, ${accent}24 0%, transparent 48%), radial-gradient(ellipse at ${80 - shiftX * 0.15}% ${84 - shiftY * 0.12}%, rgba(56, 189, 248, 0.12) 0%, transparent 46%), linear-gradient(180deg, ${bgTint} 0%, ${bgTint} 58%, ${THEME.bgDeep} 100%)`,
            }}
          />
          {/* Subtle category-matched texture overlay */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              ...patternStyle,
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
