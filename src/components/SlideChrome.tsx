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
        height: 98,
        padding: '16px 46px 0',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        pointerEvents: 'none',
        fontFeatureSettings: '"palt" 1',
        zIndex: 100,
      }}
    >
      {/* Top 4px metallic broadcast progress bar */}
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
            background: `linear-gradient(90deg, ${palette.accent}, ${palette.accentText}, #FFFFFF)`,
          }}
        />
      </div>

      {/* Left: Skewed TV Broadcast Corner Zabuton + 7-Segment Chapter Mini-Stepper */}
      <div style={{display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6}}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'stretch',
            transform: 'skewX(-12deg)',
            border: `2px solid ${palette.accent}`,
            boxShadow: '6px 6px 0 rgba(0, 0, 0, 0.65), 0 10px 26px rgba(0, 0, 0, 0.55)',
            background: '#0A101E',
          }}
        >
          <div
            style={{
              background: palette.accentGradient,
              color: palette.accentOnSolid,
              textShadow:
                palette.accentOnSolid === '#FFFFFF' ? '0 1px 4px rgba(0, 0, 0, 0.48)' : 'none',
              fontFamily: THEME.fontFamily,
              fontWeight: 900,
              fontSize: 27,
              padding: '6px 18px',
              display: 'flex',
              alignItems: 'center',
              letterSpacing: '0.02em',
            }}
          >
            <span style={{transform: 'skewX(12deg)', display: 'inline-block'}}>{chapterCode}</span>
          </div>
          <div
            style={{
              background: 'linear-gradient(180deg, #1A2A48 0%, #0D1628 100%)',
              color: '#FFFFFF',
              fontFamily: THEME.fontFamily,
              fontWeight: 900,
              fontSize: 25,
              padding: '6px 26px',
              display: 'flex',
              alignItems: 'center',
              letterSpacing: '0.05em',
              whiteSpace: 'nowrap',
              textShadow: '2px 2px 0 rgba(0, 0, 0, 0.85)',
            }}
          >
            <span style={{transform: 'skewX(12deg)', display: 'inline-block'}}>{chapterTitle}</span>
          </div>
        </div>

        {/* Compact TV Chapter Progress Stepper */}
        {chapters.length > 1 ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              marginLeft: 4,
              transform: 'skewX(-12deg)',
            }}
          >
            {chapters.map((ch, idx) => {
              const isCurrent = idx === activeIndex;
              const isDone = idx < activeIndex;
              return (
                <div
                  key={ch.id}
                  style={{
                    width: isCurrent ? 34 : 18,
                    height: 5,
                    background: isCurrent
                      ? palette.accent
                      : isDone
                        ? palette.accentBorder
                        : 'rgba(255, 255, 255, 0.16)',
                    boxShadow: isCurrent ? `0 0 10px ${palette.accent}` : 'none',
                  }}
                />
              );
            })}
          </div>
        ) : null}
      </div>

      {/* Right: TV Station Program Watermark (NO rounded SaaS status pill or dot) */}
      <div
        style={{
          textAlign: 'right',
          opacity: 0.9,
        }}
      >
        <div
          style={{
            color: '#F8FAFC',
            fontSize: 25,
            fontWeight: 900,
            whiteSpace: 'nowrap',
            letterSpacing: '0.05em',
            textShadow: '0 2px 10px rgba(0, 0, 0, 0.8)',
            borderBottom: `3px solid ${palette.accent}`,
            paddingBottom: 2,
            display: 'inline-block',
          }}
        >
          {toolName}
        </div>
        {badgeText ? (
          <div
            style={{
              color: '#CBD5E1',
              fontSize: 13,
              fontWeight: 800,
              letterSpacing: '0.14em',
              marginTop: 3,
              whiteSpace: 'nowrap',
            }}
          >
            {badgeText}
          </div>
        ) : null}
      </div>
    </div>
  );
};
