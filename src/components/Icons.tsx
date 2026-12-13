import type React from 'react';

type IconProps = {
  size?: number;
  color?: string;
  strokeWidth?: number;
  style?: React.CSSProperties;
};

/**
 * Crisp inline SVG cross ("✕") icon — font-independent so it never renders
 * as a missing-glyph tofu box on Linux/Colab environments.
 */
export const CrossIcon: React.FC<IconProps> = ({
  size = 18,
  color = 'currentColor',
  strokeWidth = 3,
  style,
}) => (
  <svg
    aria-hidden="true"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    style={{display: 'block', flexShrink: 0, ...style}}
  >
    <path
      d="M6 6L18 18M18 6L6 18"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * Crisp inline SVG checkmark ("✓") icon — font-independent.
 */
export const CheckIcon: React.FC<IconProps> = ({
  size = 18,
  color = 'currentColor',
  strokeWidth = 3,
  style,
}) => (
  <svg
    aria-hidden="true"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    style={{display: 'block', flexShrink: 0, ...style}}
  >
    <path
      d="M4.5 12.5L9.5 17.5L19.5 6.5"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * Crisp inline SVG play triangle ("▶") icon — font-independent.
 */
export const PlayIcon: React.FC<IconProps> = ({size = 18, color = 'currentColor', style}) => (
  <svg
    aria-hidden="true"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={color}
    style={{display: 'block', flexShrink: 0, ...style}}
  >
    <path d="M7 4.5L19.5 12L7 19.5V4.5Z" />
  </svg>
);
