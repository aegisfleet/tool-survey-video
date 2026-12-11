import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {useLoadFonts} from './fonts';
import {THEME} from './theme';
import {ToolVideoProps} from './types';

export const ToolThumbnail: React.FC<ToolVideoProps> = (props) => {
  useLoadFonts();
  const {meta, characters, scenes} = props;
  return (
    <AbsoluteFill
      style={{
        fontFamily: THEME.fontFamily,
        background: 'linear-gradient(135deg, #090E1E 0%, #172146 52%, #0C1A32 100%)',
        overflow: 'hidden',
      }}
    >
      {/* Left Character */}
      <Img
        src={staticFile(characters.lead.avatar)}
        style={{
          position: 'absolute',
          left: -20,
          bottom: -40,
          height: 820,
          objectFit: 'contain',
          filter: 'drop-shadow(0 0 24px rgba(99,102,241,0.55))',
        }}
      />
      {/* Right Character */}
      <Img
        src={staticFile(characters.junior.avatar)}
        style={{
          position: 'absolute',
          right: -20,
          bottom: -40,
          height: 820,
          objectFit: 'contain',
          filter: 'drop-shadow(0 0 24px rgba(14,165,233,0.55))',
        }}
      />

      {/* Center High-Impact Panel */}
      <div
        style={{
          position: 'absolute',
          top: 90,
          left: 420,
          right: 420,
          bottom: 90,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          gap: 24,
        }}
      >
        <div style={{display: 'flex', gap: 16}}>
          <span
            style={{
              background: THEME.indigo,
              color: '#fff',
              fontSize: 30,
              fontWeight: 800,
              padding: '10px 28px',
              borderRadius: 999,
            }}
          >
            {meta.category}
          </span>
          <span
            style={{
              background: THEME.emerald,
              color: '#06281E',
              fontSize: 30,
              fontWeight: 800,
              padding: '10px 28px',
              borderRadius: 999,
            }}
          >
            評価 {meta.score}点 / {meta.startingPrice}
          </span>
        </div>

        <div
          style={{
            fontSize: 122,
            fontWeight: 800,
            color: '#FFFFFF',
            lineHeight: 1.05,
            textShadow: '0 10px 34px rgba(0,0,0,0.65)',
          }}
        >
          {meta.toolName}
        </div>

        <div
          style={{
            background: 'rgba(10, 15, 30, 0.88)',
            border: `3px solid ${THEME.cyan}`,
            borderRadius: 24,
            padding: '24px 36px',
            fontSize: 42,
            fontWeight: 800,
            color: '#F8FAFC',
            lineHeight: 1.35,
            boxShadow: '0 14px 40px rgba(0,0,0,0.5)',
          }}
        >
          {scenes.hook.headline}
        </div>
      </div>
    </AbsoluteFill>
  );
};
