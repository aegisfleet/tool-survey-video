import React from 'react';
import {THEME} from '../theme';
import {ChapterTiming} from '../types';

export const SlideChrome: React.FC<{
  toolName: string;
  category: string;
  score: number;
  chapters: ChapterTiming[];
  activeIndex: number;
}> = ({toolName, category, score, chapters, activeIndex}) => {
  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: 82,
        padding: '0 44px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: 'rgba(9, 13, 28, 0.82)',
        borderBottom: `1px solid ${THEME.border}`,
      }}
    >
      <div style={{display: 'flex', alignItems: 'center', gap: 16}}>
        <div
          style={{
            background: `linear-gradient(135deg, ${THEME.indigo}, ${THEME.cyan})`,
            color: '#fff',
            fontWeight: 800,
            fontSize: 22,
            padding: '6px 18px',
            borderRadius: 10,
          }}
        >
          {toolName}
        </div>
        <span style={{color: THEME.textSecondary, fontSize: 20, fontWeight: 700}}>
          {category}
        </span>
      </div>

      <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
        {chapters.map((ch, idx) => {
          const active = idx === activeIndex;
          const done = idx < activeIndex;
          return (
            <div
              key={ch.id}
              style={{
                padding: '6px 14px',
                borderRadius: 999,
                fontSize: 16,
                fontWeight: 700,
                background: active
                  ? THEME.indigo
                  : done
                    ? 'rgba(99, 102, 241, 0.25)'
                    : 'rgba(148, 163, 184, 0.12)',
                color: active ? '#fff' : done ? THEME.textPrimary : THEME.textMuted,
                border: active ? `1px solid ${THEME.cyan}` : '1px solid transparent',
              }}
            >
              {idx + 1}. {ch.label}
            </div>
          );
        })}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          gap: 6,
          background: 'rgba(16, 185, 129, 0.16)',
          border: `1.5px solid ${THEME.emerald}`,
          padding: '5px 16px',
          borderRadius: 12,
        }}
      >
        <span style={{color: THEME.emerald, fontSize: 16, fontWeight: 700}}>SCORE</span>
        <span style={{color: '#fff', fontSize: 26, fontWeight: 800}}>{score}</span>
        <span style={{color: THEME.textMuted, fontSize: 16, fontWeight: 700}}>/100</span>
      </div>
    </div>
  );
};
