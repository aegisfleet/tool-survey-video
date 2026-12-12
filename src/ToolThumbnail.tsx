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
          left: -30,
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
          right: -30,
          bottom: -40,
          height: 820,
          objectFit: 'contain',
          filter: 'drop-shadow(0 0 24px rgba(14,165,233,0.55))',
        }}
      />

      {/* Center High-Impact Panel (Smartphone feed optimized) */}
      <div
        style={{
          position: 'absolute',
          top: 70,
          left: 350,
          right: 350,
          bottom: 70,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          gap: 28,
        }}
      >
        <div style={{display: 'flex', gap: 18}}>
          <span
            style={{
              background: THEME.indigo,
              color: '#fff',
              fontSize: 38,
              fontWeight: 800,
              padding: '12px 32px',
              borderRadius: 999,
            }}
          >
            {meta.category}
          </span>
          <span
            style={{
              background: THEME.emerald,
              color: '#06281E',
              fontSize: 38,
              fontWeight: 800,
              padding: '12px 32px',
              borderRadius: 999,
            }}
          >
            評価 {meta.score}点 / {meta.startingPrice}
          </span>
        </div>

        <div
          style={{
            fontSize: 148,
            fontWeight: 800,
            color: '#FFFFFF',
            lineHeight: 1.04,
            textShadow: '0 12px 36px rgba(0,0,0,0.7)',
          }}
        >
          {meta.toolName}
        </div>

        <div
          style={{
            background: 'rgba(10, 15, 30, 0.92)',
            border: `4px solid ${THEME.cyan}`,
            borderRadius: 26,
            padding: '26px 38px',
            fontSize: 52,
            fontWeight: 800,
            color: '#F8FAFC',
            lineHeight: 1.32,
            boxShadow: '0 16px 44px rgba(0,0,0,0.55)',
          }}
        >
          {scenes.hook.headline}
        </div>
      </div>
    </AbsoluteFill>
  );
};
