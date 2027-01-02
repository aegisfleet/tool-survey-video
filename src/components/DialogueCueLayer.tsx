import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {getSeDurationFrames, getSeSource, inferLineSe} from '../se';
import {THEME} from '../theme';
import {computeLineTimings} from '../timing';
import {
  type ChapterId,
  type CharacterProfile,
  type DialogueCutIn,
  type DialogueLine,
  type DialogueStamp,
  resolveCharacterAvatar,
  type SeAudioConfig,
} from '../types';
import {CutIn3DBurst} from './CutIn3DBurst';

const TONE_PALETTE = {
  accent: {
    bg: 'linear-gradient(135deg, rgba(24, 38, 70, 0.96) 0%, rgba(11, 18, 36, 0.98) 52%, rgba(7, 11, 22, 0.99) 100%)',
    metalFrame:
      'linear-gradient(115deg, #FFF7CC 0%, #FFD60A 22%, #B45309 48%, #FFE66D 74%, #F59E0B 100%)',
    border: '#FFD60A',
    railGlow: 'rgba(255, 214, 10, 0.55)',
    badgeBg: 'linear-gradient(180deg, #FFF3B0 0%, #FFD60A 46%, #D97706 100%)',
    badgeText: '#080C16',
    textColor: '#FFFFFF',
    foilGrad: 'linear-gradient(180deg, #FFFDF0 0%, #FFE66D 46%, #F59E0B 100%)',
    stampShadowAccent: '#92400E',
    subColor: '#FDE68A',
    spotGlow: 'rgba(255, 214, 10, 0.22)',
    sashBg:
      'linear-gradient(90deg, rgba(8,12,22,0) 0%, rgba(16,24,44,0.92) 16%, rgba(22,32,58,0.96) 50%, rgba(16,24,44,0.92) 84%, rgba(8,12,22,0) 100%)',
  },
  ok: {
    bg: 'linear-gradient(135deg, rgba(14, 44, 40, 0.96) 0%, rgba(8, 25, 24, 0.98) 52%, rgba(5, 14, 14, 0.99) 100%)',
    metalFrame:
      'linear-gradient(115deg, #D1FAE5 0%, #34D399 24%, #047857 50%, #6EE7B7 76%, #10B981 100%)',
    border: '#34D399',
    railGlow: 'rgba(52, 211, 153, 0.55)',
    badgeBg: 'linear-gradient(180deg, #A7F3D0 0%, #34D399 48%, #059669 100%)',
    badgeText: '#041611',
    textColor: '#FFFFFF',
    foilGrad: 'linear-gradient(180deg, #ECFDF5 0%, #6EE7B7 48%, #10B981 100%)',
    stampShadowAccent: '#065F46',
    subColor: '#A7F3D0',
    spotGlow: 'rgba(52, 211, 153, 0.22)',
    sashBg:
      'linear-gradient(90deg, rgba(5,16,14,0) 0%, rgba(10,32,28,0.92) 16%, rgba(14,44,38,0.96) 50%, rgba(10,32,28,0.92) 84%, rgba(5,16,14,0) 100%)',
  },
  warning: {
    bg: 'linear-gradient(135deg, rgba(54, 18, 30, 0.96) 0%, rgba(28, 10, 18, 0.98) 52%, rgba(15, 5, 10, 0.99) 100%)',
    metalFrame:
      'linear-gradient(115deg, #FFE4E6 0%, #FB7185 24%, #9F1239 50%, #FDA4AF 76%, #E11D48 100%)',
    border: '#FB7185',
    railGlow: 'rgba(251, 113, 133, 0.58)',
    badgeBg: 'linear-gradient(180deg, #FECDD3 0%, #FB7185 48%, #E11D48 100%)',
    badgeText: '#1A060B',
    textColor: '#FFFFFF',
    foilGrad: 'linear-gradient(180deg, #FFF5F5 0%, #FDE047 50%, #F97316 100%)',
    stampShadowAccent: '#991B1B',
    subColor: '#FECDD3',
    spotGlow: 'rgba(251, 113, 133, 0.24)',
    sashBg:
      'linear-gradient(90deg, rgba(16,6,10,0) 0%, rgba(42,14,22,0.92) 16%, rgba(56,18,28,0.96) 50%, rgba(42,14,22,0.92) 84%, rgba(16,6,10,0) 100%)',
  },
  surprise: {
    bg: 'linear-gradient(135deg, rgba(18, 38, 62, 0.96) 0%, rgba(10, 22, 38, 0.98) 52%, rgba(6, 12, 24, 0.99) 100%)',
    metalFrame:
      'linear-gradient(115deg, #E0F2FE 0%, #38BDF8 24%, #0369A1 50%, #BAE6FD 76%, #0EA5E9 100%)',
    border: '#38BDF8',
    railGlow: 'rgba(56, 189, 248, 0.58)',
    badgeBg: 'linear-gradient(180deg, #E0F2FE 0%, #38BDF8 48%, #0284C7 100%)',
    badgeText: '#04131E',
    textColor: '#FFFFFF',
    foilGrad: 'linear-gradient(180deg, #F0F9FF 0%, #7DD3FC 48%, #0284C7 100%)',
    stampShadowAccent: '#075985',
    subColor: '#BAE6FD',
    spotGlow: 'rgba(56, 189, 248, 0.24)',
    sashBg:
      'linear-gradient(90deg, rgba(6,12,24,0) 0%, rgba(12,30,52,0.92) 16%, rgba(16,40,68,0.96) 50%, rgba(12,30,52,0.92) 84%, rgba(6,12,24,0) 100%)',
  },
} as const;

