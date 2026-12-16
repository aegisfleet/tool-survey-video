import type React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {resolveThemeAccent, THEME, type ThemePreset} from '../theme';
import type {ChapterTiming} from '../types';

const CHAPTER_EN: Record<string, string> = {
  intro: 'CAST',
  hook: 'OVERVIEW',
  problem: 'PROBLEM → SOLUTION',
  features: 'CORE FEATURES',
  quickstart: 'QUICKSTART',
  evaluation: 'PROS & CAVEATS',
  closing: 'SUMMARY',
};

export const SlideChrome: React.FC<{
  toolName: string;
  category: string;
  badgeText: string;
  chapters: ChapterTiming[];
  activeIndex: number;
  themePreset?: ThemePreset;
}> = ({toolName, category, badgeText, chapters, activeIndex, themePreset}) => {
  const palette = resolveThemeAccent(themePreset);
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const current = chapters[activeIndex];
  // Smooth continuous frame-by-frame playback progress across the full video
  const progressPct =
    durationInFrames > 1 ? Math.min(100, Math.max(0, (frame / (durationInFrames - 1)) * 100)) : 0;
  const chapterCode = String(activeIndex + 1).padStart(2, '0');
  const chapterTag = (current && CHAPTER_EN[current.id]) || current?.label || 'SLIDE';

  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: 88,
        padding: '0 48px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: palette.chromeBg,
        borderBottom: `1px solid ${THEME.border}`,
      }}
    >
      {/* Top 3px Amber Gold continuous progress hairline */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 3,
          background: THEME.border,
        }}
      >
        <div
          style={{
            width: `${progressPct.toFixed(3)}%`,
            height: '100%',
            background: palette.accent,
          }}
        />
      </div>

      {/* Left: Monospace Chapter Pill + Category */}
      <div style={{display: 'flex', alignItems: 'center', gap: 16}}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            background: palette.accentSoft,
            border: `1.5px solid ${palette.accentBorder}`,
            color: palette.accentText,
            fontFamily: THEME.monoFamily,
            fontWeight: 700,
            fontSize: 22,
            padding: '7px 18px',
            borderRadius: 999,
            letterSpacing: '0.06em',
            whiteSpace: 'nowrap',
          }}
        >
          <span
            style={{
              width: 9,
              height: 9,
              borderRadius: 999,
              background: palette.accent,
              flexShrink: 0,
            }}
          />
          {chapterCode} / {chapterTag}
        </div>
        <span
          style={{
            color: THEME.textSecondary,
            fontSize: 22,
            fontWeight: 600,
            whiteSpace: 'nowrap',
          }}
        >
          {category}
        </span>
      </div>

      {/* Center: Compact Minimal Chapter Stepper */}
      <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
        {chapters.map((ch, idx) => {
          const active = idx === activeIndex;
          const done = idx < activeIndex;
          return (
            <div
              key={ch.id}
              style={{
                padding: active ? '6px 18px' : '6px 13px',
                borderRadius: 999,
                fontSize: active ? 21 : 19,
                fontFamily: active ? THEME.fontFamily : THEME.monoFamily,
                fontWeight: 700,
                background: active
                  ? THEME.bgCardElevated
                  : done
                    ? palette.accentSoft
                    : 'transparent',
                color: active ? THEME.textPrimary : done ? palette.accentText : THEME.textMuted,
                border: active
                  ? `1.5px solid ${palette.accent}`
                  : `1px solid ${done ? palette.accentBorder : THEME.border}`,
                whiteSpace: 'nowrap',
              }}
            >
              {active ? `${idx + 1}. ${ch.label}` : `${idx + 1}`}
            </div>
          );
        })}
      </div>

      {/* Right: Monospace Tool & License Pill */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          background: THEME.bgPanel,
          border: `1px solid ${THEME.border}`,
          padding: '7px 20px',
          borderRadius: 10,
          fontFamily: THEME.monoFamily,
        }}
      >
        <span
          style={{color: THEME.textPrimary, fontSize: 22, fontWeight: 700, whiteSpace: 'nowrap'}}
        >
          {toolName}
        </span>
        <span style={{color: THEME.textMuted, fontSize: 20}}>·</span>
        <span
          style={{color: THEME.emeraldText, fontSize: 21, fontWeight: 700, whiteSpace: 'nowrap'}}
        >
          {badgeText}
        </span>
      </div>
    </div>
  );
};
