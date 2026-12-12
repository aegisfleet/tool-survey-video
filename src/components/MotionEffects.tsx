import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';

// Highlight key phrases (quoted text, numbers+units, 無料/不要/OSS, and tech names) with kinetic pop
const KEYWORD_PATTERN =
  /(「[^」]{1,18}」|『[^』]{1,18}』|\d+(?:\.\d+)?(?:\+|％|%|倍|秒|分|円|個|種|件|段階|バイナリ|サービス)|完全無料|無料|Docker不要|アカウント不要|課金ゼロ|OSS|MIT|CC0|Rust製|AIエージェント)/g;

export const KineticSubtitleText: React.FC<{
  text: string;
  localFrame: number;
  lineStartFrame: number;
  accentColor?: string;
  baseColor?: string;
}> = ({
  text,
  localFrame,
  lineStartFrame,
  accentColor = '#F59E0B',
  baseColor = '#F3F4F6',
}) => {
  const {fps} = useVideoConfig();
  const elapsed = Math.max(0, localFrame - lineStartFrame);
  const parts = text.split(KEYWORD_PATTERN);

  let kwIndex = 0;
  return (
    <>
      {parts.map((part, idx) => {
        if (!part) return null;
        KEYWORD_PATTERN.lastIndex = 0;
        const isKw = KEYWORD_PATTERN.test(part);
        KEYWORD_PATTERN.lastIndex = 0;
        if (!isKw) {
          return (
            <span key={idx} style={{color: baseColor}}>
              {part}
            </span>
          );
        }
        const delay = 4 + kwIndex * 5;
        kwIndex += 1;
        const pop = spring({
          frame: Math.max(0, elapsed - delay),
          fps,
          config: {damping: 12, stiffness: 240, mass: 0.7},
        });
        const scale = interpolate(pop, [0, 0.65, 1], [0.94, 1.07, 1.0]);
        return (
          <span
            key={idx}
            style={{
              display: 'inline-block',
              color: accentColor,
              fontWeight: 900,
              transform: `scale(${scale.toFixed(3)})`,
              transformOrigin: 'center bottom',
              textShadow: '0 0 14px rgba(245, 158, 11, 0.32)',
              padding: '0 2px',
            }}
          >
            {part}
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

  return (
    <span style={{display: 'inline-flex', alignItems: 'center', gap: 6, fontSize}}>
      <span>{command.slice(0, visibleCount)}</span>
      {!done && cursorVisible && (
        <span
          style={{
            display: 'inline-block',
            width: Math.max(8, Math.round(fontSize * 0.42)),
            height: Math.round(fontSize * 1.05),
            backgroundColor: '#F59E0B',
            verticalAlign: 'middle',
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
          ✓
        </span>
      )}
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

// Lightweight crisp horizontal slide + amber edge flash for body chapter transitions
export const ChapterSlideIn: React.FC<{
  enabled?: boolean;
  durationFrames?: number;
  children: React.ReactNode;
}> = ({enabled = true, durationFrames = 8, children}) => {
  const frame = useCurrentFrame();
  if (!enabled || frame >= durationFrames) {
    return <AbsoluteFill>{children}</AbsoluteFill>;
  }
  const raw = Math.max(0, Math.min(1, frame / durationFrames));
  const eased = 1 - Math.pow(1 - raw, 3);
  const translateX = (1 - eased) * 56;
  const opacity = interpolate(raw, [0, 0.5, 1], [0.2, 0.92, 1]);
  const lineOpacity = interpolate(raw, [0, 0.35, 1], [0.85, 0.6, 0]);
  return (
    <AbsoluteFill>
      <AbsoluteFill
        style={{
          transform: `translateX(${translateX.toFixed(1)}px)`,
          opacity,
        }}
      >
        {children}
      </AbsoluteFill>
      <div
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: `${(eased * 100).toFixed(1)}%`,
          width: 4,
          backgroundColor: '#F59E0B',
          boxShadow: '0 0 18px rgba(245, 158, 11, 0.85)',
          opacity: lineOpacity,
          pointerEvents: 'none',
          zIndex: 42,
        }}
      />
    </AbsoluteFill>
  );
};
