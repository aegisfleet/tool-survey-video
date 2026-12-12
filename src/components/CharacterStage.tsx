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
  hideAvatars?: boolean;
}> = ({lead, junior, dialogue = [], narrationOffset, narrationFrames, hideAvatars = false}) => {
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
        height: 295,
        pointerEvents: 'none',
        opacity: barOpacity,
      }}
    >
      {!hideAvatars ? (
        <>
          {/* Left Character: 白石 美咲 */}
          <div
            style={{
              position: 'absolute',
              left: 8,
              bottom: 0,
              width: 262,
              height: 268,
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              transform: `translateY(${bobLead}px) scale(${speaking === 'lead' ? 1.03 : 0.96})`,
              transformOrigin: 'bottom center',
              opacity: speaking === 'lead' ? 1 : 0.68,
              filter:
                speaking === 'lead'
                  ? `drop-shadow(0 0 18px ${lead.accentColor}99)`
                  : 'brightness(0.82)',
            }}
          >
            <Img
              src={staticFile(lead.avatar)}
              style={{width: '100%', height: '100%', objectFit: 'contain', objectPosition: 'bottom'}}
            />
          </div>

          {/* Right Character: 高橋 翔太 */}
          <div
            style={{
              position: 'absolute',
              right: 8,
              bottom: 0,
              width: 268,
              height: 256,
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              transform: `translateY(${bobJunior}px) scale(${speaking === 'junior' ? 1.03 : 0.96})`,
              transformOrigin: 'bottom center',
              opacity: speaking === 'junior' ? 1 : 0.68,
              filter:
                speaking === 'junior'
                  ? `drop-shadow(0 0 18px ${junior.accentColor}99)`
                  : 'brightness(0.82)',
            }}
          >
            <Img
              src={staticFile(junior.avatar)}
              style={{width: '100%', height: '100%', objectFit: 'contain', objectPosition: 'bottom'}}
            />
          </div>
        </>
      ) : null}

      {/* Center Subtitle Dialogue Box (Smartphone-optimized large typography) */}
      {activeLine ? (
        <div
          style={{
            position: 'absolute',
            left: hideAvatars ? 120 : 274,
            right: hideAvatars ? 120 : 274,
            bottom: 18,
            minHeight: 174,
            borderRadius: 24,
            background: 'rgba(8, 12, 26, 0.95)',
            border: `3px solid ${activeProfile.accentColor}`,
            boxShadow: `0 12px 36px rgba(0,0,0,0.55), 0 0 26px ${activeProfile.accentColor}44`,
            padding: '16px 28px 18px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
            <span
              style={{
                backgroundColor: activeProfile.accentColor,
                color: '#FFFFFF',
                fontSize: 26,
                fontWeight: 800,
                padding: '3px 20px',
                borderRadius: 999,
                letterSpacing: '0.04em',
              }}
            >
              {activeProfile.name}
            </span>
            <span style={{color: THEME.textSecondary, fontSize: 22, fontWeight: 700}}>
              {activeProfile.roleLabel}
            </span>
          </div>
          <div
            style={{
              color: '#FFFFFF',
              fontSize: 42,
              fontWeight: 800,
              lineHeight: 1.3,
              letterSpacing: '0.01em',
              textShadow: '0 2px 10px rgba(0,0,0,0.45)',
            }}
          >
            {activeLine.text}
          </div>
        </div>
      ) : null}
    </div>
  );
};
