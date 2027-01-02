import {noise2D} from '@remotion/noise';
import {Underline} from '@remotion/rough-notation';
import type React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {CheckIcon} from './Icons';

// Highlight key phrases (quoted text, numbers+units, 無料/不要/OSS, and tech names) with kinetic pop
export const KEYWORD_PATTERN =
  /(「[^」]{1,18}」|『[^』]{1,18}』|[¥$￥]\d+(?:,\d{3})*(?:\.\d+)?|\d+(?:,\d{3})*(?:\.\d+)?(?:\+|％|%|倍|秒間|秒(?![間])|分割|分間|分(?![割野岐布解析離散子母類間])|時間|万円|億円|万超え|万超|円|ドル|種類|種(?![類])|個|件|段階|言語|バイナリ|サービス)|完全無料|無料|Docker不要|アカウント不要|課金ゼロ|OSS|MIT|CC0|Rust製|AIエージェント)/g;

export const KineticSubtitleText: React.FC<{
  text: string;
  localFrame: number;
  lineStartFrame: number;
  audioFrames?: number;
  accentColor?: string;
  baseColor?: string;
}> = ({
  text,
  localFrame,
  lineStartFrame,
  audioFrames = 0,
  accentColor = '#FFD60A',
  baseColor = '#FFFFFF',
}) => {
  const {fps} = useVideoConfig();
  const elapsed = Math.max(0, localFrame - lineStartFrame);
  const parts = text.split(KEYWORD_PATTERN);

  // Reading-position progress (0 -> 1 over 94% of spoken audio duration)
  const useSweep = audioFrames > 10;
  const readProgress = useSweep
    ? Math.max(0, Math.min(1.06, elapsed / Math.max(1, audioFrames * 0.94)))
    : 1.06;
  const totalChars = Math.max(1, Array.from(text).length);

  let charCursor = 0;
  let kwIndex = 0;

  return (
    <>
      {parts.map((part, idx) => {
        if (!part) return null;
        const chars = Array.from(part);
        const partStart = charCursor;
        const partMidRatio = (partStart + chars.length * 0.45) / totalChars;
        charCursor += chars.length;

        KEYWORD_PATTERN.lastIndex = 0;
        const isKw = KEYWORD_PATTERN.test(part);
        KEYWORD_PATTERN.lastIndex = 0;

        if (!isKw) {
          if (!useSweep) {
            return (
              <span key={idx} style={{color: baseColor}}>
                {part}
              </span>
            );
          }
          // Split non-keyword text into spoken / reading-head / upcoming spans (zero per-char DOM bloat)
          const spokenCount = Math.max(
            0,
            Math.min(chars.length, Math.floor(readProgress * totalChars) - partStart),
          );
          const headCount = Math.max(
            0,
            Math.min(
              chars.length - spokenCount,
              Math.ceil((readProgress + 0.045) * totalChars) - (partStart + spokenCount),
            ),
          );
          const spokenStr = chars.slice(0, spokenCount).join('');
          const headStr = chars.slice(spokenCount, spokenCount + headCount).join('');
          const upcomingStr = chars.slice(spokenCount + headCount).join('');
          return (
            <span key={idx}>
              {spokenStr ? <span style={{color: baseColor}}>{spokenStr}</span> : null}
              {headStr ? (
                <span
                  style={{
                    color: '#FFFBEB',
                    textShadow: '0 0 12px rgba(255, 214, 10, 0.55), 3px 3px 0 rgba(0, 0, 0, 0.9)',
                  }}
                >
                  {headStr}
                </span>
              ) : null}
              {upcomingStr ? (
                <span style={{color: 'rgba(203, 213, 225, 0.56)'}}>{upcomingStr}</span>
              ) : null}
            </span>
          );
        }

        // Trigger keyword pop right as the speaker reaches it (or early fallback if no audioFrames)
        const triggerFrame = useSweep
          ? Math.max(2, Math.round((partStart / totalChars) * audioFrames * 0.92))
          : 4 + kwIndex * 5;
        kwIndex += 1;
        const reached = !useSweep || readProgress + 0.03 >= partMidRatio;
        const pop = spring({
          frame: Math.max(0, elapsed - triggerFrame),
          fps,
          config: {damping: 14, stiffness: 260, mass: 0.65},
        });
        const scale = reached ? interpolate(pop, [0, 0.65, 1], [0.96, 1.06, 1.0]) : 1.0;
        const isPrimaryKw = kwIndex === 1;
        const underlineProgress = interpolate(elapsed - triggerFrame, [0, 12], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
        const inner = (
          <span
            style={{
              display: 'inline-block',
              color: reached ? accentColor : 'rgba(255, 214, 10, 0.5)',
              fontWeight: 900,
              transform: `scale(${scale.toFixed(3)})`,
              transformOrigin: 'center bottom',
              textShadow: reached
                ? '0 0 14px rgba(255, 214, 10, 0.36), 3px 3px 0 rgba(0, 0, 0, 0.9)'
                : '3px 3px 0 rgba(0, 0, 0, 0.78)',
              padding: '0 2px',
            }}
          >
            {part}
          </span>
        );
        if (isPrimaryKw && underlineProgress > 0.02) {
          return (
            <Underline
              key={idx}
              progress={underlineProgress}
              color={accentColor}
              strokeWidth={3.5}
              padding={{top: 2}}
              seed={1}
              style={{display: 'inline-block'}}
            >
              {inner}
            </Underline>
          );
        }
        return (
          <span key={idx} style={{display: 'inline-block'}}>
            {inner}
          </span>
        );
      })}
    </>
  );
};

// Diagonal light sheen sweeping across an active card for subtle PV-level polish
export const ShineSweep: React.FC<{
  active: boolean;
  triggerFrame?: number;
  durationFrames?: number;
}> = ({active, triggerFrame = 0, durationFrames = 16}) => {
  const frame = useCurrentFrame();
  if (!active) return null;
  const elapsed = frame - triggerFrame;
  if (elapsed < 0 || elapsed > durationFrames) return null;
  const p = elapsed / durationFrames;
  const leftPct = interpolate(p, [0, 1], [-45, 135]);
  const opacity = interpolate(p, [0, 0.25, 0.75, 1], [0, 0.34, 0.34, 0]);
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        borderRadius: 'inherit',
        pointerEvents: 'none',
        zIndex: 8,
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: '-30%',
          bottom: '-30%',
          left: `${leftPct.toFixed(1)}%`,
          width: '32%',
          transform: 'skewX(-22deg)',
          background:
            'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,251,235,0.85) 50%, rgba(255,255,255,0) 100%)',
          opacity,
        }}
      />
    </div>
  );
};

