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
        height: 92,
        padding: '0 40px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: 'rgba(9, 13, 28, 0.86)',
        borderBottom: `1.5px solid ${THEME.border}`,
      }}
    >
      <div style={{display: 'flex', alignItems: 'center', gap: 16}}>
        <div
          style={{
            background: `linear-gradient(135deg, ${THEME.indigo}, ${THEME.cyan})`,
            color: '#fff',
            fontWeight: 800,
            fontSize: 28,
            padding: '7px 20px',
            borderRadius: 12,
          }}
        >
          {toolName}
        </div>
        <span style={{color: THEME.textSecondary, fontSize: 24, fontWeight: 700}}>
          {category}
        </span>
      </div>

      {/* Mobile-readable chapter indicator: active chapter expands with large label, others stay compact numbered pills */}
      <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
        {chapters.map((ch, idx) => {
          const active = idx === activeIndex;
          const done = idx < activeIndex;
          return (
            <div
              key={ch.id}
              style={{
                padding: active ? '8px 22px' : '8px 16px',
                borderRadius: 999,
                fontSize: active ? 24 : 22,
                fontWeight: 800,
                background: active
                  ? THEME.indigo
                  : done
                    ? 'rgba(99, 102, 241, 0.28)'
                    : 'rgba(148, 163, 184, 0.14)',
                color: active ? '#fff' : done ? THEME.textPrimary : THEME.textMuted,
                border: active ? `2px solid ${THEME.cyan}` : '1.5px solid transparent',
                whiteSpace: 'nowrap',
              }}
            >
              {active ? `${idx + 1}. ${ch.label}` : `${idx + 1}`}
            </div>
          );
        })}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          gap: 8,
          background: 'rgba(16, 185, 129, 0.18)',
          border: `2px solid ${THEME.emerald}`,
          padding: '6px 20px',
          borderRadius: 14,
        }}
      >
        <span style={{color: THEME.emerald, fontSize: 20, fontWeight: 800}}>SCORE</span>
        <span style={{color: '#fff', fontSize: 34, fontWeight: 800}}>{score}</span>
        <span style={{color: THEME.textMuted, fontSize: 20, fontWeight: 700}}>/100</span>
      </div>
    </div>
  );
};
