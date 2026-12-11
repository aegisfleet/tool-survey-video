import React from 'react';
import {Img, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {THEME} from '../theme';
import {CharacterProfile, DialogueLine} from '../types';

export const CharacterStage: React.FC<{
  lead: CharacterProfile;
  junior: CharacterProfile;
  dialogue?: DialogueLine[];
  narrationOffset: number;
  narrationFrames: number;
}> = ({lead, junior, dialogue = [], narrationOffset, narrationFrames}) => {
  const frame = useCurrentFrame();

  // Distribute dialogue lines proportionally by character count across narrationFrames
  let activeLine: DialogueLine | null = null;
  if (dialogue.length > 0) {
    const totalChars = dialogue.reduce((s, l) => s + Math.max(1, l.text.length), 0);
    const localFrame = Math.max(0, frame - narrationOffset);
    let acc = 0;
    activeLine = dialogue[dialogue.length - 1];
    for (const line of dialogue) {
      const span = (Math.max(1, line.text.length) / totalChars) * narrationFrames;
      if (localFrame < acc + span) {
        activeLine = line;
        break;
      }
      acc += span;
    }
  }

  const speaking = activeLine?.speaker ?? 'lead';
  const activeProfile = speaking === 'lead' ? lead : junior;
  const bobLead = speaking === 'lead' ? Math.sin(frame * 0.25) * 4 : 0;
  const bobJunior = speaking === 'junior' ? Math.sin(frame * 0.25) * 4 : 0;
  const barOpacity = interpolate(frame, [0, 12], [0, 1], {extrapolateRight: 'clamp'});

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: 290,
        pointerEvents: 'none',
        opacity: barOpacity,
      }}
    >
      {/* Left Character: Female Tech Lead */}
      <div
        style={{
          position: 'absolute',
          left: 28,
          bottom: -14,
          width: 248,
          height: 315,
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'center',
          transform: `translateY(${bobLead}px) scale(${speaking === 'lead' ? 1.03 : 0.96})`,
          opacity: speaking === 'lead' ? 1 : 0.68,
          filter:
            speaking === 'lead'
              ? `drop-shadow(0 0 18px ${lead.accentColor}88)`
              : 'brightness(0.82)',
        }}
      >
        <Img
          src={staticFile(lead.avatar)}
          style={{width: '100%', height: '100%', objectFit: 'contain'}}
        />
      </div>

      {/* Right Character: Junior Engineer */}
      <div
        style={{
          position: 'absolute',
          right: 28,
          bottom: -14,
          width: 248,
          height: 315,
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'center',
          transform: `translateY(${bobJunior}px) scale(${speaking === 'junior' ? 1.03 : 0.96})`,
          opacity: speaking === 'junior' ? 1 : 0.68,
          filter:
            speaking === 'junior'
              ? `drop-shadow(0 0 18px ${junior.accentColor}88)`
              : 'brightness(0.82)',
        }}
      >
        <Img
          src={staticFile(junior.avatar)}
          style={{width: '100%', height: '100%', objectFit: 'contain'}}
        />
      </div>

      {/* Center Subtitle Dialogue Box */}
      {activeLine ? (
        <div
          style={{
            position: 'absolute',
            left: 294,
            right: 294,
            bottom: 26,
            minHeight: 146,
            borderRadius: 22,
            background: 'rgba(10, 15, 30, 0.92)',
            border: `2.5px solid ${activeProfile.accentColor}`,
            boxShadow: `0 12px 32px rgba(0,0,0,0.45), 0 0 24px ${activeProfile.accentColor}33`,
            padding: '18px 30px 20px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
            <span
              style={{
                backgroundColor: activeProfile.accentColor,
                color: '#FFFFFF',
                fontSize: 20,
                fontWeight: 800,
                padding: '3px 16px',
                borderRadius: 999,
                letterSpacing: '0.04em',
              }}
            >
              {activeProfile.name}
            </span>
            <span style={{color: THEME.textMuted, fontSize: 18, fontWeight: 700}}>
              {activeProfile.roleLabel}
            </span>
          </div>
          <div
            style={{
              color: THEME.textPrimary,
              fontSize: 30,
              fontWeight: 700,
              lineHeight: 1.42,
              letterSpacing: '0.01em',
            }}
          >
            {activeLine.text}
          </div>
        </div>
      ) : null}
    </div>
  );
};
