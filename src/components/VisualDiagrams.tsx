import type React from 'react';
import {Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {pickReadableText, THEME} from '../theme';
import type {
  ArchitectureDiagramSpec,
  CodePreviewSpec,
  ComparisonMatrixSpec,
  ComparisonRating,
  DiagramIconKind,
  DiagramNode,
  DiffReviewSpec,
  FlowDiagramSpec,
  FrameSeekDiagramSpec,
  KpiItem,
  SplitPipelineSpec,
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
    case 'cpu':
      return (
        <svg aria-hidden="true" {...common}>
          <rect x="6" y="6" width="12" height="12" rx="2" />
          <rect x="9.5" y="9.5" width="5" height="5" rx="0.8" />
          <path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" />
        </svg>
      );
    case 'gpu':
      return (
        <svg aria-hidden="true" {...common}>
          <rect x="3" y="6" width="18" height="12" rx="2.5" />
          <circle cx="9" cy="12" r="2.8" />
          <circle cx="16" cy="12" r="2.2" />
          <path d="M7 18v2.5M12 18v2.5M17 18v2.5" />
        </svg>
      );
    case 'layers':
      return (
        <svg aria-hidden="true" {...common}>
          <path d="M12 3l9 4.5-9 4.5-9-4.5L12 3z" />
          <path d="M3 12l9 4.5 9-4.5" />
          <path d="M3 16.5L12 21l9-4.5" />
        </svg>
      );
    case 'memory':
      return (
        <svg aria-hidden="true" {...common}>
          <rect x="3" y="7" width="18" height="10" rx="2" />
          <path d="M7 10v4M10.5 10v4M14 10v4M17.5 10v4M6 17v2.5M10 17v2.5M14 17v2.5M18 17v2.5" />
        </svg>
      );
    case 'terminal':
      return (
        <svg aria-hidden="true" {...common}>
          <rect x="3" y="4" width="18" height="16" rx="2.5" />
          <path d="M7 10l3 2.5-3 2.5M12 15h5" />
        </svg>
      );
    case 'bot':
      return (
        <svg aria-hidden="true" {...common}>
          <rect x="4" y="7" width="16" height="12" rx="3" />
          <path d="M12 3v4M9 13h.01M15 13h.01M9 16.5h6" />
        </svg>
      );
    case 'film':
      return (
        <svg aria-hidden="true" {...common}>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4" />
        </svg>
      );
    case 'html':
      return (
        <svg aria-hidden="true" {...common}>
          <path d="M4 7l-2.5 5L4 17M20 7l2.5 5L20 17" />
          <path d="M9 16l6-8" />
        </svg>
      );
    case 'git-pr':
      return (
        <svg aria-hidden="true" {...common}>
          <circle cx="6" cy="6" r="2.5" />
          <circle cx="6" cy="18" r="2.5" />
          <circle cx="18" cy="18" r="2.5" />
          <path d="M6 8.5v7M18 15.5V9a3 3 0 0 0-3-3h-3.5" />
        </svg>
      );
    case 'play':
      return (
        <svg aria-hidden="true" {...common}>
          <polygon points="7,5 19,12 7,19" fill={color} stroke="none" />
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
              borderRight: `1.5px solid ${palette.border}`,
              borderBottom: `1.5px solid ${palette.border}`,
              borderLeft: `1.5px solid ${palette.border}`,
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
    scale = 1.05;
    const cx = activeSpot.x + activeSpot.w / 2;
    const cy = activeSpot.y + activeSpot.h / 2;
    tx = Math.max(-3.0, Math.min(3.0, (50 - cx) * 0.08));
    ty = Math.max(-3.0, Math.min(3.0, (50 - cy) * 0.08));
  }
  const aspectRatio = spec.aspectRatio && spec.aspectRatio > 0 ? spec.aspectRatio : 1.6;
  const viewportHeight = Math.max(120, height - 36);
  const maxStageWidth = Math.round(viewportHeight * aspectRatio);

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

      {/* Screenshot viewport (aspect-ratio locked, never stretched) */}
      <div
        style={{
          position: 'relative',
          flex: 1,
          overflow: 'hidden',
          background: '#0B0E15',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            position: 'relative',
            width: `min(100%, ${maxStageWidth}px)`,
            aspectRatio: `${aspectRatio}`,
            flexShrink: 0,
            transform: `scale(${scale}) translate(${tx}%, ${ty}%)`,
            transformOrigin: 'center center',
          }}
        >
          <Img
            src={resolved}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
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

const RATING_PILL_STYLES: Record<ComparisonRating, {bg: string; border: string; stroke: string}> = {
  excellent: {
    bg: 'rgba(16, 185, 129, 0.22)',
    border: 'rgba(52, 211, 153, 0.72)',
    stroke: '#6EE7B7',
  },
  good: {
    bg: 'rgba(56, 189, 248, 0.20)',
    border: 'rgba(56, 189, 248, 0.68)',
    stroke: '#7DD3FC',
  },
  fair: {
    bg: 'rgba(245, 158, 11, 0.20)',
    border: 'rgba(251, 191, 36, 0.68)',
    stroke: '#FDE68A',
  },
  poor: {
    bg: 'rgba(244, 63, 94, 0.20)',
    border: 'rgba(251, 113, 133, 0.68)',
    stroke: '#FDA4AF',
  },
};

const RatingBadge: React.FC<{rating: ComparisonRating}> = ({rating}) => {
  const pill = RATING_PILL_STYLES[rating];
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 34,
        height: 30,
        borderRadius: 999,
        background: pill.bg,
        border: `1.5px solid ${pill.border}`,
        flexShrink: 0,
      }}
    >
      {rating === 'excellent' ? (
        <svg aria-hidden="true" width={20} height={20} viewBox="0 0 26 26">
          <circle cx="13" cy="13" r="10.2" fill="none" stroke={pill.stroke} strokeWidth="2.6" />
          <circle cx="13" cy="13" r="4.8" fill="none" stroke={pill.stroke} strokeWidth="2.6" />
        </svg>
      ) : rating === 'good' ? (
        <svg aria-hidden="true" width={20} height={20} viewBox="0 0 26 26">
          <circle cx="13" cy="13" r="9.2" fill="none" stroke={pill.stroke} strokeWidth="2.8" />
        </svg>
      ) : rating === 'fair' ? (
        <svg aria-hidden="true" width={20} height={20} viewBox="0 0 26 26">
          <path
            d="M13 4.2 L22.2 20.4 L3.8 20.4 Z"
            fill="none"
            stroke={pill.stroke}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
        </svg>
      ) : (
        <svg aria-hidden="true" width={20} height={20} viewBox="0 0 26 26">
          <line
            x1="6.5"
            y1="6.5"
            x2="19.5"
            y2="19.5"
            stroke={pill.stroke}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <line
            x1="19.5"
            y1="6.5"
            x2="6.5"
            y2="19.5"
            stroke={pill.stroke}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </svg>
      )}
    </span>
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
                background: active ? 'rgba(28, 39, 62, 0.86)' : 'transparent',
                boxShadow: active ? `inset 4px 0 0 ${THEME.accent}` : 'none',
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
                    background: cIdx === 0 && active ? 'rgba(255, 214, 10, 0.10)' : 'transparent',
                    border:
                      cIdx === 0 && active
                        ? `1px solid ${THEME.accentBorder}`
                        : '1px solid transparent',
                    borderRadius: 10,
                    padding: '4px 8px',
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
  const isTerminalMode =
    spec.previewKind === 'terminal' ||
    (spec.previewKind == null &&
      /\.(sh|bash|zsh|cmd)$|^(cli|terminal|shell)\b/i.test(spec.filename));
  const terminalMetrics =
    spec.metrics && spec.metrics.length > 0
      ? spec.metrics.slice(0, 3)
      : [
          {label: 'STATUS', value: 'READY'},
          {label: 'MODE', value: 'CLI'},
        ];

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
              color: pickReadableText(accent),
              background: accent,
              padding: '3px 11px',
              borderRadius: 7,
              letterSpacing: '0.04em',
            }}
          >
            {spec.statusBadge ??
              (isTerminalMode ? 'CLI · LIVE' : `FRAME ${String(localFrame).padStart(4, '0')}`)}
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
            minWidth: 0,
            overflow: 'hidden',
            padding: compact ? '14px 16px' : '16px 18px',
            background: '#0F1117',
            borderRight: compact ? 'none' : `1px solid ${THEME.border}`,
            borderBottom: compact ? `1px solid ${THEME.border}` : 'none',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-start',
            gap: compact ? 5 : 7,
            fontFamily: THEME.monoFamily,
            fontSize: compact ? 16 : 16.5,
            lineHeight: 1.4,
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
            minWidth: 0,
            overflow: 'hidden',
            padding: compact ? '14px 18px' : '16px 20px',
            background: 'radial-gradient(circle at 60% 30%, rgba(245,158,11,0.16) 0%, #14161D 70%)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 12,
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
              minHeight: 0,
              overflow: 'hidden',
              background: '#0D0E12',
              border: `1.5px solid ${THEME.borderStrong}`,
              borderRadius: 14,
              padding: compact ? '16px 18px' : '18px 20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
            }}
          >
            <div
              style={{
                minWidth: 0,
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                transform: `scale(${headlineScale.toFixed(3)})`,
                transformOrigin: 'left center',
              }}
            >
              <div
                style={{
                  fontSize: compact ? 26 : 27,
                  fontWeight: 900,
                  color: THEME.textPrimary,
                  lineHeight: 1.22,
                }}
              >
                {spec.previewHeadline}
              </div>
              {spec.previewSubtext ? (
                <div
                  style={{
                    fontSize: compact ? 17 : 17.5,
                    fontWeight: 700,
                    lineHeight: 1.35,
                    color: THEME.accentText,
                  }}
                >
                  {spec.previewSubtext}
                </div>
              ) : null}
            </div>

            {!isTerminalMode ? (
              /* Studio Audio Level Meter (video-editor tools only) */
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
            ) : null}
          </div>

          {isTerminalMode ? (
            /* Clean Domain-Neutral CLI / Status Metrics */
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${terminalMetrics.length}, minmax(0, 1fr))`,
                gap: 8,
              }}
            >
              {terminalMetrics.map((m, idx) => {
                const metricColor =
                  idx === 0 ? THEME.emeraldText : idx === 1 ? THEME.accentText : '#38BDF8';
                return (
                  <div
                    key={m.label}
                    style={{
                      background: '#121318',
                      border: `1px solid ${THEME.border}`,
                      borderRadius: 10,
                      padding: '8px 10px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 2,
                      minWidth: 0,
                    }}
                  >
                    <span
                      style={{
                        fontFamily: THEME.monoFamily,
                        fontSize: 11,
                        fontWeight: 700,
                        color: THEME.textSecondary,
                        letterSpacing: '0.04em',
                      }}
                    >
                      {m.label}
                    </span>
                    <span
                      style={{
                        fontFamily: THEME.monoFamily,
                        fontSize: compact ? 15 : 16,
                        fontWeight: 800,
                        color: metricColor,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {m.value}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            /* Mini 3-track Timeline with Live Playhead (video-editor tools only) */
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
          )}
        </div>
      </div>
    </div>
  );
};

type RectBox = {
  x: number;
  y: number;
  w: number;
  h: number;
  layerIdx: number;
  tone: NonNullable<DiagramNode['tone']>;
  label: string;
  sublabel?: string;
  icon?: DiagramIconKind;
};

function cubicPoint(
  p0: [number, number],
  p1: [number, number],
  p2: [number, number],
  p3: [number, number],
  t: number,
): [number, number] {
  const mt = 1 - t;
  const x =
    mt * mt * mt * p0[0] + 3 * mt * mt * t * p1[0] + 3 * mt * t * t * p2[0] + t * t * t * p3[0];
  const y =
    mt * mt * mt * p0[1] + 3 * mt * mt * t * p1[1] + 3 * mt * t * t * p2[1] + t * t * t * p3[1];
  return [x, y];
}

function polylinePoint(pts: Array<[number, number]>, t: number): [number, number] {
  if (pts.length === 0) return [0, 0];
  if (pts.length === 1) return pts[0];
  let total = 0;
  const segLens: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const len = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    segLens.push(len);
    total += len;
  }
  if (total <= 0) return pts[0];
  let dist = Math.max(0, Math.min(1, t)) * total;
  for (let i = 0; i < segLens.length; i++) {
    if (dist <= segLens[i] || i === segLens.length - 1) {
      const localT = segLens[i] > 0 ? dist / segLens[i] : 0;
      return [
        pts[i][0] + (pts[i + 1][0] - pts[i][0]) * localT,
        pts[i][1] + (pts[i + 1][1] - pts[i][1]) * localT,
      ];
    }
    dist -= segLens[i];
  }
  return pts[pts.length - 1];
}

/**
 * Reusable 2D Layered SVG System Architecture Diagram.
 * Renders multi-layer nodes, optional sandbox/boundary groupBox, dialogue-synced
 * step highlights, glowing orthogonal/curved SVG paths, and animated traveling
 * data packets with pill labels. Supports both 16:9 landscape and 9:16 compact Shorts.
 */
export const AnimatedArchitectureDiagram: React.FC<{
  spec: ArchitectureDiagramSpec;
  activeLineIndex?: number;
  startFrame?: number;
  compact?: boolean;
}> = ({spec, activeLineIndex = 0, startFrame = 4, compact = false}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const W = compact ? 920 : 1680;
  const H = compact ? 756 : 550;
  const layers = spec.layers.slice(0, 5);
  const step = spec.stepsByLine?.[activeLineIndex] ?? null;
  const resolveStepNodes = (st: typeof step | undefined) =>
    compact && st?.shortsNodes && st.shortsNodes.length > 0 ? st.shortsNodes : st?.nodes;
  const resolveStepFocus = (st: typeof step | undefined) =>
    compact && st?.shortsFocusNodes && st.shortsFocusNodes.length > 0
      ? st.shortsFocusNodes
      : st?.focusNodes;

  const stepNodes = resolveStepNodes(step);
  const stepFocusNodes = resolveStepFocus(step);
  const hasNodeFilter = Boolean(
    (stepNodes && stepNodes.length > 0) || (stepFocusNodes && stepFocusNodes.length > 0),
  );
  const hasEdgeFilter = Boolean(step?.edges && step.edges.length > 0);
  const isCatalogMode = spec.edges.length === 0;

  // 3-tier visual hierarchy:
  // 1) focusSet: primary node(s) currently being explained (spotlight + "▶ 解説中" badge)
  // 2) contextSet: supporting/input nodes in this step
  // 3) visitedSet: nodes explained in earlier steps (kept legible as context)
  const visitedSet = new Set<string>();
  if (spec.stepsByLine && activeLineIndex > 0) {
    for (let i = 0; i < Math.min(activeLineIndex, spec.stepsByLine.length); i++) {
      const prevSt = spec.stepsByLine[i];
      for (const nid of resolveStepNodes(prevSt) ?? []) visitedSet.add(nid);
      for (const nid of resolveStepFocus(prevSt) ?? []) visitedSet.add(nid);
    }
  }
  const prevStRaw = activeLineIndex > 0 ? spec.stepsByLine?.[activeLineIndex - 1] : null;
  const prevStepNodes = new Set<string>(
    prevStRaw
      ? [...(resolveStepNodes(prevStRaw) ?? []), ...(resolveStepFocus(prevStRaw) ?? [])]
      : [],
  );

  const focusSet = new Set<string>();
  const contextSet = new Set<string>();
  if (stepFocusNodes && stepFocusNodes.length > 0) {
    for (const nid of stepFocusNodes) focusSet.add(nid);
    for (const nid of stepNodes ?? []) {
      if (!focusSet.has(nid)) contextSet.add(nid);
    }
  } else if (stepNodes && stepNodes.length > 0) {
    if (stepNodes.length === 1) {
      focusSet.add(stepNodes[0]);
    } else if (isCatalogMode) {
      // In catalog/comparison mode without edges, highlight all nodes listed in this step equally
      for (const nid of stepNodes) focusSet.add(nid);
    } else {
      const newlyAdded = stepNodes.filter((nid) => !prevStepNodes.has(nid));
      const primaryIds = newlyAdded.length > 0 ? newlyAdded : [stepNodes[stepNodes.length - 1]];
      for (const nid of primaryIds) focusSet.add(nid);
      for (const nid of stepNodes) {
        if (!focusSet.has(nid)) contextSet.add(nid);
      }
    }
  }

  const activeSet = new Set<string>([...focusSet, ...contextSet]);
  const isNodeFocused = (id: string) => hasNodeFilter && focusSet.has(id);
  const isNodeContext = (id: string) => (!hasNodeFilter ? true : contextSet.has(id));
  const isNodeVisited = (id: string) => hasNodeFilter && !activeSet.has(id) && visitedSet.has(id);
  const isEdgeActive = (edgeId: string, from: string, to: string) => {
    if (hasEdgeFilter) {
      return Boolean(step?.edges?.includes(edgeId) || step?.edges?.includes(`${from}->${to}`));
    }
    if (!hasNodeFilter) return true;
    if (activeSet.has(from) && activeSet.has(to)) return true;
    if (focusSet.has(to) && (activeSet.has(from) || visitedSet.has(from))) return true;
    return false;
  };
  const stepCallout =
    (compact && step?.shortsCallout ? step.shortsCallout : undefined) ??
    step?.callout ??
    step?.label ??
    '';

  const estimateVisualUnits = (str: string) => {
    let units = 0;
    for (const ch of str) {
      const code = ch.charCodeAt(0);
      units += code <= 0x7f ? 0.58 : 1.02;
    }
    return units;
  };

  // Layout geometry
  const headerH = compact ? 48 : 42;
  const padX = compact ? (isCatalogMode ? 14 : 16) : 20;
  const groupIndices = layers.map((l, i) => (l.inGroupBox ? i : -1)).filter((i) => i >= 0);
  const hasGroupBox = Boolean(spec.groupBox && groupIndices.length > 0);
  const gStart = hasGroupBox ? Math.min(...groupIndices) : -1;
  const gEnd = hasGroupBox ? Math.max(...groupIndices) : -1;

  const groupTopExtra = hasGroupBox ? (compact ? 30 : 28) : 0;
  const groupBottomExtra = hasGroupBox ? (compact ? 14 : 12) : 0;
  const gapY = isCatalogMode
    ? compact
      ? 14
      : layers.length >= 4
        ? 14
        : 16
    : compact
      ? 44
      : layers.length >= 5
        ? 20
        : layers.length >= 4
          ? 28
          : 38;
  const topY = headerH + 8;
  const bottomPad = compact ? 10 : 14;
  const usableH =
    H - topY - bottomPad - groupTopExtra - groupBottomExtra - gapY * Math.max(0, layers.length - 1);

  // In compact edge-free catalog mode, wrap 4+ node layers into a crisp 2-column sub-grid
  const compactSubGrid = compact && isCatalogMode;
  const layerSubRows = layers.map((layer) =>
    compactSubGrid && layer.nodes.length >= 4 ? Math.ceil(layer.nodes.length / 2) : 1,
  );
  const compactHeaderH = compact ? 22 : 0;
  const subRowGap = 10;

  let layerHeights: number[];
  if (compactSubGrid) {
    const totalSubRows = layerSubRows.reduce((sum, r) => sum + r, 0);
    const totalHeaders = compactHeaderH * layers.length;
    const totalSubGaps = layerSubRows.reduce((sum, r) => sum + Math.max(0, r - 1) * subRowGap, 0);
    const unitCardH = Math.max(
      76,
      Math.floor((usableH - totalHeaders - totalSubGaps) / Math.max(1, totalSubRows)),
    );
    layerHeights = layerSubRows.map(
      (rows) => compactHeaderH + rows * unitCardH + Math.max(0, rows - 1) * subRowGap,
    );
  } else {
    const minRowH = compact ? 94 : layers.length >= 5 ? 56 : layers.length >= 4 ? 64 : 74;
    const uniformH = Math.max(minRowH, Math.floor(usableH / Math.max(1, layers.length)));
    layerHeights = layers.map(() => uniformH);
  }

  const leftChannelW = isCatalogMode ? (compact ? 0 : 16) : compact ? 22 : 30;
  const rightChannelW = isCatalogMode ? (compact ? 0 : 6) : compact ? 22 : 32;
  const layerLabelW = compact ? 0 : isCatalogMode ? 164 : 178;
  const layerLabelX = padX + (hasGroupBox ? 14 : 0);
  const nodeAreaX = layerLabelX + layerLabelW + leftChannelW;
  const nodeAreaRight = W - padX - (hasGroupBox ? 16 : 0) - rightChannelW;
  const nodeAreaW = nodeAreaRight - nodeAreaX;

  const layerYs: number[] = [];
  let curY = topY;
  for (let i = 0; i < layers.length; i++) {
    if (hasGroupBox && i === gStart) {
      curY += groupTopExtra;
    }
    layerYs.push(curY);
    curY += layerHeights[i];
    if (hasGroupBox && i === gEnd) {
      curY += groupBottomExtra;
    }
    curY += gapY;
  }

  const nodeBoxes = new Map<string, RectBox>();
  layers.forEach((layer, li) => {
    const y = layerYs[li];
    const lh = layerHeights[li];
    const subRows = layerSubRows[li];
    const cardTopOffset = compact ? compactHeaderH : 0;

    if (compactSubGrid && subRows > 1) {
      const cols = 2;
      const colGap = 12;
      const cardW = Math.floor((nodeAreaW - colGap * (cols - 1)) / cols);
      const cardH = Math.floor((lh - cardTopOffset - subRowGap * (subRows - 1)) / subRows);
      layer.nodes.forEach((node, ni) => {
        const row = Math.floor(ni / cols);
        const col = ni % cols;
        nodeBoxes.set(node.id, {
          x: nodeAreaX + col * (cardW + colGap),
          y: y + cardTopOffset + row * (cardH + subRowGap),
          w: cardW,
          h: cardH,
          layerIdx: li,
          tone: node.tone ?? layer.tone ?? 'sky',
          label: node.label,
          sublabel: node.sublabel,
          icon: node.icon,
        });
      });
    } else {
      const totalSpan = layer.nodes.reduce((sum, n) => sum + (n.span ?? 1), 0);
      const nodeGap = isCatalogMode
        ? compact
          ? layer.nodes.length >= 3
            ? 10
            : 14
          : layer.nodes.length >= 4
            ? 16
            : layer.nodes.length === 3
              ? 20
              : 32
        : compact
          ? 30
          : 76;
      const availW = nodeAreaW - nodeGap * Math.max(0, layer.nodes.length - 1);
      let nx = nodeAreaX;
      const cardH = lh - cardTopOffset;

      layer.nodes.forEach((node) => {
        const w = Math.floor((availW * (node.span ?? 1)) / Math.max(1, totalSpan));
        nodeBoxes.set(node.id, {
          x: nx,
          y: y + cardTopOffset,
          w,
          h: cardH,
          layerIdx: li,
          tone: node.tone ?? layer.tone ?? 'sky',
          label: node.label,
          sublabel: node.sublabel,
          icon: node.icon,
        });
        nx += w + nodeGap;
      });
    }
  });

  // Pre-count outgoing/incoming vertical ports per node to avoid edge overlap
  const outCounts = new Map<string, number>();
  const inCounts = new Map<string, number>();
  const outSeen = new Map<string, number>();
  const inSeen = new Map<string, number>();
  for (const edge of spec.edges) {
    const a = nodeBoxes.get(edge.from);
    const b = nodeBoxes.get(edge.to);
    if (!a || !b || a.layerIdx === b.layerIdx) continue;
    outCounts.set(edge.from, (outCounts.get(edge.from) ?? 0) + 1);
    inCounts.set(edge.to, (inCounts.get(edge.to) ?? 0) + 1);
  }

  const packetPhase = (Math.max(0, frame - startFrame) % 48) / 48;
  const reversePhase = 1 - packetPhase;
  const calloutPop = spring({
    frame: Math.max(0, frame - startFrame),
    fps,
    config: {damping: 16, stiffness: 220},
    durationInFrames: 16,
  });

  const groupPalette = TONE_PALETTE[spec.groupBox?.tone ?? 'emerald'];
  const groupLit = Boolean(step?.highlightGroupBox);
  const groupBoxY = hasGroupBox ? layerYs[gStart] - groupTopExtra : 0;
  const groupBoxH = hasGroupBox
    ? layerYs[gEnd] + layerHeights[gEnd] + groupBottomExtra - groupBoxY
    : 0;
  const groupBoxX = padX;
  const groupBoxW = W - padX * 2;

  // Optional subtle pan/zoom toward active highlighted nodes (disabled in dense catalog mode unless explicitly enabled)
  let bodyTransform: string | undefined;
  const enableZoom = isCatalogMode ? spec.zoomToActive === true : spec.zoomToActive !== false;
  const zoomTargets = focusSet.size > 0 ? [...focusSet] : (stepNodes ?? []);
  if (
    enableZoom &&
    hasNodeFilter &&
    zoomTargets.length > 0 &&
    zoomTargets.length < nodeBoxes.size
  ) {
    let sumX = 0;
    let sumY = 0;
    let count = 0;
    for (const nid of zoomTargets) {
      const b = nodeBoxes.get(nid);
      if (b) {
        sumX += b.x + b.w / 2;
        sumY += b.y + b.h / 2;
        count += 1;
      }
    }
    if (count > 0) {
      const cx = sumX / count;
      const cy = sumY / count;
      const zoomProg = spring({
        frame: Math.max(0, frame - startFrame),
        fps,
        config: {damping: 20, stiffness: 140},
        durationInFrames: 18,
      });
      const targetScale = compact ? 1.045 : 1.035;
      const s = interpolate(zoomProg, [0, 1], [1, targetScale]);
      const rawTx = (W / 2 - cx) * (s - 1) * 0.7;
      const rawTy = (H / 2 - cy) * (s - 1) * 0.7;
      const tx = Math.max(-22, Math.min(22, rawTx));
      const ty = Math.max(-14, Math.min(14, rawTy));
      bodyTransform = `translate(${(W / 2 + tx).toFixed(1)}, ${(H / 2 + ty).toFixed(1)}) scale(${s.toFixed(4)}) translate(${(-W / 2).toFixed(1)}, ${(-H / 2).toFixed(1)})`;
    }
  }

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: H,
        background: 'rgba(13, 16, 24, 0.92)',
        border: `1.5px solid ${THEME.border}`,
        borderRadius: 18,
        overflow: 'hidden',
      }}
    >
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        height="100%"
        style={{display: 'block'}}
      >
        <defs>
          <pattern id="arch-grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path
              d="M 32 0 L 0 0 0 32"
              fill="none"
              stroke="rgba(148, 163, 184, 0.06)"
              strokeWidth="1"
            />
          </pattern>
          {Object.entries(TONE_PALETTE).map(([toneKey, pal]) => (
            <marker
              key={toneKey}
              id={`arch-arrow-${toneKey}`}
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill={pal.icon} />
            </marker>
          ))}
        </defs>

        {/* Subtle technical grid */}
        <rect x="0" y="0" width={W} height={H} fill="url(#arch-grid)" />

        {/* Header bar: Title + Active Step Callout */}
        {spec.title ? (
          <text
            x={padX + 4}
            y={compact ? 30 : 28}
            fill={THEME.emeraldText}
            fontFamily={THEME.monoFamily}
            fontSize={compact ? 17 : 18}
            fontWeight={800}
            letterSpacing="0.06em"
          >
            {spec.title}
          </text>
        ) : null}

        {stepCallout
          ? (() => {
              const calloutText = `▶ ${stepCallout}`;
              const maxPillW = compact ? 430 : 580;
              const baseFontSize = compact ? 15 : 16;
              const pillW = Math.min(maxPillW, (stepCallout.length + 2) * (compact ? 16 : 17) + 38);
              const availableTextW = pillW - 30;
              const estimatedTextW = estimateVisualUnits(calloutText) * baseFontSize;
              const scaledFontSize =
                estimatedTextW > availableTextW
                  ? Math.max(11, Math.floor((baseFontSize * availableTextW) / estimatedTextW))
                  : baseFontSize;
              const needsTextLength =
                estimateVisualUnits(calloutText) * scaledFontSize > availableTextW;
              return (
                <g opacity={calloutPop} transform={`translate(${W - padX}, ${compact ? 10 : 8})`}>
                  <rect
                    x={-pillW}
                    y="0"
                    width={pillW}
                    height={compact ? 30 : 28}
                    rx="14"
                    fill="rgba(245, 158, 11, 0.22)"
                    stroke="rgba(251, 191, 36, 0.92)"
                    strokeWidth="1.6"
                  />
                  <text
                    x={-15}
                    y={compact ? 20 : 19}
                    textAnchor="end"
                    fill="#FEF08A"
                    fontFamily={THEME.fontFamily}
                    fontSize={scaledFontSize}
                    fontWeight={800}
                    textLength={needsTextLength ? availableTextW : undefined}
                    lengthAdjust={needsTextLength ? 'spacingAndGlyphs' : undefined}
                  >
                    {calloutText}
                  </text>
                </g>
              );
            })()
          : null}

        <g transform={bodyTransform}>
          {/* Optional GroupBox (e.g. Android App Sandbox boundary) */}
          {hasGroupBox && spec.groupBox ? (
            <g>
              <rect
                x={groupBoxX}
                y={groupBoxY}
                width={groupBoxW}
                height={groupBoxH}
                rx="16"
                fill={groupLit ? 'rgba(52, 211, 153, 0.08)' : 'rgba(15, 23, 42, 0.35)'}
                stroke={groupLit ? groupPalette.icon : groupPalette.border}
                strokeWidth={groupLit ? 3 : 1.8}
                strokeDasharray="10 6"
              />
              <rect
                x={groupBoxX + 14}
                y={groupBoxY - 11}
                width={Math.min(groupBoxW - 28, spec.groupBox.label.length * 14 + 28)}
                height="24"
                rx="8"
                fill="#0E131D"
                stroke={groupLit ? groupPalette.icon : groupPalette.border}
                strokeWidth="1.5"
              />
              <text
                x={groupBoxX + 26}
                y={groupBoxY + 5}
                fill={groupLit ? '#A7F3D0' : groupPalette.icon}
                fontFamily={THEME.fontFamily}
                fontSize="14"
                fontWeight={800}
              >
                {spec.groupBox.label}
              </text>
            </g>
          ) : null}

          {/* Layer labels */}
          {layers.map((layer, li) => {
            const y = layerYs[li];
            const lh = layerHeights[li];
            const pal = TONE_PALETTE[layer.tone ?? 'sky'];
            const layerHasFocused = layer.nodes.some((n) => isNodeFocused(n.id));
            if (compact) {
              return (
                <g key={layer.id}>
                  <rect
                    x={nodeAreaX}
                    y={y + 1}
                    width={4}
                    height={14}
                    rx={2}
                    fill={pal.icon}
                    opacity={layerHasFocused ? 1 : 0.85}
                  />
                  <text
                    x={nodeAreaX + 10}
                    y={y + 13}
                    fill={layerHasFocused ? '#F8FAFC' : pal.icon}
                    fontFamily={THEME.fontFamily}
                    fontSize="14.5"
                    fontWeight={800}
                    opacity={layerHasFocused ? 1 : 0.94}
                  >
                    {layer.label}
                  </text>
                </g>
              );
            }
            const labelBoxW = layerLabelW - 10;
            const availLabelW = labelBoxW - 16;
            const baseLabelFs = 16;
            const estLabelW = estimateVisualUnits(layer.label) * baseLabelFs;
            const labelFs =
              estLabelW > availLabelW
                ? Math.max(12, Math.floor((baseLabelFs * availLabelW) / estLabelW))
                : baseLabelFs;
            return (
              <g key={layer.id}>
                <rect
                  x={layerLabelX}
                  y={y}
                  width={labelBoxW}
                  height={lh}
                  rx="12"
                  fill={layerHasFocused ? 'rgba(26, 38, 60, 0.96)' : 'rgba(20, 27, 41, 0.92)'}
                  stroke={layerHasFocused ? pal.icon : pal.border}
                  strokeWidth={layerHasFocused ? 2 : 1.3}
                  opacity={1}
                />
                <text
                  x={layerLabelX + labelBoxW / 2}
                  y={y + lh / 2 + 5}
                  textAnchor="middle"
                  fill={layerHasFocused ? '#FFFFFF' : pal.icon}
                  fontFamily={THEME.fontFamily}
                  fontSize={labelFs}
                  fontWeight={800}
                >
                  {layer.label}
                </text>
              </g>
            );
          })}

          {/* Edges (drawn below nodes or with clear gap routing + animated packets) */}
          {(() => {
            const edgeLabelPills: Array<{
              key: string;
              label: string;
              x: number;
              y: number;
              active: boolean;
              iconColor: string;
            }> = [];
            const edgePaths = spec.edges.map((edge, ei) => {
              const fromBox = nodeBoxes.get(edge.from);
              const toBox = nodeBoxes.get(edge.to);
              if (!fromBox || !toBox) return null;

              const edgeKey = edge.id ?? `${edge.from}->${edge.to}`;
              const active = isEdgeActive(edgeKey, edge.from, edge.to);
              const toneKey = edge.tone ?? fromBox.tone;
              const pal = TONE_PALETTE[toneKey];

              const sameLayer = fromBox.layerIdx === toBox.layerIdx;
              const layerDelta = Math.abs(toBox.layerIdx - fromBox.layerIdx);

              let d = '';
              let labelPos: [number, number] = [0, 0];
              let packetPos: [number, number] = [0, 0];
              let reversePos: [number, number] = [0, 0];

              if (sameLayer) {
                const leftToRight = fromBox.x < toBox.x;
                const x1 = leftToRight ? fromBox.x + fromBox.w : fromBox.x;
                const x2 = leftToRight ? toBox.x : toBox.x + toBox.w;
                const y = fromBox.y + fromBox.h / 2;
                d = `M ${x1} ${y} L ${x2} ${y}`;
                labelPos = [(x1 + x2) / 2, y - 24];
                packetPos = polylinePoint(
                  [
                    [x1, y],
                    [x2, y],
                  ],
                  packetPhase,
                );
                reversePos = polylinePoint(
                  [
                    [x1, y],
                    [x2, y],
                  ],
                  reversePhase,
                );
              } else if (layerDelta > 1) {
                const fromRightHalf = fromBox.x + fromBox.w / 2 >= nodeAreaX + nodeAreaW * 0.5;
                if (fromRightHalf) {
                  const rChX = nodeAreaRight + 10 + (ei % 2) * 7;
                  const y1 = fromBox.y + fromBox.h / 2;
                  const gapMidY = toBox.y - gapY / 2;
                  const targetX = toBox.x + toBox.w * 0.72;
                  const pts: Array<[number, number]> = [
                    [fromBox.x + fromBox.w, y1],
                    [rChX, y1],
                    [rChX, gapMidY],
                    [targetX, gapMidY],
                    [targetX, toBox.y],
                  ];
                  d = pts.map((pt, pi) => `${pi === 0 ? 'M' : 'L'} ${pt[0]} ${pt[1]}`).join(' ');
                  labelPos = [Math.min(rChX - 58, (rChX + targetX) / 2), gapMidY];
                  packetPos = polylinePoint(pts, packetPhase);
                  reversePos = polylinePoint(pts, reversePhase);
                } else {
                  const lChX = nodeAreaX - 12 - (ei % 2) * 6;
                  const y1 = fromBox.y + fromBox.h / 2;
                  const y2 = toBox.y + toBox.h / 2;
                  const pts: Array<[number, number]> = [
                    [fromBox.x, y1],
                    [lChX, y1],
                    [lChX, y2],
                    [toBox.x, y2],
                  ];
                  d = pts.map((pt, pi) => `${pi === 0 ? 'M' : 'L'} ${pt[0]} ${pt[1]}`).join(' ');
                  labelPos = [lChX + 54, toBox.y - gapY / 2];
                  packetPos = polylinePoint(pts, packetPhase);
                  reversePos = polylinePoint(pts, reversePhase);
                }
              } else {
                const outIdx = outSeen.get(edge.from) ?? 0;
                outSeen.set(edge.from, outIdx + 1);
                const outTot = outCounts.get(edge.from) ?? 1;
                const outFrac = (outIdx + 1) / (outTot + 1);

                const inIdx = inSeen.get(edge.to) ?? 0;
                inSeen.set(edge.to, inIdx + 1);
                const inTot = inCounts.get(edge.to) ?? 1;
                const inFrac = (inIdx + 1) / (inTot + 1);

                const x1 = fromBox.x + fromBox.w * outFrac;
                const y1 = fromBox.y + fromBox.h;
                const x2 = toBox.x + toBox.w * inFrac;
                const y2 = toBox.y;
                const midY = (y1 + y2) / 2;
                const p0: [number, number] = [x1, y1];
                const p1: [number, number] = [x1, midY];
                const p2: [number, number] = [x2, midY];
                const p3: [number, number] = [x2, y2];
                d = `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
                labelPos = cubicPoint(p0, p1, p2, p3, 0.5);
                packetPos = cubicPoint(p0, p1, p2, p3, packetPhase);
                reversePos = cubicPoint(p0, p1, p2, p3, reversePhase);
              }

              return (
                <g key={edgeKey} opacity={active ? 1 : 0.16}>
                  {active ? (
                    <path
                      d={d}
                      fill="none"
                      stroke={pal.glow}
                      strokeWidth={7}
                      strokeLinecap="round"
                    />
                  ) : null}
                  <path
                    d={d}
                    fill="none"
                    stroke={pal.icon}
                    strokeWidth={active ? 3 : 2}
                    strokeDasharray={edge.dashed ? '7 5' : undefined}
                    markerEnd={`url(#arch-arrow-${toneKey})`}
                    markerStart={edge.bidirectional ? `url(#arch-arrow-${toneKey})` : undefined}
                  />
                  {active ? (
                    <>
                      <circle cx={packetPos[0]} cy={packetPos[1]} r={11} fill={pal.glow} />
                      <circle cx={packetPos[0]} cy={packetPos[1]} r={5} fill="#FFFFFF" />
                      {edge.bidirectional ? (
                        <>
                          <circle cx={reversePos[0]} cy={reversePos[1]} r={10} fill={pal.glow} />
                          <circle cx={reversePos[0]} cy={reversePos[1]} r={4.5} fill="#FFFFFF" />
                        </>
                      ) : null}
                    </>
                  ) : null}
                  {(() => {
                    if (edge.label) {
                      edgeLabelPills.push({
                        key: edgeKey,
                        label: edge.label,
                        x: labelPos[0],
                        y: labelPos[1],
                        active,
                        iconColor: pal.icon,
                      });
                    }
                    return null;
                  })()}
                </g>
              );
            });

            return (
              <>
                {edgePaths}

                {/* Layer Nodes */}
                {layers.map((layer, li) =>
                  layer.nodes.map((node, ni) => {
                    const box = nodeBoxes.get(node.id);
                    if (!box) return null;
                    const pal = TONE_PALETTE[box.tone];
                    const focused = isNodeFocused(node.id);
                    const contextActive = isNodeContext(node.id);
                    const visited = isNodeVisited(node.id);
                    const enter = spring({
                      frame: Math.max(0, frame - (startFrame + li * 3 + ni * 1.5)),
                      fps,
                      config: {damping: 16, stiffness: 220},
                      durationInFrames: 14,
                    });
                    // High-contrast legibility floor so inactive/unvisited cards stay crisp on mobile & desktop
                    const targetOpacity = focused
                      ? 1
                      : contextActive
                        ? 0.94
                        : visited
                          ? 0.86
                          : isCatalogMode
                            ? 0.78
                            : 0.62;
                    const focusPulse = focused
                      ? 0.5 +
                        0.5 * Math.sin(((frame - startFrame) / Math.max(1, fps)) * Math.PI * 2.4)
                      : 0;

                    // Show "▶ 解説中" pill only on single-node spotlights so multi-card highlights stay clean
                    const showSpotlightBadge = focused && focusSet.size === 1;
                    const badgeW = compact ? 70 : 78;
                    const badgeH = compact ? 20 : 22;
                    const badgeX = box.x + box.w - badgeW - 10;
                    const badgeY = box.y + 10;

                    // Adaptive card layout based on card aspect & width
                    const useStackedLayout = !compact && box.w < 400 && box.h >= 120;
                    const useCompactTwoRow = compact && box.w < 340;

                    const titleColor = focused ? '#FFFFFF' : contextActive ? '#F8FAFC' : '#E2E8F0';
                    const subColor = focused ? '#E2E8F0' : contextActive ? '#CBD5E1' : '#94A3B8';

                    const fitFont = (text: string, maxW: number, baseFs: number, minFs: number) => {
                      const est = estimateVisualUnits(text) * baseFs;
                      const fs =
                        est > maxW ? Math.max(minFs, Math.floor((baseFs * maxW) / est)) : baseFs;
                      const needsShrink = estimateVisualUnits(text) * fs > maxW;
                      return {fs, needsShrink};
                    };

                    return (
                      <g
                        key={node.id}
                        opacity={interpolate(enter, [0, 1], [0, targetOpacity])}
                        transform={`translate(0, ${interpolate(enter, [0, 1], [8, 0])})`}
                      >
                        {focused ? (
                          <>
                            <rect
                              x={box.x - 3.5}
                              y={box.y - 3.5}
                              width={box.w + 7}
                              height={box.h + 7}
                              rx="16"
                              fill="none"
                              stroke={pal.glow}
                              strokeWidth={5 + focusPulse * 2.5}
                            />
                            <rect
                              x={box.x - 1}
                              y={box.y - 1}
                              width={box.w + 2}
                              height={box.h + 2}
                              rx="14"
                              fill={pal.bg}
                              opacity={0.4 + focusPulse * 0.14}
                            />
                          </>
                        ) : contextActive ? (
                          <rect
                            x={box.x - 1.5}
                            y={box.y - 1.5}
                            width={box.w + 3}
                            height={box.h + 3}
                            rx="14.5"
                            fill="none"
                            stroke={pal.glow}
                            strokeWidth="2.5"
                            opacity={0.5}
                          />
                        ) : null}
                        <rect
                          x={box.x}
                          y={box.y}
                          width={box.w}
                          height={box.h}
                          rx="13"
                          fill={
                            focused
                              ? '#1B2942'
                              : contextActive
                                ? '#162136'
                                : isCatalogMode
                                  ? '#131B2C'
                                  : '#111725'
                          }
                          stroke={
                            focused
                              ? pal.icon
                              : contextActive || visited
                                ? pal.border
                                : 'rgba(148, 163, 184, 0.34)'
                          }
                          strokeWidth={focused ? 2.8 : contextActive ? 1.8 : 1.3}
                        />
                        {/* Subtle top tone bar for crisp card identity */}
                        <rect
                          x={box.x + 12}
                          y={box.y + 1}
                          width={Math.max(24, box.w - 24)}
                          height={focused ? 3 : 2}
                          rx="1.5"
                          fill={pal.icon}
                          opacity={focused ? 0.95 : 0.45}
                        />
                        {showSpotlightBadge ? (
                          <g>
                            <rect
                              x={badgeX}
                              y={badgeY}
                              width={badgeW}
                              height={badgeH}
                              rx={badgeH / 2}
                              fill={pal.icon}
                            />
                            <text
                              x={badgeX + badgeW / 2}
                              y={badgeY + badgeH / 2 + 4}
                              textAnchor="middle"
                              fill="#090D16"
                              fontFamily={THEME.fontFamily}
                              fontSize={compact ? 11 : 12}
                              fontWeight={900}
                            >
                              ▶ 解説中
                            </text>
                          </g>
                        ) : null}

                        {useStackedLayout
                          ? (() => {
                              // 16:9 4-column card: icon top-left, badge top-right, full-width title + sublabel
                              const iconSz = 34;
                              const iconX = box.x + 14;
                              const iconY = box.y + 14;
                              const textX = box.x + 14;
                              const availW = box.w - 28;
                              const titleFit = fitFont(box.label, availW, 21, 15);
                              const subFit = box.sublabel
                                ? fitFont(box.sublabel, availW, 14.5, 12)
                                : null;
                              return (
                                <>
                                  <rect
                                    x={iconX}
                                    y={iconY}
                                    width={iconSz}
                                    height={iconSz}
                                    rx="9"
                                    fill={pal.bg}
                                    stroke={pal.border}
                                    strokeWidth="1.2"
                                  />
                                  <foreignObject x={iconX} y={iconY} width={iconSz} height={iconSz}>
                                    <div
                                      style={{
                                        width: iconSz,
                                        height: iconSz,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                      }}
                                    >
                                      <DiagramIcon kind={box.icon} size={19} color={pal.icon} />
                                    </div>
                                  </foreignObject>
                                  <text
                                    x={textX}
                                    y={box.y + (box.sublabel ? 86 : 94)}
                                    fill={titleColor}
                                    fontFamily={THEME.fontFamily}
                                    fontSize={titleFit.fs}
                                    fontWeight={800}
                                    textLength={titleFit.needsShrink ? availW : undefined}
                                    lengthAdjust={
                                      titleFit.needsShrink ? 'spacingAndGlyphs' : undefined
                                    }
                                  >
                                    {box.label}
                                  </text>
                                  {box.sublabel && subFit ? (
                                    <text
                                      x={textX}
                                      y={box.y + 118}
                                      fill={subColor}
                                      fontFamily={THEME.fontFamily}
                                      fontSize={subFit.fs}
                                      fontWeight={600}
                                      textLength={subFit.needsShrink ? availW : undefined}
                                      lengthAdjust={
                                        subFit.needsShrink ? 'spacingAndGlyphs' : undefined
                                      }
                                    >
                                      {box.sublabel}
                                    </text>
                                  ) : null}
                                </>
                              );
                            })()
                          : useCompactTwoRow
                            ? (() => {
                                // 9:16 3-column card: compact icon + title on row 1, full-width sublabel on row 2
                                const iconSz = 28;
                                const iconX = box.x + 12;
                                const iconY = box.y + 18;
                                const titleX = iconX + iconSz + 8;
                                const availTitleW = box.x + box.w - 10 - titleX;
                                const availSubW = box.w - 24;
                                const titleFit = fitFont(box.label, availTitleW, 18, 13.5);
                                const subFit = box.sublabel
                                  ? fitFont(box.sublabel, availSubW, 14, 11.5)
                                  : null;
                                return (
                                  <>
                                    <rect
                                      x={iconX}
                                      y={iconY}
                                      width={iconSz}
                                      height={iconSz}
                                      rx="8"
                                      fill={pal.bg}
                                      stroke={pal.border}
                                      strokeWidth="1.2"
                                    />
                                    <foreignObject
                                      x={iconX}
                                      y={iconY}
                                      width={iconSz}
                                      height={iconSz}
                                    >
                                      <div
                                        style={{
                                          width: iconSz,
                                          height: iconSz,
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                        }}
                                      >
                                        <DiagramIcon kind={box.icon} size={16} color={pal.icon} />
                                      </div>
                                    </foreignObject>
                                    <text
                                      x={titleX}
                                      y={iconY + 20}
                                      fill={titleColor}
                                      fontFamily={THEME.fontFamily}
                                      fontSize={titleFit.fs}
                                      fontWeight={800}
                                      textLength={titleFit.needsShrink ? availTitleW : undefined}
                                      lengthAdjust={
                                        titleFit.needsShrink ? 'spacingAndGlyphs' : undefined
                                      }
                                    >
                                      {box.label}
                                    </text>
                                    {box.sublabel && subFit ? (
                                      <text
                                        x={box.x + 12}
                                        y={box.y + box.h - 24}
                                        fill={subColor}
                                        fontFamily={THEME.fontFamily}
                                        fontSize={subFit.fs}
                                        fontWeight={600}
                                        textLength={subFit.needsShrink ? availSubW : undefined}
                                        lengthAdjust={
                                          subFit.needsShrink ? 'spacingAndGlyphs' : undefined
                                        }
                                      >
                                        {box.sublabel}
                                      </text>
                                    ) : null}
                                  </>
                                );
                              })()
                            : (() => {
                                // Wide horizontal card (16:9 2-3 cols or 9:16 2x2 sub-grid)
                                const iconBoxSize = compact ? 36 : 42;
                                const iconX = box.x + 14;
                                const iconY = box.y + (box.h - iconBoxSize) / 2;
                                const textX = iconX + iconBoxSize + 12;
                                const rightReserve =
                                  showSpotlightBadge && box.h < 110 ? badgeW + 18 : 14;
                                const availTitleW = Math.max(
                                  80,
                                  box.x + box.w - rightReserve - textX,
                                );
                                const availSubW = Math.max(80, box.x + box.w - 14 - textX);
                                const titleFit = fitFont(
                                  box.label,
                                  availTitleW,
                                  compact ? 19.5 : 21,
                                  14,
                                );
                                const subFit = box.sublabel
                                  ? fitFont(box.sublabel, availSubW, compact ? 14 : 15, 11.5)
                                  : null;
                                return (
                                  <>
                                    <rect
                                      x={iconX}
                                      y={iconY}
                                      width={iconBoxSize}
                                      height={iconBoxSize}
                                      rx="10"
                                      fill={pal.bg}
                                      stroke={pal.border}
                                      strokeWidth="1.2"
                                    />
                                    <foreignObject
                                      x={iconX}
                                      y={iconY}
                                      width={iconBoxSize}
                                      height={iconBoxSize}
                                    >
                                      <div
                                        style={{
                                          width: iconBoxSize,
                                          height: iconBoxSize,
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                        }}
                                      >
                                        <DiagramIcon
                                          kind={box.icon}
                                          size={compact ? 20 : 23}
                                          color={pal.icon}
                                        />
                                      </div>
                                    </foreignObject>
                                    <text
                                      x={textX}
                                      y={
                                        box.sublabel ? box.y + box.h / 2 - 4 : box.y + box.h / 2 + 7
                                      }
                                      fill={titleColor}
                                      fontFamily={THEME.fontFamily}
                                      fontSize={titleFit.fs}
                                      fontWeight={800}
                                      textLength={titleFit.needsShrink ? availTitleW : undefined}
                                      lengthAdjust={
                                        titleFit.needsShrink ? 'spacingAndGlyphs' : undefined
                                      }
                                    >
                                      {box.label}
                                    </text>
                                    {box.sublabel && subFit ? (
                                      <text
                                        x={textX}
                                        y={box.y + box.h / 2 + 21}
                                        fill={subColor}
                                        fontFamily={THEME.fontFamily}
                                        fontSize={subFit.fs}
                                        fontWeight={600}
                                        textLength={subFit.needsShrink ? availSubW : undefined}
                                        lengthAdjust={
                                          subFit.needsShrink ? 'spacingAndGlyphs' : undefined
                                        }
                                      >
                                        {box.sublabel}
                                      </text>
                                    ) : null}
                                  </>
                                );
                              })()}
                      </g>
                    );
                  }),
                )}

                {/* Top-most Edge Label Pills (rendered above nodes so never occluded) */}
                {edgeLabelPills.map((pill) => (
                  <g
                    key={`pill-${pill.key}`}
                    opacity={pill.active ? 1 : 0.24}
                    transform={`translate(${pill.x}, ${pill.y})`}
                  >
                    <rect
                      x={-(pill.label.length * (compact ? 6.4 : 6.8) + 14)}
                      y={-11}
                      width={pill.label.length * (compact ? 12.8 : 13.6) + 28}
                      height={22}
                      rx={11}
                      fill="#0D111A"
                      stroke={pill.active ? pill.iconColor : THEME.border}
                      strokeWidth={pill.active ? 1.5 : 1}
                    />
                    <text
                      x="0"
                      y="4.5"
                      textAnchor="middle"
                      fill={pill.active ? '#F8FAFC' : THEME.textSecondary}
                      fontFamily={THEME.monoFamily}
                      fontSize={compact ? 12 : 13}
                      fontWeight={700}
                    >
                      {pill.label}
                    </text>
                  </g>
                ))}
              </>
            );
          })()}
        </g>
      </svg>
    </div>
  );
};

