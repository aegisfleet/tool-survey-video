import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {useLoadFonts} from './fonts';
import {THEME} from './theme';
import {ToolVideoProps} from './types';

export const ToolThumbnail: React.FC<ToolVideoProps> = (props) => {
  useLoadFonts();
  const {meta, characters, scenes} = props;
  const priceBadge = meta.isOss ? `OSS · ${meta.startingPrice}` : meta.startingPrice;
  return (
    <AbsoluteFill
      style={{
        fontFamily: THEME.fontFamily,
        background: `radial-gradient(circle at 50% 24%, rgba(245, 158, 11, 0.14) 0%, ${THEME.bgDark} 58%, ${THEME.bgDeep} 100%)`,
        overflow: 'hidden',
      }}
    >
      {/* Top Amber Hairline */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 6,
          background: THEME.accent,
        }}
      />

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
          filter: 'drop-shadow(0 16px 34px rgba(0, 0, 0, 0.7))',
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
          filter: 'drop-shadow(0 16px 34px rgba(0, 0, 0, 0.7))',
        }}
      />

      {/* Top High-Impact Panel */}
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
              background: THEME.accent,
              color: '#121316',
              fontSize: 36,
              fontWeight: 800,
              padding: '10px 30px',
              borderRadius: 12,
            }}
          >
            {meta.category}
          </span>
          <span
            style={{
              background: THEME.emeraldSoft,
              border: `2.5px solid ${THEME.emerald}`,
              color: THEME.emeraldText,
              fontFamily: THEME.monoFamily,
              fontSize: 36,
              fontWeight: 800,
              padding: '10px 30px',
              borderRadius: 12,
            }}
          >
            {priceBadge}
          </span>
        </div>

        <div
          style={{
            fontSize: 152,
            fontWeight: 800,
            color: THEME.textPrimary,
            lineHeight: 1.02,
            letterSpacing: '-0.03em',
          }}
        >
          {meta.toolName}
        </div>

        <div
          style={{
            background: THEME.bgPanel,
            border: `2px solid ${THEME.borderStrong}`,
            borderTop: `6px solid ${THEME.accent}`,
            borderRadius: 18,
            padding: '22px 44px',
            fontSize: 46,
            fontWeight: 800,
            color: THEME.textPrimary,
            lineHeight: 1.3,
            maxWidth: 1620,
            textWrap: 'balance',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.6)',
          }}
        >
          {scenes.hook.headline}
        </div>
      </div>
    </AbsoluteFill>
  );
};
