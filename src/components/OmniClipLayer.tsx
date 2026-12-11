import React from 'react';
import {AbsoluteFill, OffthreadVideo, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {THEME} from '../theme';

export const OmniClipLayer: React.FC<{
  videoSrc?: string;
  accent?: string;
  dimOpacity?: number;
}> = ({videoSrc, accent = THEME.indigo, dimOpacity = 0.56}) => {
  const frame = useCurrentFrame();
  const shiftX = interpolate(frame % 300, [0, 150, 300], [-30, 30, -30]);
  const shiftY = interpolate(frame % 240, [0, 120, 240], [-20, 20, -20]);

  return (
    <AbsoluteFill style={{backgroundColor: THEME.bgDark, overflow: 'hidden'}}>
      {videoSrc ? (
        <OffthreadVideo
          src={staticFile(videoSrc)}
          muted
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            filter: 'saturate(1.08)',
          }}
        />
      ) : (
        <>
          <div
            style={{
              position: 'absolute',
              inset: -80,
              background: `radial-gradient(circle at ${30 + shiftX * 0.2}% ${25 + shiftY * 0.2}%, ${accent}44 0%, transparent 48%), radial-gradient(circle at ${78 - shiftX * 0.15}% ${75 - shiftY * 0.15}%, ${THEME.cyan}33 0%, transparent 46%), linear-gradient(135deg, #090E1E 0%, #101A36 52%, #0B1226 100%)`,
            }}
          />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage:
                'linear-gradient(rgba(148,163,184,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.06) 1px, transparent 1px)',
              backgroundSize: '64px 64px',
              transform: `translate(${(frame * 0.35) % 64}px, ${(frame * 0.2) % 64}px)`,
            }}
          />
        </>
      )}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: `linear-gradient(180deg, rgba(11,16,32,${dimOpacity * 0.85}) 0%, rgba(11,16,32,${dimOpacity}) 65%, rgba(7,10,22,0.92) 100%)`,
        }}
      />
    </AbsoluteFill>
  );
};