/**
 * Dual-lane animated SVG pipeline comparison (Before / Legacy vs After / New Tool).
 * Renders side-by-side in 16:9 landscape and stacked in 9:16 Shorts with live traveling packets.
 */
export const AnimatedSplitComparison: React.FC<{
  spec: SplitPipelineSpec;
  activeFocus?: string;
  startFrame?: number;
  compact?: boolean;
}> = ({spec, activeFocus, startFrame = 4, compact = false}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const W = compact ? 920 : 1680;
  const H = compact ? 740 : 480;

  const focusBefore = activeFocus === 'pain' || activeFocus === 'left';
  const focusAfter = activeFocus === 'solution' || activeFocus === 'right';
  const showBoth = !focusBefore && !focusAfter;

  const beforeLit = showBoth || focusBefore;
  const afterLit = showBoth || focusAfter;

  const slowPhase = (Math.max(0, frame - startFrame) % 72) / 72;
  const fastPhase = (Math.max(0, frame - startFrame) % 36) / 36;

  const renderLane = (
    lane: SplitPipelineSpec['before'],
    x: number,
    y: number,
    w: number,
    h: number,
    lit: boolean,
    phase: number,
    defaultTone: NonNullable<DiagramNode['tone']>,
    laneIdx: number,
  ) => {
    const pal = TONE_PALETTE[lane.tone ?? defaultTone];
    const steps = lane.steps.slice(0, 4);
    const headerH = compact ? 68 : 76;
    const pad = compact ? 18 : 22;
    const innerY = y + headerH;
    const innerH = h - headerH - pad;
    const gap = compact ? 16 : 22;
    const stepH = Math.floor(
      (innerH - gap * Math.max(0, steps.length - 1)) / Math.max(1, steps.length),
    );

    return (
      <g key={lane.badge} opacity={lit ? 1 : 0.34}>
        {/* Lane panel */}
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={18}
          fill={lit ? 'rgba(18, 23, 35, 0.94)' : 'rgba(13, 16, 24, 0.72)'}
          stroke={lit ? pal.icon : THEME.border}
          strokeWidth={lit ? 2.4 : 1.3}
        />
        <rect x={x} y={y} width={w} height={6} rx={3} fill={pal.icon} />

        {/* Badge + Title + Summary pill */}
        <rect
          x={x + pad}
          y={y + 18}
          width={Math.min(280, lane.badge.length * 13 + 26)}
          height={28}
          rx={8}
          fill={pal.bg}
          stroke={pal.border}
          strokeWidth={1.2}
        />
        <text
          x={x + pad + 13}
          y={y + 37}
          fill={pal.icon}
          fontFamily={THEME.monoFamily}
          fontSize={15}
          fontWeight={800}
        >
          {lane.badge}
        </text>
        {lane.summaryTag ? (
          <g transform={`translate(${x + w - pad}, ${y + 18})`}>
            <rect
              x={-Math.min(300, lane.summaryTag.length * 14 + 26)}
              y={0}
              width={Math.min(300, lane.summaryTag.length * 14 + 26)}
              height={28}
              rx={14}
              fill={pal.bg}
              stroke={pal.icon}
              strokeWidth={1.2}
            />
            <text
              x={-13}
              y={19}
              textAnchor="end"
              fill="#F8FAFC"
              fontFamily={THEME.fontFamily}
              fontSize={14}
              fontWeight={800}
            >
              {lane.summaryTag}
            </text>
          </g>
        ) : null}
        <text
          x={x + pad}
          y={y + (compact ? 62 : 66)}
          fill={THEME.textPrimary}
          fontFamily={THEME.fontFamily}
          fontSize={compact ? 20 : 22}
          fontWeight={800}
        >
          {lane.title}
        </text>

        {/* Steps & animated connectors */}
        {steps.map((st, idx) => {
          const sy = innerY + idx * (stepH + gap);
          const enter = spring({
            frame: Math.max(0, frame - (startFrame + laneIdx * 6 + idx * 4)),
            fps,
            config: {damping: 16, stiffness: 210},
            durationInFrames: 14,
          });
          const iconSize = compact ? 36 : 42;
          const cardX = x + pad;
          const cardW = w - pad * 2;
          const nextSy = sy + stepH + gap;
          const connX = cardX + 34;

          return (
            <g
              key={st.id}
              opacity={interpolate(enter, [0, 1], [0, 1])}
              transform={`translate(0, ${interpolate(enter, [0, 1], [8, 0])})`}
            >
              {/* Connector to next step */}
              {idx < steps.length - 1 ? (
                <g>
                  <line
                    x1={connX}
                    y1={sy + stepH}
                    x2={connX}
                    y2={nextSy}
                    stroke={pal.icon}
                    strokeWidth={2.5}
                    strokeDasharray={laneIdx === 0 ? '5 4' : undefined}
                    opacity={0.75}
                  />
                  {lit ? (
                    <>
                      <circle
                        cx={connX}
                        cy={sy + stepH + (nextSy - (sy + stepH)) * phase}
                        r={7}
                        fill={pal.glow}
                      />
                      <circle
                        cx={connX}
                        cy={sy + stepH + (nextSy - (sy + stepH)) * phase}
                        r={3.5}
                        fill="#FFFFFF"
                      />
                    </>
                  ) : null}
                </g>
              ) : null}

              <rect
                x={cardX}
                y={sy}
                width={cardW}
                height={stepH}
                rx={13}
                fill="rgba(12, 16, 26, 0.88)"
                stroke={pal.border}
                strokeWidth={1.5}
              />
              <rect
                x={cardX + 14}
                y={sy + (stepH - iconSize) / 2}
                width={iconSize}
                height={iconSize}
                rx={10}
                fill={pal.bg}
                stroke={pal.border}
                strokeWidth={1.2}
              />
              <foreignObject
                x={cardX + 14}
                y={sy + (stepH - iconSize) / 2}
                width={iconSize}
                height={iconSize}
              >
                <div
                  style={{
                    width: iconSize,
                    height: iconSize,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <DiagramIcon
                    kind={st.icon ?? 'check'}
                    size={compact ? 20 : 22}
                    color={pal.icon}
                  />
                </div>
              </foreignObject>
              <text
                x={cardX + 14 + iconSize + 14}
                y={st.sublabel ? sy + stepH / 2 - 4 : sy + stepH / 2 + 7}
                fill={THEME.textPrimary}
                fontFamily={THEME.fontFamily}
                fontSize={compact ? 19 : 21}
                fontWeight={800}
              >
                {st.label}
              </text>
              {st.sublabel ? (
                <text
                  x={cardX + 14 + iconSize + 14}
                  y={sy + stepH / 2 + 18}
                  fill={THEME.textSecondary}
                  fontFamily={THEME.fontFamily}
                  fontSize={compact ? 14 : 15}
                  fontWeight={600}
                >
                  {st.sublabel}
                </text>
              ) : null}
            </g>
          );
        })}
      </g>
    );
  };

  const gap = compact ? 18 : 28;
  const pad = 12;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: H,
        background: 'rgba(13, 16, 24, 0.88)',
        border: `1.5px solid ${THEME.border}`,
        borderRadius: 18,
        overflow: 'hidden',
      }}
    >
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        height="100%"
        style={{display: 'block'}}
      >
        <defs>
          <pattern id="split-grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path
              d="M 32 0 L 0 0 0 32"
              fill="none"
              stroke="rgba(148, 163, 184, 0.05)"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect x="0" y="0" width={W} height={H} fill="url(#split-grid)" />
        {compact ? (
          <>
            {renderLane(
              spec.before,
              pad,
              pad,
              W - pad * 2,
              Math.floor((H - pad * 2 - gap) / 2),
              beforeLit,
              slowPhase,
              'rose',
              0,
            )}
            {renderLane(
              spec.after,
              pad,
              pad + Math.floor((H - pad * 2 - gap) / 2) + gap,
              W - pad * 2,
              Math.floor((H - pad * 2 - gap) / 2),
              afterLit,
              fastPhase,
              'emerald',
              1,
            )}
          </>
        ) : (
          <>
            {renderLane(
              spec.before,
              pad,
              pad,
              Math.floor((W - pad * 2 - gap) / 2),
              H - pad * 2,
              beforeLit,
              slowPhase,
              'rose',
              0,
            )}
            {renderLane(
              spec.after,
              pad + Math.floor((W - pad * 2 - gap) / 2) + gap,
              pad,
              Math.floor((W - pad * 2 - gap) / 2),
              H - pad * 2,
              afterLit,
              fastPhase,
              'emerald',
              1,
            )}
          </>
        )}
      </svg>
    </div>
  );
};