// Crisp damped micro camera shake for surprised/alert/impact dialogue beats
export const MicroShakeContainer: React.FC<{
  active: boolean;
  localFrame: number;
  lineStartFrame: number;
  children: React.ReactNode;
}> = ({active, localFrame, lineStartFrame, children}) => {
  const elapsed = localFrame - lineStartFrame;
  if (!active || elapsed < 0 || elapsed > 9) {
    return <AbsoluteFill>{children}</AbsoluteFill>;
  }
  const decay = Math.max(0, 1 - elapsed / 9);
  const dx = Math.sin(elapsed * 2.4) * 5.5 * decay;
  const dy = Math.cos(elapsed * 3.1) * 3.5 * decay;
  const rot = Math.sin(elapsed * 2.8) * 0.35 * decay;
  return (
    <AbsoluteFill
      style={{
        transform: `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) rotate(${rot.toFixed(2)}deg)`,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

// Typewriter command line with blinking cursor and completion check badge
export const TypewriterCommand: React.FC<{
  command: string;
  startFrame: number;
  charsPerFrame?: number;
  fontSize?: number;
}> = ({command, startFrame, charsPerFrame = 1.4, fontSize = 26}) => {
  const frame = useCurrentFrame();
  const elapsed = Math.max(0, frame - startFrame);
  const visibleCount = Math.min(command.length, Math.floor(elapsed * charsPerFrame));
  const done = visibleCount >= command.length;
  const cursorVisible = !done || Math.floor(frame / 10) % 2 === 0;

  const checkSize = Math.max(14, Math.round(fontSize * 0.68));
  return (
    <span
      style={{
        position: 'relative',
        display: 'block',
        width: '100%',
        fontSize,
        lineHeight: 1.4,
        overflowWrap: 'anywhere',
        wordBreak: 'break-word',
      }}
    >
      {/* Invisible full-text ghost reserves final wrapped height including CheckIcon from frame 0 */}
      <span aria-hidden style={{visibility: 'hidden'}}>
        {command}
        <span
          style={{
            display: 'inline-block',
            marginLeft: 6,
            width: checkSize + 4,
            height: checkSize,
            verticalAlign: 'middle',
          }}
        />
      </span>
      <span style={{position: 'absolute', inset: 0}}>
        <span>{command.slice(0, visibleCount)}</span>
        {!done && cursorVisible && (
          <span
            style={{
              display: 'inline-block',
              width: Math.max(7, Math.round(fontSize * 0.4)),
              height: Math.round(fontSize * 1.0),
              backgroundColor: '#F59E0B',
              verticalAlign: 'text-bottom',
              marginLeft: 4,
            }}
          />
        )}
        {done && (
          <span
            style={{
              marginLeft: 6,
              fontSize: Math.max(14, Math.round(fontSize * 0.68)),
              fontWeight: 800,
              color: '#34D399',
            }}
          >
            <CheckIcon
              size={Math.max(14, Math.round(fontSize * 0.68))}
              color="#34D399"
              strokeWidth={3.2}
              style={{display: 'inline-block', verticalAlign: 'middle'}}
            />
          </span>
        )}
      </span>
    </span>
  );
};

// Subtle twinkling sparkle particles for Closing / CTA moments
const SPARKLE_SEEDS = [
  {x: 12, y: 18, size: 16, phase: 0},
  {x: 86, y: 14, size: 14, phase: 11},
  {x: 78, y: 38, size: 18, phase: 23},
  {x: 18, y: 54, size: 12, phase: 31},
  {x: 89, y: 66, size: 15, phase: 17},
  {x: 28, y: 24, size: 11, phase: 41},
];

export const SparkleOverlay: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{pointerEvents: 'none', zIndex: 18}}>
      {SPARKLE_SEEDS.map((sp, i) => {
        const wave = 0.5 + 0.5 * Math.sin((frame + sp.phase) * 0.14);
        const opacity = 0.15 + wave * 0.65;
        const scale = 0.65 + wave * 0.55;
        return (
          <svg
            key={i}
            width={sp.size * 2}
            height={sp.size * 2}
            viewBox="0 0 24 24"
            style={{
              position: 'absolute',
              left: `${sp.x}%`,
              top: `${sp.y}%`,
              opacity,
              transform: `scale(${scale.toFixed(2)}) rotate(${((frame + sp.phase) * 1.5) % 360}deg)`,
            }}
          >
            <path
              d="M12 1 L14.6 9.4 L23 12 L14.6 14.6 L12 23 L9.4 14.6 L1 12 L9.4 9.4 Z"
              fill={i % 2 === 0 ? '#F59E0B' : '#FFFBEB'}
            />
          </svg>
        );
      })}
    </AbsoluteFill>
  );
};

// Push-cut + velocity-smear whip-pan (right-to-left for natural Japanese reading flow)
export const ChapterSlideIn: React.FC<{
  enabled?: boolean;
  durationFrames?: number;
  children: React.ReactNode;
}> = ({enabled = true, durationFrames = 10, children}) => {
  const frame = useCurrentFrame();
  if (!enabled || frame >= durationFrames) {
    return <AbsoluteFill>{children}</AbsoluteFill>;
  }
  const raw = Math.max(0, Math.min(1, frame / durationFrames));
  const eased = 1 - (1 - raw) ** 3;
  const translateX = (1 - eased) * 140;
  // Velocity-proportional horizontal smear (render-cheap WhipPan without heavy blur filter)
  const smearScaleX = 1 + Math.sin(raw * Math.PI) * 0.12;
  const punchScale = interpolate(raw, [0, 0.5, 1], [1.045, 1.01, 1]);
  const opacity = interpolate(raw, [0, 0.35, 1], [0.35, 0.96, 1]);
  const flashOpacity = interpolate(frame, [0, 1, 3], [0.16, 0.08, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const lineOpacity = interpolate(raw, [0, 0.35, 1], [0.85, 0.55, 0]);
  return (
    <AbsoluteFill>
      <AbsoluteFill
        style={{
          transform: `translateX(${translateX.toFixed(1)}px) scaleX(${smearScaleX.toFixed(3)}) scale(${punchScale.toFixed(3)})`,
          transformOrigin: 'center center',
          opacity,
        }}
      >
        {children}
      </AbsoluteFill>
      {flashOpacity > 0.005 ? (
        <AbsoluteFill
          style={{
            backgroundColor: '#FFFBEB',
            opacity: flashOpacity,
            pointerEvents: 'none',
            zIndex: 41,
          }}
        />
      ) : null}
      <div
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          right: `${(eased * 100).toFixed(1)}%`,
          width: 4,
          backgroundColor: '#FFD60A',
          boxShadow: '0 0 18px rgba(255, 214, 10, 0.85)',
          opacity: lineOpacity,
          pointerEvents: 'none',
          zIndex: 42,
        }}
      />
    </AbsoluteFill>
  );
};

// Subtle deterministic organic studio camera drift via @remotion/noise (avoids dead-frozen slides)
export const computeOrganicDrift = (frame: number, seed = 'stage') => {
  const dx = noise2D(`${seed}-x`, frame * 0.012, 0) * 2.2;
  const dy = noise2D(`${seed}-y`, 0, frame * 0.012) * 1.8;
  const rot = noise2D(`${seed}-r`, frame * 0.009, 1.7) * 0.12;
  return {dx, dy, rot};
};

// ---------------------------------------------------------------------------
// Wave 1 Motion Graphics Pack (18 Shape Transition, 23 Glitch, 05 Mask Reveal,
// 03 Burst Accent, 10/11 Overshoot + Squash & Stretch)
// ---------------------------------------------------------------------------

const diagonalClipPolygon = (sRaw: number): string => {
  const s = Math.max(0, Math.min(2, sRaw));
  if (s <= 1) {
    const p = (s * 100).toFixed(2);
    return `polygon(0% 0%, ${p}% 0%, 0% ${p}%)`;
  }
  const p = ((s - 1) * 100).toFixed(2);
  return `polygon(0% 0%, 100% 0%, 100% ${p}%, ${p}% 100%, 0% 100%)`;
};

const diagonalBandPoints = (
  sTrailRaw: number,
  sLeadRaw: number,
  width: number,
  height: number,
): string | null => {
  const s1 = Math.max(0, Math.min(2, sTrailRaw));
  const s2 = Math.max(0, Math.min(2, sLeadRaw));
  if (s2 <= s1 + 0.002) return null;

  const ptTR = (s: number): [number, number] =>
    s <= 1 ? [s * width, 0] : [width, (s - 1) * height];
  const ptLB = (s: number): [number, number] =>
    s <= 1 ? [0, s * height] : [(s - 1) * width, height];

  const pts: Array<[number, number]> = [ptTR(s1)];
  if (s1 < 1 && s2 > 1) pts.push([width, 0]);
  pts.push(ptTR(s2));
  pts.push(ptLB(s2));
  if (s1 < 1 && s2 > 1) pts.push([0, height]);
  pts.push(ptLB(s1));

  return pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
};

// 18: Multi-layer staggered diagonal shape transition (Amber -> Emerald -> Slate -> Scene)
export const DiagonalShapeTransition: React.FC<{
  enabled?: boolean;
  durationFrames?: number;
  children: React.ReactNode;
}> = ({enabled = true, durationFrames = 20, children}) => {
  const localFrame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  if (!enabled || localFrame >= durationFrames) {
    return <AbsoluteFill style={{isolation: 'isolate'}}>{children}</AbsoluteFill>;
  }
  const raw = Math.max(0, Math.min(1, localFrame / durationFrames));
  const t = raw < 0.5 ? 4 * raw * raw * raw : 1 - (-2 * raw + 2) ** 3 / 2;

  // Sweep scalar u from 0 to 2.54 so all 3 ribbons clear the bottom-right corner cleanly
  const u = t * 2.54;
  const sAmberLead = u;
  const sAmberTrail = u - 0.24;
  const sEmeraldLead = u - 0.22;
  const sEmeraldTrail = u - 0.4;
  const sSlateLead = u - 0.38;
  const sSlateTrail = u - 0.52;
  const sScene = Math.max(0, Math.min(2, u - 0.5));

  const amberPoly = diagonalBandPoints(sAmberTrail, sAmberLead, width, height);
  const emeraldPoly = diagonalBandPoints(sEmeraldTrail, sEmeraldLead, width, height);
  const slatePoly = diagonalBandPoints(sSlateTrail, sSlateLead, width, height);

  // Glowing leading edge right along the scene reveal seam
  const seamVisible = sScene > 0.01 && sScene < 1.99;
  const p1x = sScene <= 1 ? sScene * width : width;
  const p1y = sScene <= 1 ? 0 : (sScene - 1) * height;
  const p2x = sScene <= 1 ? 0 : (sScene - 1) * width;
  const p2y = sScene <= 1 ? sScene * height : height;

  return (
    <AbsoluteFill style={{isolation: 'isolate'}}>
      <AbsoluteFill style={{clipPath: diagonalClipPolygon(sScene)}}>{children}</AbsoluteFill>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 48}}
      >
        <defs>
          <filter id="shape-wipe-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="10" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {amberPoly && <polygon points={amberPoly} fill="#F59E0B" fillOpacity={0.96} />}
        {emeraldPoly && <polygon points={emeraldPoly} fill="#34D399" fillOpacity={0.94} />}
        {slatePoly && <polygon points={slatePoly} fill="#111827" fillOpacity={0.98} />}
        {seamVisible && (
          <>
            <line
              x1={p1x}
              y1={p1y}
              x2={p2x}
              y2={p2y}
              stroke="#F59E0B"
              strokeWidth={12}
              strokeOpacity={0.85}
              filter="url(#shape-wipe-glow)"
            />
            <line
              x1={p1x}
              y1={p1y}
              x2={p2x}
              y2={p2y}
              stroke="#FFFBEB"
              strokeWidth={4}
              strokeOpacity={0.96}
            />
          </>
        )}
      </svg>
    </AbsoluteFill>
  );
};

