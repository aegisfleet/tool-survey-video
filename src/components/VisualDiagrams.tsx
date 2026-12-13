import type React from 'react';
import {Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {THEME} from '../theme';
import type {DiagramIconKind, DiagramNode, FlowDiagramSpec} from '../types';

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
          const palette = TONE_PALETTE[node.tone ?? 'accent'];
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
