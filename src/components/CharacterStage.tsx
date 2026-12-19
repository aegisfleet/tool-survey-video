import type React from 'react';
import {Img, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {THEME} from '../theme';
import {computeLineTimings} from '../timing';
import {type CharacterProfile, type DialogueLine, resolveCharacterAvatar} from '../types';
import {computeSquashStretch, KineticSubtitleText} from './MotionEffects';

export const CharacterStage: React.FC<{
  lead: CharacterProfile;
  junior: CharacterProfile;
  dialogue?: DialogueLine[];
  narrationOffset: number;
  narrationFrames: number;
  hideAvatars?: boolean;
}> = ({lead, junior, dialogue = [], narrationOffset, narrationFrames, hideAvatars = false}) => {
  const frame = useCurrentFrame();
  const timings = computeLineTimings(dialogue, narrationOffset, narrationFrames);

  let activeLine: DialogueLine | null = null;
  let activeStartFrame = 0;
  if (timings.length > 0) {
    activeLine = timings[timings.length - 1].line;
    activeStartFrame = timings[timings.length - 1].startFrame;
    for (const t of timings) {
      if (frame < t.startFrame + t.durationFrames) {
        activeLine = t.line;
        activeStartFrame = t.startFrame;
        break;
      }
    }
  }

  const speaking = activeLine?.speaker ?? 'lead';
  const isRightSpeaker = speaking === 'junior';
  const activeProfile = speaking === 'lead' ? lead : junior;
  // Studio Minimal speaker indicator: Amber Gold for lead (left), crisp Silver-Zinc for junior (right)
  const speakerAccent = speaking === 'lead' ? THEME.accent : '#38BDF8';
  const speakerBadgeText = '#121316';

  const leadAvatar = resolveCharacterAvatar(
    lead,
    speaking === 'lead' ? activeLine?.emotion : 'normal',
  );
  const juniorAvatar = resolveCharacterAvatar(
    junior,
    speaking === 'junior' ? activeLine?.emotion : 'normal',
  );
  // Active speaker bounces briskly; listener breathes & nods subtly so the stage feels alive
  const idleBreath = Math.sin(frame * 0.08) * 1.8;
  const idleNodDeg = Math.sin(frame * 0.09) * 0.85;
  const expressiveEmotion =
    activeLine?.emotion === 'surprised' ||
    activeLine?.emotion === 'sparkle' ||
    activeLine?.emotion === 'playful' ||
    activeLine?.emotion === 'caution';
  const elapsedInLine = frame - activeStartFrame;
  const ssLead =
    speaking === 'lead'
      ? computeSquashStretch(elapsedInLine, expressiveEmotion)
      : {scaleX: 1, scaleY: 1, translateY: 0};
  const ssJunior =
    speaking === 'junior'
      ? computeSquashStretch(elapsedInLine, expressiveEmotion)
      : {scaleX: 1, scaleY: 1, translateY: 0};
  const bobLead =
    (speaking === 'lead' ? Math.sin(frame * 0.25) * 3.5 : idleBreath) + ssLead.translateY;
  const bobJunior =
    (speaking === 'junior' ? Math.sin(frame * 0.25) * 3.5 : idleBreath) + ssJunior.translateY;
  const rotLead = speaking === 'lead' ? 0 : idleNodDeg;
  const rotJunior = speaking === 'junior' ? 0 : -idleNodDeg;
  const barOpacity = interpolate(frame, [0, 12], [0, 1], {extrapolateRight: 'clamp'});

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: 288,
        pointerEvents: 'none',
        opacity: barOpacity,
      }}
    >
      {/* Subtle studio floor separator band matching Stitch bottom safe zone */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 212,
          background:
            'linear-gradient(180deg, rgba(13, 14, 18, 0.72) 0%, rgba(13, 14, 18, 0.96) 100%)',
          borderTop: `1px solid ${THEME.border}`,
        }}
      />

      {!hideAvatars ? (
        <>
          {/* Left Character: 白石 美咲 */}
          <div
            style={{
              position: 'absolute',
              left: 10,
              bottom: 0,
              width: 262,
              height: 266,
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              transform: `translateY(${bobLead.toFixed(2)}px) rotate(${rotLead.toFixed(2)}deg) scaleX(${((speaking === 'lead' ? 1.03 : 0.96) * ssLead.scaleX).toFixed(3)}) scaleY(${((speaking === 'lead' ? 1.03 : 0.96) * ssLead.scaleY).toFixed(3)})`,
              transformOrigin: 'bottom center',
              opacity: speaking === 'lead' ? 1 : 0.68,
              filter:
                speaking === 'lead'
                  ? 'drop-shadow(0 10px 24px rgba(0, 0, 0, 0.65))'
                  : 'brightness(0.78)',
            }}
          >
            <Img
              src={staticFile(leadAvatar)}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                objectPosition: 'bottom',
              }}
            />
          </div>

          {/* Right Character: 高橋 翔太 */}
          <div
            style={{
              position: 'absolute',
              right: 10,
              bottom: 0,
              width: 268,
              height: 254,
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              transform: `translateY(${bobJunior.toFixed(2)}px) rotate(${rotJunior.toFixed(2)}deg) scaleX(${((speaking === 'junior' ? 1.03 : 0.96) * ssJunior.scaleX).toFixed(3)}) scaleY(${((speaking === 'junior' ? 1.03 : 0.96) * ssJunior.scaleY).toFixed(3)})`,
              transformOrigin: 'bottom center',
              opacity: speaking === 'junior' ? 1 : 0.68,
              filter:
                speaking === 'junior'
                  ? 'drop-shadow(0 10px 24px rgba(0, 0, 0, 0.65))'
                  : 'brightness(0.78)',
            }}
          >
            <Img
              src={staticFile(juniorAvatar)}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                objectPosition: 'bottom',
              }}
            />
          </div>
        </>
      ) : null}

      {/* Center Subtitle Dialogue Box (Accent bar & name aligned to active speaker side) */}
      {activeLine ? (
        <div
          style={{
            position: 'absolute',
            left: hideAvatars ? 120 : 276,
            right: hideAvatars ? 120 : 276,
            bottom: 18,
            minHeight: 170,
            borderRadius: 16,
            background: THEME.bgPanel,
            border: `1.5px solid ${THEME.borderStrong}`,
            borderLeft: isRightSpeaker
              ? `1.5px solid ${THEME.borderStrong}`
              : `6px solid ${speakerAccent}`,
            borderRight: isRightSpeaker
              ? `6px solid ${speakerAccent}`
              : `1.5px solid ${THEME.borderStrong}`,
            boxShadow: '0 14px 36px rgba(0, 0, 0, 0.52)',
            padding: '16px 28px 18px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-start',
              flexDirection: isRightSpeaker ? 'row-reverse' : 'row',
              gap: 14,
            }}
          >
            <span
              style={{
                backgroundColor: speakerAccent,
                color: speakerBadgeText,
                fontSize: 24,
                fontWeight: 800,
                padding: '3px 18px',
                borderRadius: 8,
                letterSpacing: '0.04em',
              }}
            >
              {activeProfile.name}
            </span>
            <span style={{color: THEME.textSecondary, fontSize: 21, fontWeight: 700}}>
              {activeProfile.roleLabel}
            </span>
          </div>
          <div
            style={{
              color: THEME.textPrimary,
              fontSize: 41,
              fontWeight: 700,
              lineHeight: 1.32,
              letterSpacing: '0.01em',
            }}
          >
            <KineticSubtitleText
              text={activeLine.text}
              localFrame={frame}
              lineStartFrame={activeStartFrame}
              accentColor={THEME.accent}
              baseColor={THEME.textPrimary}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
};
