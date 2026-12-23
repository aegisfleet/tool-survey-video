import type React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import type {CharacterEmotion, SpeakerRole} from '../types';

export type MangaEmoteKind =
  'auto' | 'none' | 'lightbulb' | 'gloom' | 'sweat' | 'surprise' | 'question' | 'sparkle';

export type ResolvedMangaEmote = Exclude<MangaEmoteKind, 'auto' | 'none'>;

export function resolveMangaEmote(
  emotion: CharacterEmotion | undefined,
  explicit: MangaEmoteKind | undefined = 'auto',
): ResolvedMangaEmote | null {
  if (explicit === 'none') return null;
  if (explicit && explicit !== 'auto') return explicit;
  const e = (emotion ?? 'normal').toLowerCase();
  if (e === 'sad' || e === 'troubled' || e === 'gloom' || e === 'worried') {
    return 'gloom';
  }
  if (e === 'sparkle' || e === 'idea' || e === 'eureka') {
    return 'lightbulb';
  }
  if (e === 'surprised' || e === 'shock' || e === 'shocked') {
    return 'surprise';
  }
  if (e === 'thinking' || e === 'curious' || e === 'question') {
    return 'question';
  }
  if (e === 'caution' || e === 'serious' || e === 'nervous' || e === 'sweat') {
    return 'sweat';
  }
  if (e === 'confident' || e === 'happy' || e === 'playful' || e === 'excited') {
    return 'sparkle';
  }
  return null;
}