// 23: Deterministic RGB split + horizontal slice glitch for tech hooks & problem reveals
export const GlitchEffect: React.FC<{
  active?: boolean;
  triggerFrame?: number;
  durationFrames?: number;
  intensity?: number;
  children: React.ReactNode;
}> = ({active = true, triggerFrame = 0, durationFrames = 7, intensity = 1, children}) => {
  const frame = useCurrentFrame();
  const elapsed = frame - triggerFrame;
  if (!active || elapsed < 0 || elapsed >= durationFrames) {
    return <AbsoluteFill>{children}</AbsoluteFill>;
  }
  const decay = 1 - elapsed / durationFrames;
  const jitterX = Math.sin((elapsed + 1) * 19.3) * 10 * intensity * decay;
  const skew = Math.cos((elapsed + 1) * 13.7) * 2.4 * intensity * decay;
  const slice1Top = 18 + ((elapsed * 23) % 28);
  const slice2Top = 58 + ((elapsed * 17) % 24);

  return (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      <AbsoluteFill
        style={{
          transform: `translateX(${jitterX.toFixed(1)}px) skewX(${skew.toFixed(2)}deg)`,
        }}
      >
        {children}
      </AbsoluteFill>
      {/* Cyan & Rose RGB glitch bars */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: `${slice1Top}%`,
          height: Math.round(14 + 12 * decay),
          background:
            'linear-gradient(90deg, rgba(34,211,238,0.34), rgba(245,158,11,0.18), transparent)',
          transform: `translateX(${(-jitterX * 1.4).toFixed(1)}px)`,
          mixBlendMode: 'screen',
          pointerEvents: 'none',
          zIndex: 55,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: `${slice2Top}%`,
          height: Math.round(10 + 10 * decay),
          background:
            'linear-gradient(90deg, transparent, rgba(244,63,94,0.36), rgba(34,211,238,0.2))',
          transform: `translateX(${(jitterX * 1.6).toFixed(1)}px)`,
          mixBlendMode: 'screen',
          pointerEvents: 'none',
          zIndex: 55,
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 2px, transparent 2px, transparent 8px)',
          opacity: 0.65 * decay,
          pointerEvents: 'none',
          zIndex: 54,
        }}
      />
    </AbsoluteFill>
  );
};

