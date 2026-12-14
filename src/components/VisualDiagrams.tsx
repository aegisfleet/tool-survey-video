import type React from 'react';
import {Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {THEME} from '../theme';
import type {
  CodePreviewSpec,
  ComparisonMatrixSpec,
  ComparisonRating,
  DiagramIconKind,
  DiagramNode,
  FlowDiagramSpec,
  KpiItem,
  UiSpotlightSpec,
} from '../types';

const TONE_PALETTE: Record<
  NonNullable<DiagramNode['tone']>,
  {border: string; bg: string; icon: string; glow: string}
> = {
  accent: {
    border: 'rgba(245, 158, 11, 0.72)',
    bg: 'rgba(245, 158, 11, 0.14)',
    icon: '#FBBF24',
    glow: 'rgba(245, 158, 11, 0.35)',
  },
  emerald: {
    border: 'rgba(52, 211, 153, 0.72)',
    bg: 'rgba(52, 211, 153, 0.14)',
    icon: '#34D399',
    glow: 'rgba(52, 211, 153, 0.35)',
  },
  indigo: {
    border: 'rgba(129, 140, 248, 0.72)',
    bg: 'rgba(99, 102, 241, 0.16)',
    icon: '#A5B4FC',
    glow: 'rgba(129, 140, 248, 0.35)',
  },
  sky: {
    border: 'rgba(56, 189, 248, 0.72)',
    bg: 'rgba(14, 165, 233, 0.15)',
    icon: '#38BDF8',
    glow: 'rgba(56, 189, 248, 0.35)',
  },
  rose: {
    border: 'rgba(251, 113, 133, 0.72)',
    bg: 'rgba(251, 113, 133, 0.15)',
    icon: '#FB7185',
    glow: 'rgba(251, 113, 133, 0.35)',
  },
};

export const DiagramIcon: React.FC<{
  kind?: DiagramIconKind;
  size?: number;
  color?: string;
}> = ({kind = 'check', size = 26, color = '#FBBF24'}) => {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    style: {display: 'block', flexShrink: 0},
  };

  switch (kind) {
    case 'user':
      return (
        <svg aria-hidden="true" {...common}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
        </svg>
      );
    case 'shield':
      return (
        <svg aria-hidden="true" {...common}>
          <path d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6l7-3z" />
          <path d="M9.5 12l1.8 1.8 3.7-3.8" />
        </svg>
      );
    case 'brain':
      return (
        <svg aria-hidden="true" {...common}>
          <path d="M9.5 4a3.5 3.5 0 0 0-3.2 4.9A3.5 3.5 0 0 0 7 15.5V17a3 3 0 0 0 5 2.2V4.5A3.5 3.5 0 0 0 9.5 4z" />
          <path d="M14.5 4a3.5 3.5 0 0 1 3.2 4.9A3.5 3.5 0 0 1 17 15.5V17a3 3 0 0 1-5 2.2V4.5A3.5 3.5 0 0 1 14.5 4z" />
        </svg>
      );
    case 'vm':
      return (
        <svg aria-hidden="true" {...common}>
          <rect x="3" y="4" width="18" height="12" rx="2" />
          <path d="M8 20h8M12 16v4" />
          <path d="M7 9l2 2-2 2M12 13h4" />
        </svg>
      );
    case 'browser':
      return (
        <svg aria-hidden="true" {...common}>
          <rect x="3" y="4" width="18" height="16" rx="2.5" />
          <path d="M3 9h18" />
          <circle cx="6.5" cy="6.5" r="0.8" fill={color} />
          <circle cx="9.5" cy="6.5" r="0.8" fill={color} />
        </svg>
      );
    case 'card':
      return (
        <svg aria-hidden="true" {...common}>
          <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
          <path d="M2.5 10h19M6.5 15h4" />
        </svg>
      );
    case 'phone':
      return (
        <svg aria-hidden="true" {...common}>
          <path d="M6.5 3h3l1.5 4-2 1.5a12 12 0 0 0 6.5 6.5l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.5 5.2 2 2 0 0 1 6.5 3z" />
        </svg>
      );
    case 'device':
      return (
        <svg aria-hidden="true" {...common}>
          <rect x="6" y="3" width="12" height="18" rx="3" />
          <circle cx="12" cy="11" r="2.5" />
          <path d="M10 17h4" />
        </svg>
      );
    case 'cloud':
      return (
        <svg aria-hidden="true" {...common}>
          <path d="M7 18h10a4 4 0 0 0 .8-7.9A5.5 5.5 0 0 0 7.2 8.5 3.5 3.5 0 0 0 7 18z" />
        </svg>
      );
    case 'code':
      return (
        <svg aria-hidden="true" {...common}>
          <path d="M8 8l-4 4 4 4M16 8l4 4-4 4M14 5l-4 14" />
        </svg>
      );
    default:
      return (
        <svg aria-hidden="true" {...common}>
          <path d="M5 12.5l4.5 4.5L19 7" />
        </svg>
      );
  }
};