export const MangaEmoteOverlay: React.FC<{
  speakerRole: SpeakerRole;
  emotion?: CharacterEmotion;
  mangaEmote?: MangaEmoteKind;
  isSpeaking: boolean;
  elapsedInLine: number;
  audioFrames: number;
  width: number;
  height: number;
  /** Side of the head where the emote appears ('right' = inner side for left char, 'left' = inner side for right char). */
  side?: 'left' | 'right';
  /** Keep emote visible for the full line/phase (e.g. opener hook) instead of auto-fading after ~3.2s. */
  persist?: boolean;
}> = ({
  speakerRole,
  emotion,
  mangaEmote = 'auto',
  isSpeaking,
  elapsedInLine,
  audioFrames,
  height,
  side,
  persist = false,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const kind = resolveMangaEmote(emotion, mangaEmote);
  if (!kind || !isSpeaking || elapsedInLine < 0) {
    return null;
  }

  const delayFrames = 1;
  const localT = elapsedInLine - delayFrames;
  if (localT < 0) return null;

  // Snappy Japanese manga/variety tempo: pop in briskly and vanish cleanly (~1.5s dialogue, ~1.8s opener)
  const holdFrames = persist
    ? Math.min(Math.max(36, audioFrames - 10), 46)
    : Math.min(Math.max(30, audioFrames - 10), 38);
  const exitFrames = 8;
  if (localT > holdFrames + exitFrames) return null;

  const pop = spring({
    frame: localT,
    fps,
    config: {damping: 12, stiffness: 280, mass: 0.65},
  });

  const fadeOut =
    localT > holdFrames
      ? interpolate(localT, [holdFrames, holdFrames + exitFrames], [1, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : 1;

  const exitScale =
    localT > holdFrames
      ? interpolate(localT, [holdFrames, holdFrames + exitFrames], [1, 0.78], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : 1;

  const resolvedSide: 'left' | 'right' = side ?? (speakerRole === 'lead' ? 'right' : 'left');
  const dir = resolvedSide === 'right' ? 1 : -1;

  // Height-based scale keeps placement accurate regardless of wide Live2D canvases (e.g. 760x380 vs 380x274)
  const unit = Math.max(180, height);
  const badgeSize = Math.round(unit * 0.34);

  const opacity = Math.min(1, pop * 1.4) * fadeOut;

  // 1. GLOOM: 青い縦線（ガーン線）＋冷や汗
  if (kind === 'gloom') {
    const gloomW = Math.round(unit * 0.46);
    const gloomH = Math.round(unit * 0.44);
    const slideY = interpolate(pop, [0, 1], [-gloomH * 0.28, 0]);
    const shiverY = Math.sin(frame * 0.42) * 1.6;
    const dropSlide = interpolate(localT, [2, 38], [0, unit * 0.055], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const uid = `gloom-${speakerRole}-${resolvedSide}`;

    return (
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: Math.round(unit * 0.07),
          width: gloomW,
          height: gloomH,
          marginLeft: Math.round(-gloomW / 2 + dir * unit * 0.22),
          pointerEvents: 'none',
          opacity,
          transform: `translateY(${(slideY + shiverY).toFixed(2)}px) scale(${exitScale.toFixed(3)})`,
          transformOrigin: 'top center',
          zIndex: 8,
        }}
      >
        <svg
          width="100%"
          height="100%"
          viewBox="0 0 160 150"
          fill="none"
          style={{overflow: 'visible', filter: 'drop-shadow(0 3px 10px rgba(14, 165, 233, 0.35))'}}
        >
          <defs>
            <radialGradient id={`${uid}-aura`} cx="50%" cy="42%" r="48%">
              <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.42" />
              <stop offset="55%" stopColor="#0EA5E9" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#0284C7" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`${uid}-line`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1E3A8A" stopOpacity="0" />
              <stop offset="18%" stopColor="#2563EB" stopOpacity="0.95" />
              <stop offset="58%" stopColor="#38BDF8" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#7DD3FC" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={`${uid}-drop`} x1="0.3" y1="0" x2="0.7" y2="1">
              <stop offset="0%" stopColor="#E0F2FE" />
              <stop offset="45%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#0284C7" />
            </linearGradient>
          </defs>

          {/* Soft feathered manga gloom aura (no hard rectangular edges) */}
          <ellipse cx="80" cy="64" rx="70" ry="56" fill={`url(#${uid}-aura)`} />

          {/* 7 classic staggered tapered vertical manga gloom lines (ガーン線) */}
          {[
            {x: 24, y0: 14, w: 5.0, h: 92, d: 0},
            {x: 41, y0: 4, w: 7.5, h: 122, d: 2},
            {x: 60, y0: 18, w: 4.5, h: 86, d: 1},
            {x: 78, y0: 2, w: 8.5, h: 132, d: 3},
            {x: 98, y0: 12, w: 5.5, h: 108, d: 1},
            {x: 116, y0: 6, w: 7.0, h: 116, d: 2},
            {x: 134, y0: 20, w: 4.5, h: 82, d: 4},
          ].map((ln, idx) => {
            const prog = interpolate(localT - ln.d, [0, 10], [0.18, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });
            const y1 = ln.y0 + ln.h * prog;
            const cx = ln.x + ln.w / 2;
            const yMid = ln.y0 + ln.h * prog * 0.24;
            return (
              <g key={idx}>
                <path
                  d={`M ${cx} ${ln.y0} L ${ln.x + ln.w} ${yMid} L ${ln.x + ln.w * 0.72} ${y1} L ${cx} ${y1 + 6} L ${ln.x + ln.w * 0.28} ${y1} L ${ln.x} ${yMid} Z`}
                  fill={`url(#${uid}-line)`}
                />
                <line
                  x1={cx}
                  y1={yMid}
                  x2={cx}
                  y2={ln.y0 + ln.h * prog * 0.78}
                  stroke="#BAE6FD"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeOpacity="0.65"
                />
              </g>
            );
          })}

          {/* Glossy blue sweatdrop sliding down on outer temple */}
          <g
            transform={`translate(${resolvedSide === 'right' ? 128 : 4}, ${(44 + dropSlide * (150 / gloomH)).toFixed(1)})`}
          >
            <path
              d="M 14 2 C 14 2 27 21 27 31 C 27 39 21 45 14 45 C 7 45 1 39 1 31 C 1 21 14 2 14 2 Z"
              fill={`url(#${uid}-drop)`}
              stroke="#0B1120"
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            <path
              d="M 9 23 C 7.5 28 8 33 10.5 36"
              stroke="#FFFFFF"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <circle cx="10.5" cy="17" r="1.8" fill="#FFFFFF" />
          </g>
        </svg>
      </div>
    );
  }

  // 2. LIGHTBULB: ピコーン！ひらめき電球マーク
  if (kind === 'lightbulb') {
    const size = Math.round(unit * 0.38);
    const scale = interpolate(pop, [0, 1], [0.2, 1]) * exitScale;
    const tilt = interpolate(pop, [0, 0.7, 1], [-18 * dir, 7 * dir, 4 * dir]);
    const bob = Math.sin(frame * 0.22) * 3;
    const rayPulse = 0.86 + Math.sin(frame * 0.36) * 0.14;
    const rayBurst = interpolate(localT, [0, 12], [0.45, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const uid = `bulb-${speakerRole}-${resolvedSide}`;

    return (
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: Math.round(-unit * 0.06),
          width: size,
          height: size,
          marginLeft: Math.round(-size / 2 + dir * unit * 0.32),
          pointerEvents: 'none',
          opacity,
          transform: `translateY(${bob.toFixed(2)}px) rotate(${tilt.toFixed(2)}deg) scale(${scale.toFixed(3)})`,
          transformOrigin: 'center 75%',
          zIndex: 9,
        }}
      >
        <svg
          width="100%"
          height="100%"
          viewBox="0 0 140 140"
          fill="none"
          style={{
            overflow: 'visible',
            filter:
              'drop-shadow(0 0 14px rgba(250, 204, 21, 0.75)) drop-shadow(0 4px 8px rgba(0, 0, 0, 0.55))',
          }}
        >
          <defs>
            <radialGradient id={`${uid}-glow`} cx="50%" cy="46%" r="50%">
              <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.65" />
              <stop offset="65%" stopColor="#FACC15" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={`${uid}-glass`} cx="42%" cy="34%" r="58%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="32%" stopColor="#FEF08A" />
              <stop offset="76%" stopColor="#FACC15" />
              <stop offset="100%" stopColor="#F59E0B" />
            </radialGradient>
          </defs>

          {/* Soft golden halo */}
          <circle cx="70" cy="64" r={56 * rayPulse} fill={`url(#${uid}-glow)`} />

          {/* 8 snappy manga flash rays (ピコーン！) */}
          <g
            transform={`translate(70, 62) scale(${(rayBurst * rayPulse).toFixed(3)}) translate(-70, -62)`}
          >
            {[
              {a: -90, r1: 41, r2: 60, w: 5.2},
              {a: -52, r1: 42, r2: 57, w: 4.4},
              {a: -128, r1: 42, r2: 57, w: 4.4},
              {a: -15, r1: 42, r2: 56, w: 4.6},
              {a: -165, r1: 42, r2: 56, w: 4.6},
              {a: 20, r1: 43, r2: 53, w: 3.8},
              {a: 160, r1: 43, r2: 53, w: 3.8},
            ].map((ray, idx) => {
              const rad = (ray.a * Math.PI) / 180;
              const x1 = 70 + Math.cos(rad) * ray.r1;
              const y1 = 62 + Math.sin(rad) * ray.r1;
              const x2 = 70 + Math.cos(rad) * ray.r2;
              const y2 = 62 + Math.sin(rad) * ray.r2;
              return (
                <g key={idx}>
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#0B1120"
                    strokeWidth={ray.w + 3.6}
                    strokeLinecap="round"
                  />
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#FEF08A"
                    strokeWidth={ray.w}
                    strokeLinecap="round"
                  />
                </g>
              );
            })}
          </g>

          {/* Bulb glass silhouette */}
          <path
            d="M 70 28 C 51 28 38 42 38 59 C 38 71 45 80 51 87 C 54 91 55 95 55 98 L 85 98 C 85 95 86 91 89 87 C 95 80 102 71 102 59 C 102 42 89 28 70 28 Z"
            fill={`url(#${uid}-glass)`}
            stroke="#0B1120"
            strokeWidth="5"
            strokeLinejoin="round"
          />

          {/* Glass specular crescent */}
          <path
            d="M 50 56 C 50 45 57 38 66 37"
            stroke="#FFFFFF"
            strokeWidth="4.2"
            strokeLinecap="round"
          />

          {/* Filament M-loop */}
          <path
            d="M 61 95 L 61 74 L 66 64 L 70 72 L 74 64 L 79 74 L 79 95"
            stroke="#B45309"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />

          {/* Metallic screw base */}
          <rect
            x="55"
            y="98"
            width="30"
            height="8"
            rx="3"
            fill="#CBD5E1"
            stroke="#0B1120"
            strokeWidth="4"
          />
          <rect
            x="58"
            y="106"
            width="24"
            height="7"
            rx="3"
            fill="#94A3B8"
            stroke="#0B1120"
            strokeWidth="4"
          />
          <path
            d="M 63 113 L 77 113 L 73 120 L 67 120 Z"
            fill="#475569"
            stroke="#0B1120"
            strokeWidth="3.6"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    );
  }

  // 3. SURPRISE: 漫画風「！！」衝撃マーク
  if (kind === 'surprise') {
    const size = badgeSize;
    const scale = interpolate(pop, [0, 1], [0.25, 1]) * exitScale;
    const jitter =
      localT < 14 ? Math.sin(localT * 2.4) * interpolate(localT, [0, 14], [4.5, 0]) : 0;
    const uid = `surp-${speakerRole}-${resolvedSide}`;

    return (
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: Math.round(-unit * 0.02),
          width: size,
          height: size,
          marginLeft: Math.round(-size / 2 + dir * unit * 0.27),
          pointerEvents: 'none',
          opacity,
          transform: `translate(${jitter.toFixed(1)}px, ${(-Math.abs(jitter) * 0.5).toFixed(1)}px) scaleX(${dir}) rotate(10deg) scale(${scale.toFixed(3)})`,
          transformOrigin: 'center bottom',
          zIndex: 9,
        }}
      >
        <svg
          width="100%"
          height="100%"
          viewBox="0 0 120 120"
          fill="none"
          style={{
            overflow: 'visible',
            filter: 'drop-shadow(0 4px 10px rgba(239, 68, 68, 0.55))',
          }}
        >
          <defs>
            <linearGradient id={`${uid}-fill`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="48%" stopColor="#FB923C" />
              <stop offset="100%" stopColor="#EF4444" />
            </linearGradient>
          </defs>
          {/* Shock speed lines */}
          {[
            [14, 24, 26, 34],
            [104, 18, 92, 30],
            [108, 62, 94, 60],
          ].map(([x1, y1, x2, y2], i) => (
            <g key={i}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="#0B1120"
                strokeWidth="7"
                strokeLinecap="round"
              />
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="#FEF08A"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            </g>
          ))}
          {/* Left exclamation */}
          <g transform="rotate(-7 44 60)">
            <path
              d="M 32 16 L 54 16 L 49 74 L 37 74 Z"
              fill={`url(#${uid}-fill)`}
              stroke="#0B1120"
              strokeWidth="6"
              strokeLinejoin="round"
            />
            <circle
              cx="43"
              cy="94"
              r="10.5"
              fill={`url(#${uid}-fill)`}
              stroke="#0B1120"
              strokeWidth="6"
            />
          </g>
          {/* Right exclamation */}
          <g transform="rotate(8 78 60)">
            <path
              d="M 66 22 L 88 22 L 83 76 L 71 76 Z"
              fill={`url(#${uid}-fill)`}
              stroke="#0B1120"
              strokeWidth="6"
              strokeLinejoin="round"
            />
            <circle
              cx="77"
              cy="96"
              r="10"
              fill={`url(#${uid}-fill)`}
              stroke="#0B1120"
              strokeWidth="6"
            />
          </g>
        </svg>
      </div>
    );
  }

  // 4. QUESTION: 漫画風「？」ハテナマーク
  if (kind === 'question') {
    const size = badgeSize;
    const scale = interpolate(pop, [0, 1], [0.25, 1]) * exitScale;
    const sway = Math.sin(frame * 0.16) * 7 + dir * 6;
    const bob = Math.sin(frame * 0.2) * 3.5;
    const uid = `quest-${speakerRole}-${resolvedSide}`;

    return (
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: Math.round(-unit * 0.02),
          width: size,
          height: size,
          marginLeft: Math.round(-size / 2 + dir * unit * 0.26),
          pointerEvents: 'none',
          opacity,
          transform: `translateY(${bob.toFixed(2)}px) rotate(${sway.toFixed(2)}deg) scale(${scale.toFixed(3)})`,
          transformOrigin: 'center 85%',
          zIndex: 9,
        }}
      >
        <svg
          width="100%"
          height="100%"
          viewBox="0 0 120 120"
          fill="none"
          style={{
            overflow: 'visible',
            filter: 'drop-shadow(0 4px 10px rgba(56, 189, 248, 0.55))',
          }}
        >
          <defs>
            <linearGradient id={`${uid}-fill`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="48%" stopColor="#7DD3FC" />
              <stop offset="100%" stopColor="#0284C7" />
            </linearGradient>
          </defs>
          {/* Thick comic question mark */}
          <path
            d="M 35 44 C 35 25 50 15 67 15 C 86 15 98 27 98 42 C 98 55 89 61 78 66 C 72 69 70 72 70 78 L 54 78 C 54 65 59 59 69 54 C 76 50 80 47 80 41 C 80 34 74 30 66 30 C 57 30 52 36 52 44 Z"
            fill={`url(#${uid}-fill)`}
            stroke="#0B1120"
            strokeWidth="6"
            strokeLinejoin="round"
          />
          <circle
            cx="62"
            cy="98"
            r="10.5"
            fill={`url(#${uid}-fill)`}
            stroke="#0B1120"
            strokeWidth="6"
          />
        </svg>
      </div>
    );
  }

  // 5. SWEAT: 冷や汗（焦り・注意・真剣）
  if (kind === 'sweat') {
    const size = Math.round(unit * 0.28);
    const scale = interpolate(pop, [0, 1], [0.3, 1]) * exitScale;
    const dripY = interpolate(localT, [0, 36], [0, unit * 0.055], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const uid = `sweat-${speakerRole}-${resolvedSide}`;

    return (
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: Math.round(unit * 0.06),
          width: size,
          height: size,
          marginLeft: Math.round(-size / 2 + dir * unit * 0.24),
          pointerEvents: 'none',
          opacity,
          transform: `translateY(${dripY.toFixed(2)}px) rotate(${dir * 6}deg) scale(${scale.toFixed(3)})`,
          transformOrigin: 'top center',
          zIndex: 9,
        }}
      >
        <svg
          width="100%"
          height="100%"
          viewBox="0 0 90 110"
          fill="none"
          style={{
            overflow: 'visible',
            filter: 'drop-shadow(0 4px 8px rgba(14, 165, 233, 0.5))',
          }}
        >
          <defs>
            <linearGradient id={`${uid}-drop`} x1="0.25" y1="0" x2="0.75" y2="1">
              <stop offset="0%" stopColor="#F0F9FF" />
              <stop offset="45%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#0284C7" />
            </linearGradient>
          </defs>
          <path
            d="M 45 8 C 45 8 76 50 76 72 C 76 90 62 103 45 103 C 28 103 14 90 14 72 C 14 50 45 8 45 8 Z"
            fill={`url(#${uid}-drop)`}
            stroke="#0B1120"
            strokeWidth="6"
            strokeLinejoin="round"
          />
          <path
            d="M 32 58 C 28 69 30 80 37 87"
            stroke="#FFFFFF"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          <circle cx="35" cy="43" r="3.6" fill="#FFFFFF" />
        </svg>
      </div>
    );
  }

  // 6. SPARKLE: キラキラ星（嬉しい・自信・おすすめ）
  const size = Math.round(unit * 0.34);
  const scale = interpolate(pop, [0, 1], [0.25, 1]) * exitScale;
  const s1 = 0.85 + Math.sin(frame * 0.28) * 0.18;
  const s2 = 0.82 + Math.sin(frame * 0.28 + 1.8) * 0.2;
  const s3 = 0.8 + Math.sin(frame * 0.28 + 3.4) * 0.22;

  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        top: Math.round(-unit * 0.02),
        width: size,
        height: size,
        marginLeft: Math.round(-size / 2 + dir * unit * 0.26),
        pointerEvents: 'none',
        opacity,
        transform: `scaleX(${dir}) scale(${scale.toFixed(3)})`,
        transformOrigin: 'center center',
        zIndex: 9,
      }}
    >
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 120 120"
        fill="none"
        style={{
          overflow: 'visible',
          filter: 'drop-shadow(0 0 10px rgba(250, 204, 21, 0.7))',
        }}
      >
        {/* Main golden 4-point manga sparkle */}
        <g transform={`translate(56, 56) scale(${s1.toFixed(3)}) translate(-56, -56)`}>
          <path
            d="M 56 14 C 59 42 70 53 98 56 C 70 59 59 70 56 98 C 53 70 42 59 14 56 C 42 53 53 42 56 14 Z"
            fill="#FEF08A"
            stroke="#0B1120"
            strokeWidth="4.6"
            strokeLinejoin="round"
          />
          <circle cx="56" cy="56" r="5" fill="#FFFFFF" />
        </g>
        {/* Top-right white star */}
        <g transform={`translate(94, 24) scale(${s2.toFixed(3)}) translate(-94, -24)`}>
          <path
            d="M 94 6 C 96 18 100 22 112 24 C 100 26 96 30 94 42 C 92 30 88 26 76 24 C 88 22 92 18 94 6 Z"
            fill="#FFFFFF"
            stroke="#0B1120"
            strokeWidth="3.6"
            strokeLinejoin="round"
          />
        </g>
        {/* Bottom-left cyan-tinted mini star */}
        <g transform={`translate(22, 92) scale(${s3.toFixed(3)}) translate(-22, -92)`}>
          <path
            d="M 22 77 C 23.5 87 27 90.5 37 92 C 27 93.5 23.5 97 22 107 C 20.5 97 17 93.5 7 92 C 17 90.5 20.5 87 22 77 Z"
            fill="#BAE6FD"
            stroke="#0B1120"
            strokeWidth="3.4"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    </div>
  );
};