const MICRO_CARBON_BG =
  'repeating-linear-gradient(-45deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 2px, transparent 2px, transparent 8px)';

/**
 * Commercial Broadcast Studio BarTelop Cut-In
 * Chamfered brushed-metal chassis + obsidian glass surface + animated specular sheen + live rail
 */
const CutInBanner: React.FC<{
  cutIn: DialogueCutIn;
  profile: CharacterProfile;
  emotion?: string;
  durationFrames: number;
  fromLeft: boolean;
}> = ({cutIn, profile, emotion, durationFrames, fromLeft}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const tone = TONE_PALETTE[cutIn.tone ?? 'accent'];

  const enter = spring({
    frame,
    fps,
    config: {damping: 15, stiffness: 300, mass: 0.72},
    durationInFrames: 11,
  });
  const exitFrames = 8;
  const exitProgress = interpolate(
    frame,
    [Math.max(11, durationFrames - exitFrames), durationFrames],
    [0, 1],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );

  const dir = fromLeft ? -1 : 1;
  const translateX =
    interpolate(enter, [0, 1], [dir * 1240, 0]) +
    interpolate(exitProgress, [0, 1], [0, dir * 1240]);
  const rotY =
    interpolate(enter, [0, 1], [dir * -26, dir * 1.8]) +
    interpolate(exitProgress, [0, 1], [0, dir * 18]);
  const opacity = interpolate(enter, [0, 0.3, 1], [0, 1, 1]) * (1 - exitProgress);
  const avatar = resolveCharacterAvatar(profile, emotion);

  // Specular glass sheen sweeps swiftly across chassis on entry, then a subtle second glint
  const sheen1X = interpolate(frame, [3, 24], [-35, 135], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const sheen2X = interpolate(frame, [46, 68], [-35, 135], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  // Anamorphic top-rail glint position
  const railGlintPct = interpolate(frame, [2, 26], [fromLeft ? 0 : 100, fromLeft ? 92 : 8], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const railGlintOpacity = interpolate(frame, [2, 7, 22, 28], [0, 1, 0.75, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  // Live duration progress bar along bottom edge
  const holdProgress = interpolate(frame, [0, Math.max(1, durationFrames - exitFrames)], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const chamferClip = fromLeft
    ? 'polygon(0 0, calc(100% - 22px) 0, 100% 22px, 100% 100%, 16px 100%, 0 calc(100% - 16px))'
    : 'polygon(22px 0, 100% 0, 100% calc(100% - 16px), calc(100% - 16px) 100%, 0 100%, 0 22px)';

  return (
    <div
      style={{
        position: 'absolute',
        top: 84,
        left: 0,
        right: 0,
        height: 256,
        display: 'flex',
        alignItems: 'center',
        justifyContent: fromLeft ? 'flex-start' : 'flex-end',
        padding: '0 48px',
        pointerEvents: 'none',
      }}
    >
      <CutIn3DBurst
        mode="cutin"
        tone={cutIn.tone ?? 'accent'}
        fromLeft={fromLeft}
        width={1920}
        height={256}
        durationFrames={durationFrames}
      />
      <div
        style={{
          position: 'relative',
          opacity,
          transform: `perspective(1200px) translateX(${translateX}px) rotateY(${rotY}deg)`,
          transformStyle: 'preserve-3d',
          filter: `drop-shadow(0 18px 34px rgba(0,0,0,0.72)) drop-shadow(0 0 22px ${tone.railGlow})`,
        }}
      >
        {/* Outer Brushed-Metal Chamfered Bevel Chassis */}
        <div
          style={{
            position: 'relative',
            padding: 3,
            background: tone.metalFrame,
            clipPath: chamferClip,
            maxWidth: 1300,
          }}
        >
          {/* Inner Obsidian Glass Broadcast Plate */}
          <div
            style={{
              position: 'relative',
              display: 'flex',
              flexDirection: fromLeft ? 'row' : 'row-reverse',
              alignItems: 'center',
              gap: 24,
              background: `${MICRO_CARBON_BG}, ${tone.bg}`,
              clipPath: chamferClip,
              padding: fromLeft ? '18px 40px 20px 24px' : '18px 24px 20px 40px',
              overflow: 'hidden',
              boxShadow:
                'inset 0 1px 0 rgba(255,255,255,0.28), inset 0 -10px 26px rgba(0,0,0,0.55)',
            }}
          >
            {/* Accent Side Pillar Bar */}
            <div
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: fromLeft ? 0 : undefined,
                right: fromLeft ? undefined : 0,
                width: 8,
                background: tone.metalFrame,
                boxShadow: `0 0 16px ${tone.railGlow}`,
              }}
            />

            {/* Top Studio Rim Specular Line + Moving Anamorphic Glint */}
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                height: 2,
                background:
                  'linear-gradient(90deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.48) 50%, rgba(255,255,255,0.08) 100%)',
              }}
            />
            {railGlintOpacity > 0.01 ? (
              <div
                style={{
                  position: 'absolute',
                  top: -3,
                  left: `${railGlintPct}%`,
                  transform: 'translateX(-50%)',
                  width: 190,
                  height: 8,
                  background:
                    'radial-gradient(ellipse at center, rgba(255,255,255,0.98) 0%, rgba(255,255,255,0.45) 38%, rgba(255,255,255,0) 75%)',
                  opacity: railGlintOpacity,
                  pointerEvents: 'none',
                }}
              />
            ) : null}

            {/* Animated Diagonal Glass Specular Sheen Sweeps */}
            <div
              style={{
                position: 'absolute',
                top: -40,
                bottom: -40,
                left: `${sheen1X}%`,
                width: 130,
                transform: 'skewX(-28deg)',
                background:
                  'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.22) 48%, rgba(255,255,255,0.34) 52%, rgba(255,255,255,0) 100%)',
                pointerEvents: 'none',
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: -40,
                bottom: -40,
                left: `${sheen2X}%`,
                width: 80,
                transform: 'skewX(-28deg)',
                background:
                  'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.14) 50%, rgba(255,255,255,0) 100%)',
                pointerEvents: 'none',
              }}
            />

            {/* Studio Monitor Beveled Avatar Frame */}
            <div
              style={{
                position: 'relative',
                padding: 3,
                background: tone.metalFrame,
                borderRadius: 4,
                flexShrink: 0,
                boxShadow: `0 8px 20px rgba(0,0,0,0.68), 0 0 14px ${tone.railGlow}`,
              }}
            >
              <div
                style={{
                  position: 'relative',
                  width: 108,
                  height: 108,
                  borderRadius: 2,
                  background: 'radial-gradient(circle at 50% 24%, #1E293B 0%, #070B14 100%)',
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'center',
                }}
              >
                <Img
                  src={staticFile(avatar)}
                  style={{
                    width: '132%',
                    height: '132%',
                    objectFit: 'cover',
                    objectPosition: 'top center',
                  }}
                />
                {/* Subtle studio glass inner rim */}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    boxShadow:
                      'inset 0 1px 0 rgba(255,255,255,0.35), inset 0 -16px 18px rgba(0,0,0,0.42)',
                    pointerEvents: 'none',
                  }}
                />
              </div>
            </div>

            {/* Text Stack */}
            <div
              style={{
                position: 'relative',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                textAlign: fromLeft ? 'left' : 'right',
              }}
            >
              {cutIn.badge ? (
                <div
                  style={{display: 'flex', justifyContent: fromLeft ? 'flex-start' : 'flex-end'}}
                >
                  <span
                    style={{
                      position: 'relative',
                      display: 'inline-block',
                      background: tone.badgeBg,
                      color: tone.badgeText,
                      fontFamily: THEME.monoFamily,
                      fontSize: 21,
                      fontWeight: 900,
                      padding: '4px 18px',
                      transform: 'skewX(-12deg)',
                      border: '1.5px solid rgba(255,255,255,0.6)',
                      boxShadow:
                        'inset 0 1px 0 rgba(255,255,255,0.65), 0 4px 12px rgba(0, 0, 0, 0.55)',
                      letterSpacing: '0.09em',
                    }}
                  >
                    <span style={{transform: 'skewX(12deg)', display: 'inline-block'}}>
                      {cutIn.badge}
                    </span>
                  </span>
                </div>
              ) : null}
              <div
                style={{
                  fontSize: 50,
                  fontWeight: 900,
                  color: tone.textColor,
                  lineHeight: 1.15,
                  fontFeatureSettings: '"palt" 1',
                  wordBreak: 'keep-all',
                  WebkitTextStroke: '5px #060913',
                  paintOrder: 'stroke fill',
                  textShadow: `0 4px 0 rgba(0, 0, 0, 0.9), 0 0 18px ${tone.railGlow}`,
                }}
              >
                {cutIn.text}
              </div>
              {cutIn.subtext ? (
                <div
                  style={{
                    fontSize: 25,
                    fontWeight: 800,
                    color: tone.subColor,
                    letterSpacing: '0.02em',
                    textShadow: '0 2px 6px rgba(0, 0, 0, 0.92)',
                  }}
                >
                  {cutIn.subtext}
                </div>
              ) : null}
            </div>

            {/* Bottom Live Broadcast Hold Progress Rail */}
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                height: 4,
                background: 'rgba(255,255,255,0.08)',
              }}
            >
              <div
                style={{
                  width: `${(holdProgress * 100).toFixed(2)}%`,
                  height: '100%',
                  marginLeft: fromLeft ? 0 : 'auto',
                  background: tone.metalFrame,
                  boxShadow: `0 0 12px ${tone.railGlow}`,
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Commercial Broadcast ImpactTelop Stamp
 * Studio spotlight + chamfered obsidian-metal sash + dual-layer foil typography + anamorphic impact flare
 */
const StampOverlay: React.FC<{
  stamp: DialogueStamp;
  durationFrames: number;
}> = ({stamp, durationFrames}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const tone = TONE_PALETTE[stamp.tone ?? 'accent'];

  const slam = spring({
    frame,
    fps,
    config: {damping: 15, stiffness: 320, mass: 0.42},
    durationInFrames: 10,
  });
  const exitFrames = 8;
  const exitProgress = interpolate(
    frame,
    [Math.max(10, durationFrames - exitFrames), durationFrames],
    [0, 1],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );

  const scale = interpolate(slam, [0, 1], [2.15, 1]) * interpolate(exitProgress, [0, 1], [1, 0.92]);
  const shakeDecay = frame < 7 ? 1 - frame / 7 : 0;
  const shakeX = Math.sin(frame * 2.9) * 9 * shakeDecay;
  const shakeY = Math.cos(frame * 3.2) * 4 * shakeDecay;
  const flashOpacity = interpolate(frame, [0, 1, 5], [0.28, 0.16, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const flareScaleX = interpolate(frame, [0, 3, 12], [0.2, 1.15, 1.45], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const flareOpacity = interpolate(frame, [0, 2, 11], [0.95, 0.85, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const sashSheenX = interpolate(frame, [4, 24], [-20, 120], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const opacity = interpolate(slam, [0, 0.25, 1], [0, 1, 1]) * (1 - exitProgress);

  return (
    <div
      style={{
        position: 'absolute',
        top: 84,
        left: 0,
        right: 0,
        bottom: 274,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
        background: `radial-gradient(ellipse 68% 58% at 50% 50%, ${tone.spotGlow} 0%, rgba(6, 10, 20, ${0.68 * opacity}) 62%, rgba(4, 7, 14, ${0.78 * opacity}) 100%)`,
      }}
    >
      <CutIn3DBurst
        mode="stamp"
        tone={stamp.tone ?? 'accent'}
        width={1920}
        height={722}
        durationFrames={durationFrames}
      />

      {flashOpacity > 0.005 ? (
        <AbsoluteFill
          style={{
            background: `radial-gradient(circle at 50% 50%, rgba(255,251,235,${flashOpacity}) 0%, rgba(255,251,235,0) 70%)`,
            pointerEvents: 'none',
          }}
        />
      ) : null}

      {/* Horizontal Broadcast Metallic Sash Band behind Impact Typography */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          height: 248,
          transform: `rotate(-2deg) scaleY(${interpolate(slam, [0, 1], [0.15, 1]).toFixed(3)})`,
          opacity: opacity * 0.96,
          background: `${MICRO_CARBON_BG}, ${tone.sashBg}`,
          overflow: 'hidden',
          boxShadow: `0 22px 60px rgba(0,0,0,0.68)`,
        }}
      >
        {/* Top & Bottom Brushed Metallic Hairlines */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: '6%',
            right: '6%',
            height: 3,
            background: tone.metalFrame,
            boxShadow: `0 0 18px ${tone.railGlow}`,
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: 0,
            left: '6%',
            right: '6%',
            height: 3,
            background: tone.metalFrame,
            boxShadow: `0 0 18px ${tone.railGlow}`,
          }}
        />
        {/* Diagonal Studio Specular Sheen across Sash */}
        <div
          style={{
            position: 'absolute',
            top: -50,
            bottom: -50,
            left: `${sashSheenX}%`,
            width: 180,
            transform: 'skewX(-30deg)',
            background:
              'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.22) 50%, rgba(255,255,255,0) 100%)',
          }}
        />
      </div>

      {/* Anamorphic Impact Flare Bar */}
      {flareOpacity > 0.01 ? (
        <div
          style={{
            position: 'absolute',
            left: '8%',
            right: '8%',
            height: 12,
            transform: `rotate(-2deg) scaleX(${flareScaleX.toFixed(3)})`,
            opacity: flareOpacity,
            background:
              'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.85) 35%, rgba(255,255,255,1) 50%, rgba(255,255,255,0.85) 65%, rgba(255,255,255,0) 100%)',
            filter: 'blur(2px)',
          }}
        />
      ) : null}

      {/* Dual-Layer Metallic Foil ImpactTelop Typography */}
      <div
        style={{
          position: 'relative',
          transform: `translate(${shakeX.toFixed(1)}px, ${shakeY.toFixed(1)}px) rotate(-2deg) scale(${scale.toFixed(3)})`,
          opacity,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          maxWidth: 1660,
          padding: '0 40px',
        }}
      >
        {stamp.label ? (
          <div style={{marginBottom: 14}}>
            <span
              style={{
                display: 'inline-block',
                background: tone.badgeBg,
                color: tone.badgeText,
                fontFamily: THEME.monoFamily,
                fontSize: 27,
                fontWeight: 900,
                padding: '6px 30px',
                transform: 'skewX(-12deg)',
                border: '2px solid rgba(255,255,255,0.72)',
                boxShadow: `inset 0 1px 0 rgba(255,255,255,0.75), 0 6px 18px rgba(0, 0, 0, 0.72), 0 0 16px ${tone.railGlow}`,
                letterSpacing: '0.11em',
              }}
            >
              <span style={{transform: 'skewX(12deg)', display: 'inline-block'}}>
                {stamp.label}
              </span>
            </span>
          </div>
        ) : null}

        {/* Stacked stroke-backing + metallic foil gradient fill for crisp commercial finish */}
        <div style={{position: 'relative', display: 'inline-block'}}>
          {/* Backing layer: thick dark outline + hard broadcast shadow */}
          <div
            aria-hidden="true"
            style={{
              fontSize: 104,
              fontWeight: 900,
              color: '#060913',
              lineHeight: 1.12,
              letterSpacing: '-0.02em',
              fontFeatureSettings: '"palt" 1',
              wordBreak: 'keep-all',
              WebkitTextStroke: '16px #060913',
              paintOrder: 'stroke fill',
              textShadow: `0 7px 0 ${tone.stampShadowAccent}, 0 14px 28px rgba(0, 0, 0, 0.92)`,
            }}
          >
            {stamp.bigText}
          </div>
          {/* Foreground layer: metallic foil gradient */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              fontSize: 104,
              fontWeight: 900,
              lineHeight: 1.12,
              letterSpacing: '-0.02em',
              fontFeatureSettings: '"palt" 1',
              wordBreak: 'keep-all',
              background: tone.foilGrad,
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
              filter: `drop-shadow(0 0 14px ${tone.railGlow})`,
            }}
          >
            {stamp.bigText}
          </div>
        </div>
      </div>
    </div>
  );
};

export const DialogueCueLayer: React.FC<{
  chapterId?: ChapterId;
  dialogue?: DialogueLine[];
  narrationOffset: number;
  narrationFrames: number;
  lead: CharacterProfile;
  junior: CharacterProfile;
  seConfig?: SeAudioConfig;
  enableAutoStepPop?: boolean;
}> = ({
  chapterId,
  dialogue = [],
  narrationOffset,
  narrationFrames,
  lead,
  junior,
  seConfig,
  enableAutoStepPop = true,
}) => {
  const {fps} = useVideoConfig();
  const timings = computeLineTimings(dialogue, narrationOffset, narrationFrames);
  if (timings.length === 0) return null;

  return (
    <AbsoluteFill
      style={{
        pointerEvents: 'none',
        fontFamily: THEME.fontFamily,
        zIndex: 40,
        isolation: 'isolate',
      }}
    >
      {timings.map((lt, idx) => {
        const line = lt.line;
        const profile = line.speaker === 'lead' ? lead : junior;
        const seSpec = inferLineSe(line, idx, enableAutoStepPop, chapterId);

        const cutInDelay = Math.min(
          Math.max(0, Math.round((line.cutIn?.delaySec ?? 0.04) * fps)),
          Math.max(0, lt.durationFrames - 45),
        );
        const cutInDuration = Math.min(
          Math.max(45, Math.round((line.cutIn?.durationSec ?? 3.4) * fps)),
          Math.max(30, lt.durationFrames - cutInDelay),
        );
        const cutInFromLeft =
          line.cutIn?.side !== undefined ? line.cutIn.side === 'left' : line.speaker === 'lead';

        const stampDelay = Math.min(
          Math.max(0, Math.round((line.stamp?.delaySec ?? 0.06) * fps)),
          Math.max(0, lt.durationFrames - 45),
        );
        const stampDuration = Math.min(
          Math.max(45, Math.round((line.stamp?.durationSec ?? 3.0) * fps)),
          Math.max(30, lt.durationFrames - stampDelay),
        );

        const visualDelay = line.stamp ? stampDelay : line.cutIn ? cutInDelay : 0;
        const seLeadFrames = line.stamp || line.cutIn ? 2 : 0;
        const seStart = Math.max(0, lt.startFrame + visualDelay - seLeadFrames);

        return (
          <React.Fragment key={idx}>
            {line.stamp ? (
              <Sequence from={lt.startFrame + stampDelay} durationInFrames={stampDuration}>
                <StampOverlay stamp={line.stamp} durationFrames={stampDuration} />
              </Sequence>
            ) : null}

            {line.cutIn ? (
              <Sequence from={lt.startFrame + cutInDelay} durationInFrames={cutInDuration}>
                <CutInBanner
                  cutIn={line.cutIn}
                  profile={profile}
                  emotion={line.emotion}
                  durationFrames={cutInDuration}
                  fromLeft={cutInFromLeft}
                />
              </Sequence>
            ) : null}

            {seSpec ? (
              <Sequence from={seStart} durationInFrames={getSeDurationFrames(seSpec.kind)}>
                <Audio src={getSeSource(seSpec.kind, seConfig)} volume={seSpec.volume} />
              </Sequence>
            ) : null}
          </React.Fragment>
        );
      })}
    </AbsoluteFill>
  );
};