/**
 * Animated SVG timeline frame-seek & deterministic capture diagram.
 * Visualizes: Source HTML/Code -> Playhead scrubbing f=0..N on a live stage -> Filmstrip capture -> MP4 output.
 */
export const AnimatedFrameSeekDiagram: React.FC<{
  spec: FrameSeekDiagramSpec;
  startFrame?: number;
  compact?: boolean;
}> = ({spec, startFrame = 4, compact = false}) => {
  const frame = useCurrentFrame();
  const W = compact ? 920 : 1680;
  const H = compact ? 740 : 488;
  const cycleFrames = 120;
  const localFrame = Math.max(0, frame - startFrame);
  const progress = (localFrame % cycleFrames) / cycleFrames;
  const fpsVal = spec.fps ?? 30;
  const simFrame = Math.floor(progress * 60);
  const simSec = (simFrame / fpsVal).toFixed(2);

  const stages = spec.stages ?? [
    {label: 'Title In', frameNum: 0, accent: '#38BDF8'},
    {label: 'GSAP Slide', frameNum: 20, accent: '#FBBF24'},
    {label: 'Chart Pop', frameNum: 40, accent: '#34D399'},
    {label: 'MP4 Ready', frameNum: 58, accent: '#A5B4FC'},
  ];

  const capturedCount = Math.min(6, Math.floor(progress * 6.5) + 1);
  const stagePulse = Math.sin(progress * Math.PI * 2);
  const orbX = interpolate(progress, [0, 1], [46, compact ? 310 : 390]);
  const bar1H = interpolate(progress, [0, 0.35, 1], [18, 86, 86], {extrapolateRight: 'clamp'});
  const bar2H = interpolate(progress, [0.15, 0.55, 1], [14, 112, 112], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const bar3H = interpolate(progress, [0.3, 0.75, 1], [14, 134, 134], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const pad = compact ? 18 : 22;
  const headerH = 44;

  // Panel geometry
  const srcX = pad;
  const srcY = headerH + 8;
  const srcW = compact ? W - pad * 2 : 450;
  const srcH = compact ? 168 : 300;

  const stageX = compact ? pad : srcX + srcW + 26;
  const stageY = compact ? srcY + srcH + 18 : headerH + 8;
  const stageW = compact ? W - pad * 2 : 660;
  const stageH = compact ? 236 : 300;

  const outX = compact ? pad : stageX + stageW + 26;
  const outY = compact ? stageY + stageH + 18 : headerH + 8;
  const outW = compact ? W - pad * 2 : W - outX - pad;
  const outH = compact ? 164 : 300;

  const tlX = pad;
  const tlY = compact ? outY + outH + 18 : srcY + srcH + 22;
  const tlW = W - pad * 2;
  const tlH = H - tlY - 14;

  const playheadX = tlX + 26 + (tlW - 52) * progress;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: H,
        background: 'rgba(13, 16, 24, 0.92)',
        border: `1.5px solid ${THEME.border}`,
        borderRadius: 18,
        overflow: 'hidden',
      }}
    >
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        height="100%"
        style={{display: 'block'}}
      >
        <defs>
          <pattern id="seek-grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path
              d="M 32 0 L 0 0 0 32"
              fill="none"
              stroke="rgba(148, 163, 184, 0.05)"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect x="0" y="0" width={W} height={H} fill="url(#seek-grid)" />

        {/* Header */}
        <text
          x={pad + 2}
          y={31}
          fill={THEME.emeraldText}
          fontFamily={THEME.monoFamily}
          fontSize={compact ? 17 : 18}
          fontWeight={800}
          letterSpacing="0.06em"
        >
          {spec.title ?? 'DETERMINISTIC FRAME SEEK & CAPTURE'}
        </text>
        <g transform={`translate(${W - pad}, 10)`}>
          <rect
            x={-260}
            y={0}
            width={260}
            height={28}
            rx={14}
            fill="rgba(56, 189, 248, 0.16)"
            stroke="rgba(56, 189, 248, 0.8)"
            strokeWidth={1.4}
          />
          <text
            x={-130}
            y={19}
            textAnchor="middle"
            fill="#BAE6FD"
            fontFamily={THEME.monoFamily}
            fontSize={14}
            fontWeight={800}
          >
            {`SEEK f=${String(simFrame).padStart(2, '0')} (${simSec}s @ ${fpsVal}fps)`}
          </text>
        </g>

        {/* Panel 1: Source HTML */}
        <g>
          <rect
            x={srcX}
            y={srcY}
            width={srcW}
            height={srcH}
            rx={14}
            fill="#101522"
            stroke="rgba(251, 191, 36, 0.55)"
            strokeWidth={1.8}
          />
          <rect
            x={srcX + 14}
            y={srcY + 12}
            width={175}
            height={24}
            rx={6}
            fill="rgba(245, 158, 11, 0.18)"
            stroke="rgba(251, 191, 36, 0.5)"
          />
          <text
            x={srcX + 24}
            y={srcY + 29}
            fill="#FDE68A"
            fontFamily={THEME.monoFamily}
            fontSize={13}
            fontWeight={800}
          >
            {spec.sourceBadge ?? 'index.html (ビルド不要)'}
          </text>
          {spec.sourceLines.slice(0, compact ? 4 : 7).map((ln, i) => (
            <text
              key={i}
              x={srcX + 18}
              y={srcY + 60 + i * (compact ? 24 : 30)}
              fill={i === 1 || i === 2 ? '#34D399' : '#CBD5E1'}
              fontFamily={THEME.monoFamily}
              fontSize={compact ? 14 : 15}
              fontWeight={600}
            >
              {ln}
            </text>
          ))}
        </g>

        {/* Panel 2: Headless Chrome Live Seek Stage */}
        <g>
          <rect
            x={stageX}
            y={stageY}
            width={stageW}
            height={stageH}
            rx={14}
            fill="#0E1422"
            stroke="rgba(56, 189, 248, 0.72)"
            strokeWidth={2}
          />
          <text
            x={stageX + 16}
            y={stageY + 28}
            fill="#38BDF8"
            fontFamily={THEME.monoFamily}
            fontSize={15}
            fontWeight={800}
          >
            {spec.engineLabel}
          </text>
          {spec.engineSublabel ? (
            <text
              x={stageX + stageW - 16}
              y={stageY + 28}
              textAnchor="end"
              fill={THEME.textSecondary}
              fontFamily={THEME.fontFamily}
              fontSize={13}
              fontWeight={600}
            >
              {spec.engineSublabel}
            </text>
          ) : null}

          {/* Inner browser viewport */}
          <rect
            x={stageX + 16}
            y={stageY + 42}
            width={stageW - 32}
            height={stageH - 58}
            rx={10}
            fill="#070B14"
            stroke="rgba(148, 163, 184, 0.25)"
          />

          {/* Live animated bars & traveling element synchronized to playhead */}
          <g transform={`translate(${stageX + 34}, ${stageY + 56})`}>
            <rect
              x={0}
              y={stageH - 96 - bar1H * (compact ? 0.75 : 1)}
              width={48}
              height={bar1H * (compact ? 0.75 : 1)}
              rx={6}
              fill="rgba(56, 189, 248, 0.85)"
            />
            <rect
              x={64}
              y={stageH - 96 - bar2H * (compact ? 0.75 : 1)}
              width={48}
              height={bar2H * (compact ? 0.75 : 1)}
              rx={6}
              fill="rgba(251, 191, 36, 0.88)"
            />
            <rect
              x={128}
              y={stageH - 96 - bar3H * (compact ? 0.75 : 1)}
              width={48}
              height={bar3H * (compact ? 0.75 : 1)}
              rx={6}
              fill="rgba(52, 211, 153, 0.9)"
            />

            {/* Animated kinetic card driven by seek time */}
            <g transform={`translate(${210 + orbX * 0.35}, ${22 + stagePulse * 8})`}>
              <rect
                x={0}
                y={0}
                width={compact ? 220 : 240}
                height={compact ? 74 : 92}
                rx={12}
                fill="rgba(99, 102, 241, 0.22)"
                stroke="#818CF8"
                strokeWidth={2}
              />
              <text
                x={16}
                y={30}
                fill="#E0E7FF"
                fontFamily={THEME.monoFamily}
                fontSize={14}
                fontWeight={800}
              >
                {`window.__seek(${simSec}s)`}
              </text>
              <text
                x={16}
                y={56}
                fill="#F8FAFC"
                fontFamily={THEME.fontFamily}
                fontSize={compact ? 15 : 17}
                fontWeight={800}
              >
                GSAP / CSS / Canvas 同期
              </text>
            </g>
          </g>
        </g>

        {/* Panel 3: Filmstrip Capture -> FFmpeg MP4 */}
        <g>
          <rect
            x={outX}
            y={outY}
            width={outW}
            height={outH}
            rx={14}
            fill="#101723"
            stroke="rgba(52, 211, 153, 0.72)"
            strokeWidth={2}
          />
          <text
            x={outX + 16}
            y={outY + 28}
            fill="#34D399"
            fontFamily={THEME.monoFamily}
            fontSize={15}
            fontWeight={800}
          >
            {spec.outputLabel}
          </text>
          {spec.outputSublabel ? (
            <text
              x={outX + 16}
              y={outY + 50}
              fill={THEME.textSecondary}
              fontFamily={THEME.fontFamily}
              fontSize={13.5}
              fontWeight={600}
            >
              {spec.outputSublabel}
            </text>
          ) : null}

          {/* Captured frame filmstrip */}
          {Array.from({length: 6}).map((_, idx) => {
            const captured = idx < capturedCount;
            const cols = compact ? 6 : 2;
            const col = idx % cols;
            const row = Math.floor(idx / cols);
            const fw = compact ? Math.floor((outW - 32 - 5 * 10) / 6) : Math.floor((outW - 44) / 2);
            const fh = compact ? 64 : 62;
            const fx = outX + 16 + col * (fw + (compact ? 10 : 12));
            const fy = outY + (compact ? 68 : 70) + row * (fh + 12);
            return (
              <g key={idx} opacity={captured ? 1 : 0.24}>
                <rect
                  x={fx}
                  y={fy}
                  width={fw}
                  height={fh}
                  rx={8}
                  fill={captured ? 'rgba(52, 211, 153, 0.16)' : '#0B101A'}
                  stroke={captured ? '#34D399' : THEME.border}
                  strokeWidth={captured ? 1.8 : 1}
                />
                <text
                  x={fx + fw / 2}
                  y={fy + fh / 2 + 5}
                  textAnchor="middle"
                  fill={captured ? '#A7F3D0' : THEME.textSecondary}
                  fontFamily={THEME.monoFamily}
                  fontSize={13}
                  fontWeight={800}
                >
                  {`frame_${String(idx * 10).padStart(2, '0')}`}
                </text>
              </g>
            );
          })}
        </g>

        {/* Bottom Timeline Scrubber */}
        <g>
          <rect
            x={tlX}
            y={tlY}
            width={tlW}
            height={tlH}
            rx={12}
            fill="#0B0F19"
            stroke={THEME.border}
            strokeWidth={1.3}
          />
          <line
            x1={tlX + 26}
            y1={tlY + tlH * 0.56}
            x2={tlX + tlW - 26}
            y2={tlY + tlH * 0.56}
            stroke="rgba(148, 163, 184, 0.35)"
            strokeWidth={4}
            strokeLinecap="round"
          />
          <line
            x1={tlX + 26}
            y1={tlY + tlH * 0.56}
            x2={playheadX}
            y2={tlY + tlH * 0.56}
            stroke="#34D399"
            strokeWidth={5}
            strokeLinecap="round"
          />
          {stages.map((st, idx) => {
            const frac = idx / Math.max(1, stages.length - 1);
            const sx = tlX + 26 + (tlW - 52) * frac;
            const reached = progress >= frac - 0.02;
            return (
              <g key={st.label}>
                <circle
                  cx={sx}
                  cy={tlY + tlH * 0.56}
                  r={6}
                  fill={reached ? (st.accent ?? '#34D399') : '#1E293B'}
                  stroke="#0F172A"
                  strokeWidth={2}
                />
                <text
                  x={sx}
                  y={tlY + 26}
                  textAnchor={idx === 0 ? 'start' : idx === stages.length - 1 ? 'end' : 'middle'}
                  fill={reached ? '#F8FAFC' : THEME.textSecondary}
                  fontFamily={THEME.monoFamily}
                  fontSize={13}
                  fontWeight={700}
                >
                  {`${st.label} (f=${st.frameNum})`}
                </text>
              </g>
            );
          })}
          {/* Playhead handle */}
          <line
            x1={playheadX}
            y1={tlY + 12}
            x2={playheadX}
            y2={tlY + tlH - 10}
            stroke="#FBBF24"
            strokeWidth={3}
          />
          <circle cx={playheadX} cy={tlY + tlH * 0.56} r={9} fill="#FBBF24" />
          <circle cx={playheadX} cy={tlY + tlH * 0.56} r={4} fill="#FFFFFF" />
        </g>
      </svg>
    </div>
  );
};

