import type React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {resolveThemeAccent, THEME, type ThemePreset} from '../theme';
import type {ChapterTiming} from '../types';

export const SlideChrome: React.FC<{
  toolName: string;
  category: string;
  badgeText: string;
  chapters: ChapterTiming[];
  activeIndex: number;
  themePreset?: ThemePreset;
}> = ({toolName, badgeText, chapters, activeIndex, themePreset}) => {
  const palette = resolveThemeAccent(themePreset);
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const current = chapters[activeIndex];
  const progressPct =
    durationInFrames > 1 ? Math.min(100, Math.max(0, (frame / (durationInFrames - 1)) * 100)) : 0;
  const chapterCode = String(activeIndex + 1).padStart(2, '0');
  const chapterTitle = current?.label || '解説';

  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: 92,
        padding: '18px 44px 0',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        pointerEvents: 'none',
      }}
    >
      {/* Top 4px subtle golden progress bar */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 4,
          background: 'rgba(255, 255, 255, 0.08)',
        }}
      >
        <div
          style={{
            width: `${progressPct.toFixed(3)}%`,
            height: '100%',
            background: '#FFD60A',
          }}
        />
      </div>

      {/* Left: Japanese TV / YouTube Broadcast Corner Zabuton (No English Monospace Web Pill) */}
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'stretch',
          borderRadius: 12,
          overflow: 'hidden',
          border: '2.5px solid #FFD60A',
          boxShadow: '0 6px 20px rgba(0, 0, 0, 0.55)',
          background: '#0B111E',
        }}
      >
        <div
          style={{
            background: '#FFD60A',
            color: '#0B111E',
            fontFamily: THEME.fontFamily,
            fontWeight: 900,
            fontSize: 25,
            padding: '7px 16px',
            display: 'flex',
            alignItems: 'center',
            letterSpacing: '0.02em',
          }}
        >
          {chapterCode}
        </div>
        <div
          style={{
            background: 'linear-gradient(180deg, #162238 0%, #0D1526 100%)',
            color: '#FFFFFF',
            fontFamily: THEME.fontFamily,
            fontWeight: 900,
            fontSize: 25,
            padding: '7px 24px',
            display: 'flex',
            alignItems: 'center',
            letterSpacing: '0.04em',
            whiteSpace: 'nowrap',
            textShadow: '0 2px 4px rgba(0,0,0,0.5)',
          }}
        >
          {chapterTitle}
        </div>
      </div>

      {/* Right: Clean Broadcast Program Bug (replaces SaaS navbar badge) */}
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 10,
          background: 'rgba(11, 17, 30, 0.84)',
          border: '2px solid rgba(255, 255, 255, 0.22)',
          boxShadow: '0 6px 18px rgba(0, 0, 0, 0.45)',
          padding: '7px 18px',
          borderRadius: 12,
        }}
      >
        <span
          style={{
            width: 10,
            height: 10,
            borderRadius: 999,
            background: palette.accent,
            boxShadow: `0 0 8px ${palette.accent}`,
            flexShrink: 0,
          }}
        />
        <span
          style={{
            color: '#F8FAFC',
            fontSize: 22,
            fontWeight: 900,
            whiteSpace: 'nowrap',
            letterSpacing: '0.02em',
          }}
        >
          {toolName}
        </span>
        {badgeText ? (
          <span
            style={{
              background: 'rgba(255, 214, 10, 0.16)',
              color: '#FDE047',
              border: '1px solid rgba(255, 214, 10, 0.5)',
              borderRadius: 6,
              padding: '2px 10px',
              fontSize: 16,
              fontWeight: 800,
              whiteSpace: 'nowrap',
            }}
          >
            {badgeText}
          </span>
        ) : null}
      </div>
    </div>
  );
};
