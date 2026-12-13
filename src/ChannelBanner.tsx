import type React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {CheckIcon} from './components/Icons';
import {THEME} from './theme';

export const ChannelBanner: React.FC = () => {
  return (
    <AbsoluteFill
      style={{
        width: 2560,
        height: 1440,
        background:
          'radial-gradient(ellipse 900px 520px at 72% 52%, rgba(245, 158, 11, 0.18) 0%, transparent 65%), radial-gradient(ellipse 820px 460px at 26% 48%, rgba(52, 211, 153, 0.13) 0%, transparent 65%), radial-gradient(ellipse 1400px 700px at 50% 50%, #141824 0%, #0B0D12 72%)',
        fontFamily: THEME.fontFamily,
        color: '#F8FAFC',
        overflow: 'hidden',
      }}
    >
      {/* Subtle dark grid */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage:
            'linear-gradient(rgba(255, 255, 255, 0.032) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, 0.032) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
        }}
      />

      {/* Decorative vector lines for TV & Desktop wings */}
      <svg
        width={2560}
        height={1440}
        viewBox="0 0 2560 1440"
        style={{position: 'absolute', inset: 0, opacity: 0.25}}
      >
        <defs>
          <linearGradient id="bannerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#34D399" />
          </linearGradient>
        </defs>
        <path
          d="M 0 380 Q 640 240 1280 420 T 2560 320"
          stroke="url(#bannerGrad)"
          strokeWidth="2.5"
          fill="none"
        />
        <path
          d="M 0 1080 Q 680 940 1360 1120 T 2560 1000"
          stroke="url(#bannerGrad)"
          strokeWidth="2.5"
          fill="none"
        />
        <line
          x1="480"
          y1="0"
          x2="260"
          y2="1440"
          stroke="#F59E0B"
          strokeWidth="2"
          strokeOpacity="0.35"
        />
        <line
          x1="2300"
          y1="0"
          x2="2080"
          y2="1440"
          stroke="#34D399"
          strokeWidth="2"
          strokeOpacity="0.35"
        />
      </svg>

      {/* TV top / bottom subtle watermarks */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 230,
          textAlign: 'center',
          fontSize: 28,
          fontWeight: 700,
          letterSpacing: '0.35em',
          color: 'rgba(248, 250, 252, 0.14)',
        }}
      >
        TOOL SURVEY REPORT · YOUTUBE CHANNEL
      </div>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 225,
          textAlign: 'center',
          fontSize: 24,
          fontWeight: 600,
          letterSpacing: '0.25em',
          color: 'rgba(248, 250, 252, 0.14)',
        }}
      >
        AI · OSS · DEVELOPER PRODUCTIVITY
      </div>

      {/* Desktop 2560x423 band */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 508,
          height: 424,
          background:
            'linear-gradient(180deg, rgba(16, 20, 30, 0.58) 0%, rgba(11, 13, 18, 0.76) 100%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 508,
          height: 4,
          background:
            'linear-gradient(90deg, transparent 0%, rgba(245,158,11,0.55) 22%, rgba(245,158,11,0.95) 50%, rgba(52,211,153,0.85) 78%, transparent 100%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 928,
          height: 4,
          background:
            'linear-gradient(90deg, transparent 0%, rgba(52,211,153,0.45) 25%, rgba(245,158,11,0.7) 75%, transparent 100%)',
        }}
      />

      {/* Desktop left wing */}
      <div
        style={{
          position: 'absolute',
          left: 96,
          top: 560,
          width: 344,
          height: 320,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 18,
          opacity: 0.72,
        }}
      >
        {[
          ['01', 'AI・開発ツールを厳選'],
          ['02', '仕組みから注意点まで解説'],
          ['03', 'Shortsでスキマ時間に'],
        ].map(([num, label]) => (
          <div
            key={num}
            style={{
              background: 'rgba(255,255,255,0.035)',
              border: '1px solid rgba(245,158,11,0.28)',
              borderRadius: 14,
              padding: '15px 20px',
              fontSize: 20,
              fontWeight: 700,
              color: '#CBD5E1',
            }}
          >
            <span style={{color: '#FBBF24', marginRight: 10, fontFamily: THEME.monoFamily}}>
              {num}
            </span>
            {label}
          </div>
        ))}
      </div>

      {/* Desktop right wing */}
      <div
        style={{
          position: 'absolute',
          right: 96,
          top: 560,
          width: 344,
          height: 320,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 18,
          opacity: 0.72,
        }}
      >
        {['先輩 × 新人の対話解説', 'コマンド＆検証メモ付き', 'Web詳細レポート連動'].map((label) => (
          <div
            key={label}
            style={{
              background: 'rgba(255,255,255,0.035)',
              border: '1px solid rgba(52,211,153,0.28)',
              borderRadius: 14,
              padding: '15px 20px',
              fontSize: 20,
              fontWeight: 700,
              color: '#CBD5E1',
            }}
          >
            <CheckIcon size={18} color="#34D399" strokeWidth={3.2} style={{marginRight: 10}} />
            {label}
          </div>
        ))}
      </div>

      {/* ALL-DEVICE SAFE AREA: 1546 x 423 centered at x=507..2053, y=508..931 */}
      <div
        style={{
          position: 'absolute',
          left: 507,
          top: 508,
          width: 1546,
          height: 423,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 16px 0 36px',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: 850,
            display: 'flex',
            flexDirection: 'column',
            gap: 18,
            zIndex: 10,
          }}
        >
          <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
            <div
              style={{
                background: 'linear-gradient(135deg, #F59E0B, #D97706)',
                color: '#0B0D12',
                fontSize: 22,
                fontWeight: 900,
                padding: '7px 20px',
                borderRadius: 999,
                letterSpacing: '0.04em',
                boxShadow: '0 6px 20px rgba(245, 158, 11, 0.35)',
              }}
            >
              AI・開発ツール要点解説
            </div>
            <div
              style={{
                background: 'rgba(52, 211, 153, 0.14)',
                border: '2px solid rgba(52, 211, 153, 0.65)',
                color: '#6EE7B7',
                fontSize: 21,
                fontWeight: 800,
                padding: '5px 18px',
                borderRadius: 999,
              }}
            >
              OSS · 業務効率化
            </div>
            <div
              style={{
                background: 'rgba(255, 255, 255, 0.07)',
                border: '1.5px solid rgba(255, 255, 255, 0.22)',
                color: '#CBD5E1',
                fontSize: 21,
                fontWeight: 700,
                padding: '5px 16px',
                borderRadius: 999,
                fontFamily: THEME.monoFamily,
              }}
            >
              @pochitools
            </div>
          </div>

          <div
            style={{
              fontSize: 52,
              fontWeight: 900,
              lineHeight: 1.15,
              letterSpacing: '-0.01em',
              color: '#FFFFFF',
              textShadow: '0 6px 26px rgba(0, 0, 0, 0.65)',
              whiteSpace: 'nowrap',
            }}
          >
            ポちの<span style={{color: '#FBBF24'}}>ツール情報紹介</span>チャンネル
          </div>

          <div
            style={{
              fontSize: 25,
              fontWeight: 700,
              color: '#E2E8F0',
              lineHeight: 1.4,
            }}
          >
            話題のAIツール・OSSを、先輩×新人の掛け合いでサクッと解説！
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 16,
              alignSelf: 'flex-start',
              background: 'rgba(15, 23, 42, 0.82)',
              border: '1.5px solid rgba(245, 158, 11, 0.42)',
              borderRadius: 12,
              padding: '10px 22px',
              fontSize: 21,
              fontWeight: 700,
              color: '#CBD5E1',
            }}
          >
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                background: '#F59E0B',
              }}
            />
            <span>
              <strong style={{color: '#FBBF24'}}>白石 美咲</strong> ×{' '}
              <strong style={{color: '#38BDF8'}}>高橋 翔太</strong>
            </span>
            <span style={{opacity: 0.45}}>|</span>
            <span>Tool Survey Report 連動</span>
          </div>
        </div>

        {/* Characters right inside safe area */}
        <div
          style={{
            position: 'relative',
            width: 650,
            height: 423,
            flexShrink: 0,
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: 30,
              right: 10,
              top: 30,
              bottom: 0,
              background:
                'radial-gradient(circle at 50% 60%, rgba(245, 158, 11, 0.25) 0%, rgba(14, 165, 233, 0.14) 50%, transparent 75%)',
              filter: 'blur(18px)',
            }}
          />
          <Img
            src={staticFile('characters/boss-explain.png')}
            style={{
              position: 'absolute',
              left: -15,
              top: 16,
              height: 428,
              objectFit: 'contain',
              filter: 'drop-shadow(0 12px 26px rgba(0,0,0,0.75))',
              zIndex: 3,
            }}
          />
          <Img
            src={staticFile('characters/junior-sparkle.png')}
            style={{
              position: 'absolute',
              right: -10,
              top: 24,
              height: 418,
              objectFit: 'contain',
              filter: 'drop-shadow(0 12px 26px rgba(0,0,0,0.75))',
              zIndex: 2,
            }}
          />
        </div>
      </div>
    </AbsoluteFill>
  );
};