/**
 * Live PR Diff Scan + Token Consumption Race diagram.
 * Sweeps a laser scan beam across Git diff lines, pops up pinpoint inline review
 * comments when hitting marked issue lines, and races baseline vs. tool token bars.
 */
export const AnimatedDiffReview: React.FC<{
  spec: DiffReviewSpec;
  startFrame?: number;
  compact?: boolean;
}> = ({spec, startFrame = 0, compact = false}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const local = Math.max(0, frame - startFrame);

  const raceProgress = interpolate(local, [8, 65], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const baselinePct = Math.round(raceProgress * 100);
  const toolPct = Math.max(
    4,
    Math.round(raceProgress * Math.min(1, Math.max(0.08, spec.tokenRace.toolRatio)) * 100),
  );

  const lines = spec.lines.slice(0, compact ? 7 : 9);
  const scanProgress = interpolate(local, [12, 90], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const scanLineIdx = scanProgress * Math.max(1, lines.length - 1);

  const issueEntries = lines.map((l, idx) => ({line: l, idx})).filter((x) => Boolean(x.line.issue));

  return (
    <div
      style={{
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: compact ? 14 : 18,
        fontFamily: THEME.fontFamily,
      }}
    >
      {/* Top Strip: Token Consumption & Signal Race */}
      <div
        style={{
          background: 'rgba(13, 22, 28, 0.94)',
          border: '1.5px solid rgba(16, 185, 129, 0.42)',
          borderRadius: compact ? 16 : 18,
          padding: compact ? '14px 18px' : '16px 24px',
          display: 'grid',
          gridTemplateColumns: compact ? '1fr' : '1fr 1fr',
          gap: compact ? 12 : 24,
        }}
      >
        {/* Baseline (Generic AI) */}
        <div style={{display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0}}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              gap: 8,
            }}
          >
            <span style={{fontSize: compact ? 17 : 20, fontWeight: 800, color: THEME.roseText}}>
              {spec.tokenRace.baselineLabel}
            </span>
            <span
              style={{
                fontFamily: THEME.monoFamily,
                fontSize: compact ? 18 : 22,
                fontWeight: 900,
                color: THEME.rose,
              }}
            >
              {spec.tokenRace.baselineValue}
            </span>
          </div>
          <div
            style={{
              height: compact ? 12 : 16,
              borderRadius: 999,
              background: 'rgba(251, 113, 133, 0.14)',
              overflow: 'hidden',
              border: '1px solid rgba(251, 113, 133, 0.3)',
            }}
          >
            <div
              style={{
                width: `${baselinePct}%`,
                height: '100%',
                borderRadius: 999,
                background: 'linear-gradient(90deg, #F43F5E 0%, #FB7185 100%)',
              }}
            />
          </div>
          <div style={{fontSize: compact ? 14 : 16, color: THEME.textSecondary, fontWeight: 600}}>
            {spec.tokenRace.baselineSub}
          </div>
        </div>

        {/* Target Tool (Open Code Review) */}
        <div style={{display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0}}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              gap: 8,
            }}
          >
            <span style={{fontSize: compact ? 17 : 20, fontWeight: 800, color: '#6EE7B7'}}>
              {spec.tokenRace.toolLabel}
            </span>
            <span
              style={{
                fontFamily: THEME.monoFamily,
                fontSize: compact ? 18 : 22,
                fontWeight: 900,
                color: '#34D399',
              }}
            >
              {spec.tokenRace.toolValue}
            </span>
          </div>
          <div
            style={{
              height: compact ? 12 : 16,
              borderRadius: 999,
              background: 'rgba(16, 185, 129, 0.14)',
              overflow: 'hidden',
              border: '1px solid rgba(16, 185, 129, 0.35)',
            }}
          >
            <div
              style={{
                width: `${toolPct}%`,
                height: '100%',
                borderRadius: 999,
                background: 'linear-gradient(90deg, #10B981 0%, #22D3EE 100%)',
                boxShadow: '0 0 14px rgba(16, 185, 129, 0.6)',
              }}
            />
          </div>
          <div style={{fontSize: compact ? 14 : 16, color: '#A7F3D0', fontWeight: 700}}>
            {spec.tokenRace.toolSub}
          </div>
        </div>
      </div>

      {/* Main Pane: Live Git Diff + Inline Pinpoint Review Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: compact ? '1fr' : '1.22fr 0.78fr',
          gap: compact ? 14 : 20,
          alignItems: 'stretch',
        }}
      >
        {/* Left: Git Diff Window with Cyan Laser Scan Beam */}
        <div
          style={{
            position: 'relative',
            overflow: 'hidden',
            background: '#0B1217',
            border: '1.5px solid rgba(34, 211, 238, 0.35)',
            borderRadius: compact ? 16 : 18,
            display: 'flex',
            flexDirection: 'column',
            minWidth: 0,
          }}
        >
          {/* Window Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: compact ? '10px 16px' : '12px 20px',
              background: 'rgba(15, 25, 32, 0.96)',
              borderBottom: '1px solid rgba(46, 58, 70, 0.85)',
              fontFamily: THEME.monoFamily,
            }}
          >
            <div style={{display: 'flex', alignItems: 'center', gap: 10, minWidth: 0}}>
              <span style={{width: 10, height: 10, borderRadius: 99, background: '#10B981'}} />
              <span
                style={{
                  fontSize: compact ? 16 : 19,
                  fontWeight: 700,
                  color: THEME.textPrimary,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {spec.filename}
              </span>
            </div>
            {spec.branchBadge ? (
              <span
                style={{
                  fontSize: compact ? 13 : 15,
                  fontWeight: 700,
                  color: '#67E8F9',
                  background: 'rgba(6, 182, 212, 0.14)',
                  border: '1px solid rgba(6, 182, 212, 0.45)',
                  padding: '3px 10px',
                  borderRadius: 999,
                  whiteSpace: 'nowrap',
                }}
              >
                {spec.branchBadge}
              </span>
            ) : null}
          </div>

          {/* Diff Lines */}
          <div style={{position: 'relative', padding: compact ? '10px 0' : '12px 0'}}>
            {/* Animated cyan scan beam */}
            {scanProgress > 0 && scanProgress < 0.99 ? (
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: `${Math.round(scanProgress * 92) + 4}%`,
                  height: 3,
                  background:
                    'linear-gradient(90deg, transparent, #22D3EE 25%, #6EE7B7 50%, #22D3EE 75%, transparent)',
                  boxShadow: '0 0 18px 4px rgba(34, 211, 238, 0.55)',
                  pointerEvents: 'none',
                  zIndex: 5,
                }}
              />
            ) : null}

            {lines.map((line, idx) => {
              const isScanned = scanLineIdx >= idx;
              const isIssueHit = Boolean(line.issue) && isScanned;
              const rowBg = isIssueHit
                ? 'rgba(244, 63, 94, 0.22)'
                : line.kind === 'add'
                  ? 'rgba(16, 185, 129, 0.12)'
                  : line.kind === 'del'
                    ? 'rgba(244, 63, 94, 0.10)'
                    : 'transparent';
              const prefix = line.kind === 'add' ? '+' : line.kind === 'del' ? '-' : ' ';
              const prefixColor =
                line.kind === 'add' ? '#34D399' : line.kind === 'del' ? '#FB7185' : THEME.textMuted;

              return (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: compact ? '5px 14px' : '6px 18px',
                    background: rowBg,
                    borderLeft: isIssueHit ? '4px solid #FB7185' : '4px solid transparent',
                    fontFamily: THEME.monoFamily,
                    fontSize: compact ? 15 : 18,
                    lineHeight: 1.38,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                  }}
                >
                  <span
                    style={{color: THEME.textMuted, width: 32, textAlign: 'right', flexShrink: 0}}
                  >
                    {line.lineNo}
                  </span>
                  <span style={{color: prefixColor, fontWeight: 800, width: 14, flexShrink: 0}}>
                    {prefix}
                  </span>
                  <span
                    style={{
                      color: isIssueHit ? '#FFE4E6' : THEME.textPrimary,
                      fontWeight: isIssueHit ? 700 : 500,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {line.code}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Pinpoint Inline Review Findings */}
        <div
          style={{display: 'flex', flexDirection: 'column', gap: compact ? 10 : 14, minWidth: 0}}
        >
          <div
            style={{
              fontFamily: THEME.monoFamily,
              fontSize: compact ? 15 : 17,
              fontWeight: 800,
              color: '#6EE7B7',
              letterSpacing: '0.06em',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <span style={{width: 8, height: 8, borderRadius: 99, background: '#10B981'}} />
            PINPOINT REVIEW FINDINGS
          </div>

          {issueEntries.map(({line, idx}, i) => {
            const triggerFrame = 12 + Math.round((idx / Math.max(1, lines.length - 1)) * 78);
            const pop = spring({
              frame: Math.max(0, local - triggerFrame),
              fps,
              config: {damping: 14, stiffness: 220},
              durationInFrames: 16,
            });
            const visible = local >= triggerFrame;
            const sevColor =
              line.issue?.severity === 'HIGH'
                ? '#FB7185'
                : line.issue?.severity === 'MEDIUM'
                  ? '#F59E0B'
                  : '#38BDF8';

            return (
              <div
                key={i}
                style={{
                  opacity: visible ? pop : 0.16,
                  transform: visible
                    ? `translateY(${interpolate(pop, [0, 1], [14, 0])}px)`
                    : 'none',
                  background: 'rgba(17, 25, 32, 0.95)',
                  border: `1.5px solid ${visible ? sevColor : 'rgba(63, 68, 84, 0.6)'}`,
                  borderRadius: 14,
                  padding: compact ? '12px 14px' : '14px 18px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <span
                    style={{
                      fontFamily: THEME.monoFamily,
                      fontSize: compact ? 13 : 15,
                      fontWeight: 900,
                      color: '#0B1217',
                      background: sevColor,
                      padding: '2px 10px',
                      borderRadius: 6,
                    }}
                  >
                    {line.issue?.severity} · L{line.lineNo}
                  </span>
                  <span
                    style={{
                      fontFamily: THEME.monoFamily,
                      fontSize: compact ? 12 : 14,
                      color: '#6EE7B7',
                      fontWeight: 700,
                    }}
                  >
                    行ズレなし ✓
                  </span>
                </div>
                <div
                  style={{
                    fontSize: compact ? 17 : 20,
                    fontWeight: 800,
                    color: THEME.textPrimary,
                    lineHeight: 1.28,
                  }}
                >
                  {line.issue?.title}
                </div>
                <div
                  style={{
                    fontSize: compact ? 14 : 16,
                    color: THEME.textSecondary,
                    lineHeight: 1.38,
                  }}
                >
                  {line.issue?.detail}
                </div>
                {line.issue?.fix ? (
                  <div
                    style={{
                      marginTop: 2,
                      fontFamily: THEME.monoFamily,
                      fontSize: compact ? 13 : 15,
                      color: '#A7F3D0',
                      background: 'rgba(16, 185, 129, 0.12)',
                      border: '1px solid rgba(16, 185, 129, 0.35)',
                      padding: '5px 10px',
                      borderRadius: 8,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {line.issue.fix}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