// 05: Crisp mask reveal rising from an invisible clip boundary
export const MaskRevealText: React.FC<{
  startFrame?: number;
  durationFrames?: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({startFrame = 0, durationFrames = 12, children, style}) => {
  const frame = useCurrentFrame();
  const raw = Math.max(0, Math.min(1, (frame - startFrame) / Math.max(1, durationFrames)));
  const eased = 1 - (1 - raw) ** 3;
  const translatePct = (1 - eased) * 112;
  const isRevealed = raw >= 1;
  return (
    <div
      style={{
        overflow: isRevealed ? 'visible' : 'hidden',
        display: 'inline-block',
        paddingBottom: '0.16em',
        marginBottom: '-0.16em',
        ...style,
      }}
    >
      <div style={{transform: isRevealed ? 'none' : `translateY(${translatePct.toFixed(1)}%)`}}>
        {children}
      </div>
    </div>
  );
};

// 03: Radiating burst lines & particles for headline/badge landing accents
const BURST_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

export const BurstAccent: React.FC<{
  startFrame?: number;
  durationFrames?: number;
  size?: number;
  color?: string;
  secondaryColor?: string;
  style?: React.CSSProperties;
}> = ({
  startFrame = 4,
  durationFrames = 14,
  size = 68,
  color = '#F59E0B',
  secondaryColor = '#34D399',
  style,
}) => {
  const frame = useCurrentFrame();
  const elapsed = frame - startFrame;
  if (elapsed < 0 || elapsed >= durationFrames) return null;
  const p = elapsed / durationFrames;
  const eased = 1 - (1 - p) ** 3;
  const innerR = 6 + eased * 18;
  const outerR = 12 + eased * 30;
  const opacity = interpolate(p, [0, 0.2, 0.75, 1], [0, 1, 0.85, 0]);
  const cx = size / 2;
  const cy = size / 2;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      style={{pointerEvents: 'none', opacity, ...style}}
    >
      {BURST_ANGLES.map((deg, idx) => {
        const rad = (deg * Math.PI) / 180;
        const x1 = cx + Math.cos(rad) * innerR;
        const y1 = cy + Math.sin(rad) * innerR;
        const x2 = cx + Math.cos(rad) * outerR;
        const y2 = cy + Math.sin(rad) * outerR;
        const dotR = outerR + 4;
        const dx = cx + Math.cos(rad + 0.35) * dotR;
        const dy = cy + Math.sin(rad + 0.35) * dotR;
        const stroke = idx % 2 === 0 ? color : secondaryColor;
        return (
          <g key={deg}>
            <line
              x1={x1.toFixed(1)}
              y1={y1.toFixed(1)}
              x2={x2.toFixed(1)}
              y2={y2.toFixed(1)}
              stroke={stroke}
              strokeWidth={idx % 2 === 0 ? 3.5 : 2.5}
              strokeLinecap="round"
            />
            {idx % 2 === 0 && (
              <circle
                cx={dx.toFixed(1)}
                cy={dy.toFixed(1)}
                r={2.6 * (1 - p * 0.5)}
                fill={secondaryColor}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
};

// 10 & 11: Elastic overshoot + squash & stretch curve for character reaction beats
export const computeSquashStretch = (
  elapsedFrames: number,
  expressive: boolean,
): {scaleX: number; scaleY: number; translateY: number} => {
  if (elapsedFrames < 0 || elapsedFrames > 11) {
    return {scaleX: 1, scaleY: 1, translateY: 0};
  }
  const amp = expressive ? 1.0 : 0.45;
  const scaleX =
    1 +
    interpolate(elapsedFrames, [0, 2, 5, 8, 11], [0, 0.075, -0.055, 0.02, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }) *
      amp;
  const scaleY =
    1 +
    interpolate(elapsedFrames, [0, 2, 5, 8, 11], [0, -0.08, 0.08, -0.02, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }) *
      amp;
  const translateY =
    interpolate(elapsedFrames, [0, 2, 5, 8, 11], [0, 4, -14, 2, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }) * amp;
  return {scaleX, scaleY, translateY};
};

// 12: Deterministic SVG BorderBeam (Libraries.dev / Aceternity-inspired, 100% frame-driven, zero WebGL)
export const BorderBeam: React.FC<{
  borderRadius?: number;
  borderWidth?: number;
  durationFrames?: number;
  delayFrames?: number;
  beamLength?: number;
  color?: string;
  headColor?: string;
  secondaryColor?: string;
  dual?: boolean;
  opacity?: number;
}> = ({
  borderRadius = 18,
  borderWidth = 2.2,
  durationFrames = 110,
  delayFrames = 0,
  beamLength = 22,
  color = '#FFD60A',
  headColor = '#FFFBEB',
  secondaryColor = '#38BDF8',
  dual = true,
  opacity = 1,
}) => {
  const frame = useCurrentFrame();
  const safeDuration = Math.max(1, durationFrames);
  const mod = (((frame - delayFrames) % safeDuration) + safeDuration) % safeDuration;
  const lead = (mod / safeDuration) * 100;

  const renderComet = (leadPos: number, primary: string, keyPrefix: string) => {
    const layers = [
      {
        key: `${keyPrefix}-glow`,
        len: Math.min(48, beamLength * 1.35),
        width: borderWidth * 3.4,
        stroke: primary,
        strokeOpacity: 0.28 * opacity,
        blurPx: 4,
      },
      {
        key: `${keyPrefix}-body`,
        len: beamLength,
        width: borderWidth * 1.35,
        stroke: primary,
        strokeOpacity: 0.85 * opacity,
        blurPx: 0,
      },
      {
        key: `${keyPrefix}-head`,
        len: Math.max(2.5, beamLength * 0.28),
        width: borderWidth * 1.15,
        stroke: headColor,
        strokeOpacity: 0.98 * opacity,
        blurPx: 0,
      },
    ];

    return layers.map((layer) => (
      <rect
        key={layer.key}
        x={0}
        y={0}
        width="100%"
        height="100%"
        rx={borderRadius}
        ry={borderRadius}
        fill="none"
        pathLength={100}
        stroke={layer.stroke}
        strokeWidth={layer.width}
        strokeOpacity={layer.strokeOpacity}
        strokeLinecap="round"
        strokeDasharray={`${layer.len.toFixed(2)} ${(100 - layer.len).toFixed(2)}`}
        strokeDashoffset={(layer.len - leadPos).toFixed(2)}
        style={layer.blurPx > 0 ? {filter: `blur(${layer.blurPx}px)`} : undefined}
      />
    ));
  };

  return (
    <svg
      aria-hidden
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        overflow: 'visible',
        pointerEvents: 'none',
        zIndex: 9,
      }}
    >
      {renderComet(lead, color, 'primary')}
      {dual ? renderComet((lead + 50) % 100, secondaryColor, 'secondary') : null}
    </svg>
  );
};

// 13: Deterministic BlurSplitText (React Bits / Motion Primitives-inspired per-char blur reveal)
export const BlurSplitText: React.FC<{
  text: string;
  startFrame?: number;
  staggerFrames?: number;
  blurPx?: number;
  yOffset?: number;
  highlightText?: string;
  highlightColor?: string;
  style?: React.CSSProperties;
}> = ({
  text,
  startFrame = 0,
  staggerFrames = 1.4,
  blurPx = 10,
  yOffset = 14,
  highlightText,
  highlightColor = '#FFD60A',
  style,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const chars = Array.from(text);

  const highlightStart = highlightText ? text.indexOf(highlightText) : -1;
  const highlightCharStart =
    highlightStart >= 0 ? Array.from(text.slice(0, highlightStart)).length : -1;
  const highlightCharEnd =
    highlightCharStart >= 0 && highlightText
      ? highlightCharStart + Array.from(highlightText).length
      : -1;

  // Group consecutive ASCII alphanumeric/numeric runs (e.g. "10", "+1.47%", "AI") into nowrap chunks
  // so multi-digit numbers and English tokens never split across lines.
  const tokens: Array<{nowrap: boolean; items: Array<{ch: string; idx: number}>}> = [];
  const isAtomicAscii = (c: string) => /[A-Za-z0-9.,+%]/.test(c);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const atomic = isAtomicAscii(ch);
    const prev = tokens[tokens.length - 1];
    if (atomic && prev?.nowrap) {
      prev.items.push({ch, idx: i});
    } else {
      tokens.push({nowrap: atomic, items: [{ch, idx: i}]});
    }
  }

  const renderChar = (ch: string, idx: number) => {
    const local = Math.max(0, frame - startFrame - idx * staggerFrames);
    const p = spring({
      frame: local,
      fps,
      config: {damping: 18, stiffness: 220, mass: 0.7},
    });
    const opacity = interpolate(p, [0, 0.45, 1], [0, 0.88, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const blur = interpolate(p, [0, 1], [blurPx, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const ty = interpolate(p, [0, 1], [yOffset, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const scale = interpolate(p, [0, 1], [0.94, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const isHighlighted =
      highlightCharStart >= 0 && idx >= highlightCharStart && idx < highlightCharEnd;

    return (
      <span
        key={idx}
        style={{
          display: 'inline-block',
          opacity,
          filter: blur > 0.15 ? `blur(${blur.toFixed(1)}px)` : 'none',
          transform: `translateY(${ty.toFixed(1)}px) scale(${scale.toFixed(3)})`,
          color: isHighlighted ? highlightColor : undefined,
          textShadow: isHighlighted ? '0 0 18px rgba(255, 214, 10, 0.35)' : undefined,
          whiteSpace: ch === ' ' ? 'pre' : undefined,
        }}
      >
        {ch}
      </span>
    );
  };

  return (
    <span style={{display: 'inline-block', ...style}}>
      {tokens.map((tok, tIdx) =>
        tok.nowrap && tok.items.length > 1 ? (
          <span key={`tok-${tIdx}`} style={{display: 'inline-block', whiteSpace: 'nowrap'}}>
            {tok.items.map(({ch, idx}) => renderChar(ch, idx))}
          </span>
        ) : (
          tok.items.map(({ch, idx}) => renderChar(ch, idx))
        ),
      )}
    </span>
  );
};
