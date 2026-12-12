import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {useLoadFonts} from './fonts';
import {THEME} from './theme';
import {ToolVideoProps} from './types';

export const ToolThumbnail: React.FC<ToolVideoProps> = (props) => {
  useLoadFonts();
  const {meta, characters, scenes} = props;
  const priceBadge = meta.isOss ? `OSS / ${meta.startingPrice}` : meta.startingPrice;
  return (
    <AbsoluteFill
      style={{
        fontFamily: THEME.fontFamily,
        background: 'linear-gradient(135deg, #090E1E 0%, #172146 52%, #0C1A32 100%)',
        overflow: 'hidden',
      }}
    >
      {/* Left Character: 白石 美咲 */}
      <Img
        src={staticFile(characters.lead.avatar)}
        style={{
          position: 'absolute',
          left: 10,
          bottom: 0,
          height: 580,
          objectFit: 'contain',
          objectPosition: 'bottom left',
          filter: 'drop-shadow(0 0 26px rgba(99,102,241,0.55))',
        }}
      />
      {/* Right Character: 高橋 翔太 */}
      <Img
        src={staticFile(characters.junior.avatar)}
        style={{
          position: 'absolute',
          right: 10,
          bottom: 0,
          height: 560,
          objectFit: 'contain',
          objectPosition: 'bottom right',
          filter: 'drop-shadow(0 0 26px rgba(14,165,233,0.55))',
        }}
      />

      {/* Top High-Impact Panel (Smartphone feed optimized, clear of character faces) */}
      <div
        style={{
          position: 'absolute',
          top: 64,
          left: 120,
          right: 120,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'flex-start',
          textAlign: 'center',
          gap: 24,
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
            {priceBadge}
          </span>
        </div>

        <div
          style={{
            fontSize: 152,
            fontWeight: 800,
            color: '#FFFFFF',
            lineHeight: 1.02,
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
            padding: '22px 44px',
            fontSize: 48,
            fontWeight: 800,
            color: '#F8FAFC',
            lineHeight: 1.3,
            maxWidth: 1620,
            textWrap: 'balance',
            boxShadow: '0 16px 44px rgba(0,0,0,0.55)',
          }}
        >
          {scenes.hook.headline}
        </div>
      </div>
    </AbsoluteFill>
  );
};