/**
 * Animated SVG node-and-arrow workflow / architecture diagram.
 * Supports horizontal (architecture strip) and vertical (step pipeline) layouts,
 * with animated line-draw arrows, traveling pulse dots, and dialogue-synced node highlights.
 */
export const AnimatedFlowDiagram: React.FC<{
  spec: FlowDiagramSpec;
  direction?: 'horizontal' | 'vertical';
  activeLineIndex?: number;
  startFrame?: number;
  compact?: boolean;
}> = ({spec, direction = 'horizontal', activeLineIndex = 0, startFrame = 6, compact = false}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const nodes = spec.nodes.slice(0, 5);
  const highlightedIndices = spec.highlightByLine?.[activeLineIndex] ?? null;

  const isNodeActive = (idx: number) => {
    if (!highlightedIndices || highlightedIndices.length === 0) return true;
    return highlightedIndices.includes(idx);
  };

  if (direction === 'vertical') {
    return (
      <div style={{display: 'flex', flexDirection: 'column', gap: 0}}>
        {spec.title ? (
          <div
            style={{
              fontFamily: THEME.monoFamily,
              fontSize: compact ? 16 : 18,
              fontWeight: 700,
              color: THEME.emeraldText,
              letterSpacing: '0.08em',
              marginBottom: compact ? 10 : 14,
            }}
          >
            {spec.title}
          </div>
        ) : null}
        {nodes.map((node, idx) => {
          const palette = TONE_PALETTE[node.tone ?? 'emerald'];
          const enter = spring({
            frame: Math.max(0, frame - (startFrame + idx * 6)),
            fps,
            config: {damping: 15, stiffness: 210},
            durationInFrames: 16,
          });
          const active = isNodeActive(idx);
          const edge = spec.edges?.find((e) => e.from === node.id);
          const arrowDraw = interpolate(frame - (startFrame + idx * 6 + 6), [0, 12], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });

          return (
            <div
              key={node.id}
              style={{display: 'flex', flexDirection: 'column', alignItems: 'stretch'}}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: compact ? 12 : 16,
                  background: active ? 'rgba(20, 24, 34, 0.92)' : 'rgba(13, 14, 18, 0.52)',
                  border: `1.5px solid ${active ? palette.border : THEME.border}`,
                  borderRadius: 14,
                  padding: compact ? '10px 14px' : '12px 18px',
                  opacity: interpolate(enter, [0, 1], [0, active ? 1 : 0.45]),
                  transform: `translateY(${interpolate(enter, [0, 1], [14, 0])}px) scale(${active ? 1.01 : 0.985})`,
                  boxShadow: active ? `0 8px 26px ${palette.glow}` : 'none',
                }}
              >
                <div
                  style={{
                    width: compact ? 40 : 48,
                    height: compact ? 40 : 48,
                    borderRadius: 12,
                    background: palette.bg,
                    border: `1.5px solid ${palette.border}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <DiagramIcon kind={node.icon} size={compact ? 22 : 26} color={palette.icon} />
                </div>
                <div style={{display: 'flex', flexDirection: 'column', gap: 2, flex: 1}}>
                  <div
                    style={{
                      fontSize: compact ? 22 : 27,
                      fontWeight: 800,
                      color: THEME.textPrimary,
                      lineHeight: 1.25,
                    }}
                  >
                    {node.label}
                  </div>
                  {node.sublabel ? (
                    <div
                      style={{
                        fontSize: compact ? 17 : 20,
                        fontWeight: 600,
                        color: THEME.textSecondary,
                        lineHeight: 1.3,
                      }}
                    >
                      {node.sublabel}
                    </div>
                  ) : null}
                </div>
              </div>

              {idx < nodes.length - 1 ? (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    paddingLeft: compact ? 28 : 36,
                    height: compact ? 24 : 28,
                  }}
                >
                  <svg aria-hidden="true" width={20} height={compact ? 24 : 28} viewBox="0 0 20 28">
                    <line
                      x1="10"
                      y1="0"
                      x2="10"
                      y2="20"
                      stroke={palette.icon}
                      strokeWidth="2.5"
                      strokeDasharray="24"
                      strokeDashoffset={24 * (1 - arrowDraw)}
                    />
                    <path
                      d="M5 17l5 6 5-6"
                      fill="none"
                      stroke={palette.icon}
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity={arrowDraw > 0.6 ? 1 : 0}
                    />
                  </svg>
                  {edge?.label ? (
                    <span
                      style={{
                        fontSize: compact ? 15 : 17,
                        fontWeight: 700,
                        color: palette.icon,
                        opacity: arrowDraw,
                      }}
                    >
                      {edge.label}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    );
  }

  // Horizontal Architecture Diagram (3–5 nodes connected by animated SVG arrows + traveling pulse)
  return (
    <div
      style={{
        background: 'rgba(13, 15, 22, 0.88)',
        border: `1.5px solid ${THEME.borderStrong}`,
        borderRadius: 16,
        padding: compact ? '14px 18px' : '18px 24px',
        display: 'flex',
        flexDirection: 'column',
        gap: compact ? 10 : 14,
      }}
    >
      {spec.title ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span
            style={{
              fontFamily: THEME.monoFamily,
              fontSize: compact ? 15 : 18,
              fontWeight: 700,
              color: THEME.accentText,
              letterSpacing: '0.08em',
            }}
          >
            {spec.title}
          </span>
          <span
            style={{
              fontFamily: THEME.monoFamily,
              fontSize: 15,
              fontWeight: 700,
              color: THEME.textMuted,
            }}
          >
            SYSTEM ARCHITECTURE
          </span>
        </div>
      ) : null}

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
        }}
      >
        {nodes.map((node, idx) => {
          const palette = TONE_PALETTE[node.tone ?? 'accent'] ?? TONE_PALETTE.accent;
          const enter = spring({
            frame: Math.max(0, frame - (startFrame + idx * 5)),
            fps,
            config: {damping: 15, stiffness: 220},
            durationInFrames: 16,
          });
          const active = isNodeActive(idx);
          const edge = spec.edges?.find((e) => e.from === node.id);
          const arrowDraw = interpolate(frame - (startFrame + idx * 5 + 5), [0, 12], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          const pulseX = 4 + ((frame * 2.2 + idx * 14) % 44);

          return (
            <div
              key={node.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                flex: idx < nodes.length - 1 ? '1 1 0' : '0.88 1 0',
                minWidth: 0,
              }}
            >
              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                  background: active ? 'rgba(26, 31, 44, 0.96)' : THEME.bgCard,
                  border: `1.5px solid ${active ? palette.border : THEME.border}`,
                  borderRadius: 14,
                  padding: compact ? '10px 12px' : '14px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  textAlign: 'center',
                  gap: 6,
                  opacity: interpolate(enter, [0, 1], [0, active ? 1 : 0.42]),
                  transform: `translateY(${interpolate(enter, [0, 1], [12, 0])}px) scale(${active ? 1.025 : 0.97})`,
                  boxShadow: active ? `0 10px 28px ${palette.glow}` : 'none',
                }}
              >
                <div
                  style={{
                    width: compact ? 38 : 44,
                    height: compact ? 38 : 44,
                    borderRadius: 11,
                    background: palette.bg,
                    border: `1.5px solid ${palette.border}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <DiagramIcon kind={node.icon} size={compact ? 21 : 25} color={palette.icon} />
                </div>
                <div
                  style={{
                    fontSize: compact ? 18 : 22,
                    fontWeight: 800,
                    color: THEME.textPrimary,
                    lineHeight: 1.2,
                  }}
                >
                  {node.label}
                </div>
                {node.sublabel ? (
                  <div
                    style={{
                      fontSize: compact ? 14 : 16,
                      fontWeight: 600,
                      color: THEME.textSecondary,
                      lineHeight: 1.25,
                    }}
                  >
                    {node.sublabel}
                  </div>
                ) : null}
              </div>

              {idx < nodes.length - 1 ? (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: compact ? 42 : 58,
                    flexShrink: 0,
                  }}
                >
                  {edge?.label ? (
                    <span
                      style={{
                        fontSize: 13,
                        fontWeight: 700,
                        color: palette.icon,
                        marginBottom: 2,
                        whiteSpace: 'nowrap',
                        opacity: arrowDraw,
                      }}
                    >
                      {edge.label}
                    </span>
                  ) : null}
                  <svg aria-hidden="true" width={compact ? 40 : 54} height={22} viewBox="0 0 54 22">
                    <line
                      x1="2"
                      y1="11"
                      x2="45"
                      y2="11"
                      stroke={palette.icon}
                      strokeWidth="2.5"
                      strokeDasharray={edge?.dashed ? '5 4' : '46'}
                      strokeDashoffset={edge?.dashed ? 0 : 46 * (1 - arrowDraw)}
                      opacity={arrowDraw}
                    />
                    <path
                      d="M41 5l7 6-7 6"
                      fill="none"
                      stroke={palette.icon}
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity={arrowDraw > 0.65 ? 1 : 0}
                    />
                    {arrowDraw >= 1 && active ? (
                      <circle cx={pulseX} cy="11" r="3.4" fill="#FFFBEB" opacity={0.9} />
                    ) : null}
                  </svg>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * Polished dark-studio glass frame for custom per-scene editorial illustrations.
 */
export const IllustrationFrame: React.FC<{
  src: string;
  caption?: string;
  accentColor?: string;
  height?: number;
  startFrame?: number;
  fit?: 'cover' | 'contain';
}> = ({src, caption, accentColor = THEME.accent, height = 380, startFrame = 4, fit = 'cover'}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const enter = spring({
    frame: Math.max(0, frame - startFrame),
    fps,
    config: {damping: 15, stiffness: 180},
    durationInFrames: 18,
  });
  const floatY = Math.sin(frame / 22) * 4;
  const resolved = src.startsWith('http') ? src : staticFile(src);

  return (
    <div
      style={{
        position: 'relative',
        borderRadius: 20,
        overflow: 'hidden',
        height,
        background: THEME.bgDeep,
        border: `2px solid ${accentColor}`,
        boxShadow: `0 22px 54px rgba(0, 0, 0, 0.58), 0 0 28px rgba(245, 158, 11, 0.16)`,
        opacity: enter,
        transform: `translateY(${interpolate(enter, [0, 1], [18, 0]) + floatY}px) scale(${interpolate(enter, [0, 1], [0.96, 1])})`,
      }}
    >
      <Img
        src={resolved}
        style={{
          width: '100%',
          height: fit === 'contain' && caption ? 'calc(100% - 56px)' : '100%',
          objectFit: fit,
          display: 'block',
          padding: fit === 'contain' ? '10px 14px 4px' : 0,
          boxSizing: 'border-box',
        }}
      />
      {caption ? (
        <div
          style={{
            position: 'absolute',
            left: 14,
            right: 14,
            bottom: 14,
            background: 'rgba(12, 14, 20, 0.84)',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            borderRadius: 10,
            padding: '8px 14px',
            fontSize: 20,
            fontWeight: 700,
            color: THEME.textPrimary,
            textAlign: 'center',
            backdropFilter: 'blur(8px)',
          }}
        >
          {caption}
        </div>
      ) : null}
    </div>
  );
};

/**
 * Impact KPI Strip with animated count-up numbers (e.g. GitHub stars, supported providers, price).
 */
export const KpiStrip: React.FC<{
  items: KpiItem[];
  startFrame?: number;
}> = ({items, startFrame = 8}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const list = items.slice(0, 4);

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${list.length}, 1fr)`,
        gap: 16,
        marginTop: 18,
      }}
    >
      {list.map((item, idx) => {
        const palette = TONE_PALETTE[item.tone ?? 'accent'] ?? TONE_PALETTE.accent;
        const enter = spring({
          frame: Math.max(0, frame - (startFrame + idx * 4)),
          fps,
          config: {damping: 16, stiffness: 200},
          durationInFrames: 18,
        });
        const countProgress = interpolate(frame - (startFrame + idx * 4), [0, 26], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
        const eased = 1 - (1 - countProgress) ** 3;
        const currentVal = Math.round(item.value * eased);
        const formatted = currentVal.toLocaleString('en-US');

        return (
          <div
            key={item.label}
            style={{
              background: THEME.bgCardElevated,
              border: `1.5px solid ${palette.border}`,
              borderTop: `4px solid ${palette.icon}`,
              borderRadius: 14,
              padding: '12px 18px',
              display: 'flex',
              flexDirection: 'column',
              gap: 3,
              opacity: enter,
              transform: `translateY(${interpolate(enter, [0, 1], [14, 0])}px)`,
              boxShadow: `0 10px 26px ${palette.glow}`,
            }}
          >
            <div
              style={{
                fontFamily: THEME.monoFamily,
                fontSize: 34,
                fontWeight: 900,
                color: palette.icon,
                letterSpacing: '-0.02em',
                lineHeight: 1.12,
              }}
            >
              {item.prefix ?? ''}
              {formatted}
              {item.suffix ?? ''}
            </div>
            <div
              style={{
                fontSize: 19,
                fontWeight: 700,
                color: THEME.textPrimary,
                lineHeight: 1.25,
              }}
            >
              {item.label}
            </div>
            {item.sublabel ? (
              <div
                style={{
                  fontSize: 15,
                  fontWeight: 600,
                  color: THEME.textMuted,
                  lineHeight: 1.25,
                }}
              >
                {item.sublabel}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
};

/**
 * Real UI Screenshot Frame with dialogue-synced smooth spotlight zoom & callout box.
 */
export const UiSpotlightFrame: React.FC<{
  spec: UiSpotlightSpec;
  activeLineIndex?: number;
  height?: number;
  startFrame?: number;
}> = ({spec, activeLineIndex = 0, height = 470, startFrame = 4}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const enter = spring({
    frame: Math.max(0, frame - startFrame),
    fps,
    config: {damping: 15, stiffness: 180},
    durationInFrames: 18,
  });
  const resolved = spec.src.startsWith('http') ? spec.src : staticFile(spec.src);
  const spotlights = spec.spotlights ?? [];
  const activeSpot = spotlights.find((s) => s.lineIndices?.includes(activeLineIndex)) ?? null;
  const spotPalette = TONE_PALETTE[activeSpot?.tone ?? 'accent'];

  // Subtle breathing pulse on active spotlight border
  const pulse = 0.78 + 0.22 * Math.sin(frame / 7);

  // Subtle zoom & pan toward active spotlight while keeping overall context legible
  let scale = 1;
  let tx = 0;
  let ty = 0;
  if (activeSpot) {
    scale = 1.12;
    const cx = activeSpot.x + activeSpot.w / 2;
    const cy = activeSpot.y + activeSpot.h / 2;
    tx = Math.max(-5.5, Math.min(5.5, (50 - cx) * 0.14));
    ty = Math.max(-5.5, Math.min(5.5, (50 - cy) * 0.14));
  }

  return (
    <div
      style={{
        position: 'relative',
        borderRadius: 18,
        overflow: 'hidden',
        height,
        background: '#0D1017',
        border: `2px solid ${activeSpot ? spotPalette.border : THEME.borderStrong}`,
        boxShadow: activeSpot
          ? `0 22px 54px rgba(0, 0, 0, 0.58), 0 0 30px ${spotPalette.glow}`
          : '0 22px 54px rgba(0, 0, 0, 0.55)',
        display: 'flex',
        flexDirection: 'column',
        opacity: enter,
        transform: `translateY(${interpolate(enter, [0, 1], [16, 0])}px)`,
      }}
    >
      {/* Window Chrome Bar */}
      <div
        style={{
          height: 36,
          background: '#171A22',
          borderBottom: `1px solid ${THEME.border}`,
          padding: '0 14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0,
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 7}}>
          <span style={{width: 10, height: 10, borderRadius: 99, background: '#FB7185'}} />
          <span style={{width: 10, height: 10, borderRadius: 99, background: '#F59E0B'}} />
          <span style={{width: 10, height: 10, borderRadius: 99, background: '#34D399'}} />
        </div>
        <span
          style={{
            fontFamily: THEME.monoFamily,
            fontSize: 15,
            fontWeight: 700,
            color: THEME.textMuted,
          }}
        >
          {spec.caption ?? 'REAL UI PREVIEW'}
        </span>
        <span
          style={{
            fontFamily: THEME.monoFamily,
            fontSize: 13,
            fontWeight: 700,
            color: activeSpot ? spotPalette.icon : THEME.textMuted,
          }}
        >
          {activeSpot ? '● SPOTLIGHT' : 'OVERVIEW'}
        </span>
      </div>

      {/* Screenshot viewport */}
      <div style={{position: 'relative', flex: 1, overflow: 'hidden', background: '#11141C'}}>
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            transform: `scale(${scale}) translate(${tx}%, ${ty}%)`,
            transformOrigin: 'center center',
          }}
        >
          <Img
            src={resolved}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'fill',
              display: 'block',
            }}
          />
          {activeSpot ? (
            <div
              style={{
                position: 'absolute',
                left: `${activeSpot.x}%`,
                top: `${activeSpot.y}%`,
                width: `${activeSpot.w}%`,
                height: `${activeSpot.h}%`,
                borderRadius: 10,
                border: `3.5px solid ${spotPalette.icon}`,
                background: 'rgba(245, 158, 11, 0.08)',
                boxShadow: `0 0 0 2000px rgba(8, 10, 16, 0.42), 0 0 24px ${spotPalette.glow}`,
                opacity: pulse,
              }}
            />
          ) : null}
        </div>

        {/* Floating high-contrast callout pill */}
        {activeSpot ? (
          <div
            style={{
              position: 'absolute',
              left: 16,
              right: 16,
              bottom: 14,
              background: 'rgba(13, 16, 23, 0.92)',
              border: `1.5px solid ${spotPalette.border}`,
              borderRadius: 12,
              padding: '9px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              boxShadow: '0 10px 28px rgba(0, 0, 0, 0.55)',
            }}
          >
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: 99,
                background: spotPalette.icon,
                flexShrink: 0,
              }}
            />
            <span
              style={{
                fontSize: 21,
                fontWeight: 800,
                color: THEME.textPrimary,
              }}
            >
              {activeSpot.label}
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
};

const RatingBadge: React.FC<{rating: ComparisonRating}> = ({rating}) => {
  if (rating === 'excellent') {
    return (
      <svg aria-hidden="true" width={26} height={26} viewBox="0 0 26 26" style={{flexShrink: 0}}>
        <circle
          cx="13"
          cy="13"
          r="10.5"
          fill="rgba(52, 211, 153, 0.16)"
          stroke="#34D399"
          strokeWidth="2.4"
        />
        <circle cx="13" cy="13" r="5.2" fill="none" stroke="#34D399" strokeWidth="2.4" />
      </svg>
    );
  }
  if (rating === 'good') {
    return (
      <svg aria-hidden="true" width={26} height={26} viewBox="0 0 26 26" style={{flexShrink: 0}}>
        <circle
          cx="13"
          cy="13"
          r="9.5"
          fill="rgba(56, 189, 248, 0.14)"
          stroke="#38BDF8"
          strokeWidth="2.6"
        />
      </svg>
    );
  }
  if (rating === 'fair') {
    return (
      <svg aria-hidden="true" width={26} height={26} viewBox="0 0 26 26" style={{flexShrink: 0}}>
        <path
          d="M13 4.2 L22.2 20.4 L3.8 20.4 Z"
          fill="rgba(245, 158, 11, 0.14)"
          stroke="#F59E0B"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" width={26} height={26} viewBox="0 0 26 26" style={{flexShrink: 0}}>
      <line
        x1="6.5"
        y1="6.5"
        x2="19.5"
        y2="19.5"
        stroke="#FB7185"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <line
        x1="19.5"
        y1="6.5"
        x2="6.5"
        y2="19.5"
        stroke="#FB7185"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    </svg>
  );
};

/**
 * Visual Comparison Matrix (星取表) with font-independent SVG ◎/○/△/× badges
 * and dialogue-synced row highlighting.
 */
export const ComparisonMatrix: React.FC<{
  spec: ComparisonMatrixSpec;
  activeLineIndex?: number;
  startFrame?: number;
}> = ({spec, activeLineIndex = 0, startFrame = 6}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const cols = spec.columns.slice(0, 4);
  const rows = spec.rows.slice(0, 5);
  const highlightedRows = spec.highlightByLine?.[activeLineIndex] ?? null;

  const isRowHighlighted = (idx: number): boolean => {
    if (!highlightedRows || highlightedRows.length === 0) return true;
    return highlightedRows.includes(idx);
  };

  const gridTemplate = `1.15fr ${cols.map(() => '1fr').join(' ')}`;

  return (
    <div
      style={{
        background: 'rgba(13, 15, 22, 0.9)',
        border: `1.5px solid ${THEME.borderStrong}`,
        borderRadius: 16,
        overflow: 'hidden',
      }}
    >
      {/* Header Row */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: gridTemplate,
          background: '#171A24',
          borderBottom: `1.5px solid ${THEME.borderStrong}`,
          padding: '10px 18px',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <div
          style={{
            fontFamily: THEME.monoFamily,
            fontSize: 16,
            fontWeight: 800,
            color: THEME.textMuted,
            letterSpacing: '0.06em',
          }}
        >
          {spec.title ?? 'FEATURE COMPARISON'}
        </div>
        {cols.map((col, cIdx) => (
          <div
            key={col}
            style={{
              textAlign: 'center',
              fontSize: 21,
              fontWeight: 800,
              color: cIdx === 0 ? THEME.accentText : THEME.textPrimary,
              background: cIdx === 0 ? THEME.accentSoft : 'transparent',
              border: cIdx === 0 ? `1px solid ${THEME.accentBorder}` : '1px solid transparent',
              borderRadius: 8,
              padding: '4px 10px',
            }}
          >
            {col}
          </div>
        ))}
      </div>

      {/* Data Rows */}
      <div style={{display: 'flex', flexDirection: 'column'}}>
        {rows.map((row, rIdx) => {
          const enter = spring({
            frame: Math.max(0, frame - (startFrame + rIdx * 4)),
            fps,
            config: {damping: 16, stiffness: 220},
            durationInFrames: 14,
          });
          const active = isRowHighlighted(rIdx);
          return (
            <div
              key={row.label}
              style={{
                display: 'grid',
                gridTemplateColumns: gridTemplate,
                padding: '9px 18px',
                alignItems: 'center',
                gap: 12,
                borderTop: rIdx === 0 ? 'none' : `1px solid ${THEME.border}`,
                background: active ? 'rgba(30, 35, 50, 0.72)' : 'transparent',
                opacity: interpolate(enter, [0, 1], [0, active ? 1 : 0.42]),
                transform: `translateY(${interpolate(enter, [0, 1], [8, 0])}px)`,
              }}
            >
              <div
                style={{
                  fontSize: 21,
                  fontWeight: 800,
                  color: THEME.textPrimary,
                }}
              >
                {row.label}
              </div>
              {row.values.slice(0, cols.length).map((cell, cIdx) => (
                <div
                  key={`${row.label}-${cIdx}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    background: cIdx === 0 && active ? 'rgba(245, 158, 11, 0.08)' : 'transparent',
                    borderRadius: 8,
                    padding: '4px 6px',
                  }}
                >
                  <RatingBadge rating={cell.rating} />
                  {cell.note ? (
                    <span
                      style={{
                        fontSize: 17,
                        fontWeight: 700,
                        color: cIdx === 0 ? THEME.textPrimary : THEME.textSecondary,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {cell.note}
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * Reusable Code -> Live Frame-Synced Preview Card
 * Left (or top in compact Shorts): syntax-colored monospace code with active-line glow
 * Right (or bottom in compact Shorts): live frame counter, spring kinetic headline, Studio audio meter & mini timeline
 */
const colorizeCodeToken = (line: string): React.ReactNode => {
  const trimmed = line.trim();
  if (trimmed.startsWith('//') || trimmed.startsWith('#')) {
    return <span style={{color: '#71717A'}}>{line}</span>;
  }
  const parts = line.split(/(\b(?:import|from|export|const|return|function)\b|'[^']*'|"[^"]*")/g);
  return parts.map((part, idx) => {
    if (/^(?:import|from|export|const|return|function)$/.test(part)) {
      return (
        <span key={idx} style={{color: '#F59E0B', fontWeight: 700}}>
          {part}
        </span>
      );
    }
    if (
      (part.startsWith("'") && part.endsWith("'")) ||
      (part.startsWith('"') && part.endsWith('"'))
    ) {
      return (
        <span key={idx} style={{color: '#34D399'}}>
          {part}
        </span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
};

export const CodePreviewCard: React.FC<{
  spec: CodePreviewSpec;
  height?: number;
  compact?: boolean;
  startFrame?: number;
}> = ({spec, height = 468, compact = false, startFrame = 4}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const localFrame = Math.max(0, frame - startFrame);
  const accent = spec.accent ?? THEME.accent;

  const entry = spring({
    frame: localFrame,
    fps,
    config: {damping: 16, stiffness: 190},
    durationInFrames: 18,
  });

  const cycleFrame = localFrame % 120;
  const playheadPct = (cycleFrame / 120) * 100;
  const pulseSpring = spring({
    frame: cycleFrame % 60,
    fps,
    config: {damping: 12, stiffness: 180},
    durationInFrames: 24,
  });
  const headlineScale = interpolate(pulseSpring, [0, 1], [0.92, 1.0]);
  const activeCodeLine =
    spec.codeLines.length > 0 ? Math.floor(localFrame / 22) % spec.codeLines.length : 0;

  const meterBars = [0, 1, 2, 3, 4, 5].map((i) => {
    const wave = 0.28 + 0.65 * Math.abs(Math.sin(localFrame * 0.22 + i * 0.95));
    return Math.round(wave * 100);
  });

  return (
    <div
      style={{
        height: compact ? undefined : height,
        background: THEME.bgPanel,
        border: `2px solid ${accent}`,
        borderRadius: 20,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.5)',
        opacity: interpolate(entry, [0, 1], [0.3, 1]),
        transform: `translateY(${interpolate(entry, [0, 1], [14, 0]).toFixed(1)}px)`,
      }}
    >
      {/* Top IDE / Studio Header Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: compact ? '10px 16px' : '12px 20px',
          background: '#16181F',
          borderBottom: `1px solid ${THEME.border}`,
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
          <div style={{display: 'flex', gap: 6}}>
            <span style={{width: 11, height: 11, borderRadius: 99, background: '#FB7185'}} />
            <span style={{width: 11, height: 11, borderRadius: 99, background: '#FBBF24'}} />
            <span style={{width: 11, height: 11, borderRadius: 99, background: '#34D399'}} />
          </div>
          <span
            style={{
              fontFamily: THEME.monoFamily,
              fontSize: compact ? 18 : 19,
              fontWeight: 700,
              color: THEME.textPrimary,
              background: THEME.bgCard,
              border: `1px solid ${THEME.borderStrong}`,
              padding: '3px 12px',
              borderRadius: 8,
            }}
          >
            {spec.filename}
          </span>
        </div>
        <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
          {spec.badge ? (
            <span
              style={{
                fontFamily: THEME.monoFamily,
                fontSize: compact ? 15 : 16,
                fontWeight: 700,
                color: THEME.textSecondary,
              }}
            >
              {spec.badge}
            </span>
          ) : null}
          <span
            style={{
              fontFamily: THEME.monoFamily,
              fontSize: compact ? 16 : 17,
              fontWeight: 800,
              color: '#121316',
              background: accent,
              padding: '3px 11px',
              borderRadius: 7,
              letterSpacing: '0.04em',
            }}
          >
            FRAME {String(localFrame).padStart(4, '0')}
          </span>
        </div>
      </div>

      {/* Main Split Body */}
      <div
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: compact ? '1fr' : '1.08fr 0.92fr',
          minHeight: 0,
        }}
      >
        {/* Code Pane */}
        <div
          style={{
            padding: compact ? '14px 18px' : '18px 20px',
            background: '#0F1117',
            borderRight: compact ? 'none' : `1px solid ${THEME.border}`,
            borderBottom: compact ? `1px solid ${THEME.border}` : 'none',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: compact ? 6 : 8,
            fontFamily: THEME.monoFamily,
            fontSize: compact ? 18 : 19,
            lineHeight: 1.42,
            color: THEME.textPrimary,
          }}
        >
          {spec.codeLines.slice(0, compact ? 6 : 8).map((line, i) => {
            const isLit = i === activeCodeLine;
            return (
              <div
                key={i}
                style={{
                  display: 'flex',
                  gap: 12,
                  padding: '3px 8px',
                  borderRadius: 6,
                  background: isLit ? 'rgba(245, 158, 11, 0.14)' : 'transparent',
                  borderLeft: `3px solid ${isLit ? accent : 'transparent'}`,
                  whiteSpace: 'pre',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                <span style={{color: '#52525B', width: 22, textAlign: 'right', flexShrink: 0}}>
                  {i + 1}
                </span>
                <span>{colorizeCodeToken(line)}</span>
              </div>
            );
          })}
        </div>

        {/* Live Preview Pane */}
        <div
          style={{
            padding: compact ? '16px 20px' : '18px 22px',
            background: 'radial-gradient(circle at 60% 30%, rgba(245,158,11,0.16) 0%, #14161D 70%)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 14,
          }}
        >
          <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
            <span
              style={{
                fontFamily: THEME.monoFamily,
                fontSize: compact ? 15 : 16,
                fontWeight: 700,
                color: THEME.textSecondary,
                letterSpacing: '0.04em',
              }}
            >
              {spec.previewTitle}
            </span>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontFamily: THEME.monoFamily,
                fontSize: 15,
                fontWeight: 800,
                color: THEME.emeraldText,
              }}
            >
              <span
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: 99,
                  background: THEME.emerald,
                }}
              />
              LIVE
            </span>
          </div>

          {/* Kinetic Preview Stage */}
          <div
            style={{
              flex: 1,
              background: '#0D0E12',
              border: `1.5px solid ${THEME.borderStrong}`,
              borderRadius: 14,
              padding: compact ? '18px 18px' : '20px 22px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
            }}
          >
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                transform: `scale(${headlineScale.toFixed(3)})`,
                transformOrigin: 'left center',
              }}
            >
              <div
                style={{
                  fontSize: compact ? 30 : 32,
                  fontWeight: 900,
                  color: THEME.textPrimary,
                  lineHeight: 1.2,
                }}
              >
                {spec.previewHeadline}
              </div>
              {spec.previewSubtext ? (
                <div
                  style={{
                    fontSize: compact ? 19 : 20,
                    fontWeight: 700,
                    color: THEME.accentText,
                  }}
                >
                  {spec.previewSubtext}
                </div>
              ) : null}
            </div>

            {/* Studio Audio Level Meter */}
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-end',
                gap: 5,
                height: compact ? 58 : 74,
                padding: '6px 8px',
                background: '#16181F',
                borderRadius: 8,
                border: `1px solid ${THEME.border}`,
                flexShrink: 0,
              }}
            >
              {meterBars.map((pct, i) => (
                <div
                  key={i}
                  style={{
                    width: 7,
                    height: `${pct}%`,
                    borderRadius: 3,
                    background: pct > 78 ? THEME.rose : pct > 52 ? accent : THEME.emerald,
                  }}
                />
              ))}
            </div>
          </div>

          {/* Mini 3-track Timeline with Live Playhead */}
          <div
            style={{
              position: 'relative',
              background: '#121318',
              border: `1px solid ${THEME.border}`,
              borderRadius: 10,
              padding: '8px 10px',
              display: 'flex',
              flexDirection: 'column',
              gap: 5,
            }}
          >
            {[
              {label: 'TSX', color: accent, w: '82%'},
              {label: 'GPU', color: '#38BDF8', w: '66%'},
              {label: 'BGM', color: THEME.emerald, w: '94%'},
            ].map((track) => (
              <div key={track.label} style={{display: 'flex', alignItems: 'center', gap: 8}}>
                <span
                  style={{
                    fontFamily: THEME.monoFamily,
                    fontSize: 12,
                    fontWeight: 700,
                    color: THEME.textSecondary,
                    width: 30,
                  }}
                >
                  {track.label}
                </span>
                <div
                  style={{
                    flex: 1,
                    height: 8,
                    borderRadius: 4,
                    background: '#1E2028',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: track.w,
                      height: '100%',
                      borderRadius: 4,
                      background: track.color,
                      opacity: 0.85,
                    }}
                  />
                </div>
              </div>
            ))}
            <div
              style={{
                position: 'absolute',
                top: 4,
                bottom: 4,
                left: `calc(46px + ${(playheadPct * 0.82).toFixed(1)}%)`,
                width: 2.5,
                background: '#FFFFFF',
                boxShadow: `0 0 8px ${accent}`,
                borderRadius: 2,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
