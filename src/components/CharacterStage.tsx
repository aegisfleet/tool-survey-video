import type React from 'react';
import {Img, interpolate, staticFile, useCurrentFrame} from 'remotion';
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
  // Pattern 2 matched speaker colors: Golden Yellow for 白石美咲, Sky Blue for 高橋翔太
  const speakerAccent = speaking === 'lead' ? '#FFD60A' : '#38BDF8';
  const speakerBadgeText = '#0B111E';

  const leadAvatar = resolveCharacterAvatar(
    lead,
    speaking === 'lead' ? activeLine?.emotion : 'normal',
  );
  const juniorAvatar = resolveCharacterAvatar(
    junior,
    speaking === 'junior' ? activeLine?.emotion : 'normal',
  );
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
        height: 296,
        pointerEvents: 'none',
        opacity: barOpacity,
      }}
    >
      {/* Soft bottom vignette only (no flat opaque SaaS footer bar or 1px borderTop) */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 220,
          background:
            'linear-gradient(180deg, rgba(9, 14, 24, 0) 0%, rgba(9, 14, 24, 0.72) 55%, rgba(9, 14, 24, 0.94) 100%)',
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
              width: 268,
              height: 274,
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              transform: `translateY(${bobLead.toFixed(2)}px) rotate(${rotLead.toFixed(2)}deg) scaleX(${((speaking === 'lead' ? 1.04 : 0.95) * ssLead.scaleX).toFixed(3)}) scaleY(${((speaking === 'lead' ? 1.04 : 0.95) * ssLead.scaleY).toFixed(3)})`,
              transformOrigin: 'bottom center',
              opacity: speaking === 'lead' ? 1 : 0.68,
              filter:
                speaking === 'lead'
                  ? 'drop-shadow(0 0 2px rgba(255, 255, 255, 0.55)) drop-shadow(0 12px 24px rgba(0, 0, 0, 0.7))'
                  : 'brightness(0.74)',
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
              width: 274,
              height: 262,
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              transform: `translateY(${bobJunior.toFixed(2)}px) rotate(${rotJunior.toFixed(2)}deg) scaleX(${((speaking === 'junior' ? 1.04 : 0.95) * ssJunior.scaleX).toFixed(3)}) scaleY(${((speaking === 'junior' ? 1.04 : 0.95) * ssJunior.scaleY).toFixed(3)})`,
              transformOrigin: 'bottom center',
              opacity: speaking === 'junior' ? 1 : 0.68,
              filter:
                speaking === 'junior'
                  ? 'drop-shadow(0 0 2px rgba(255, 255, 255, 0.55)) drop-shadow(0 12px 24px rgba(0, 0, 0, 0.7))'
                  : 'brightness(0.74)',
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

      {/* Broadcast-Style Dark TV / YouTube Telop Box */}
      {activeLine ? (
        <div
          style={{
            position: 'absolute',
            left: hideAvatars ? 120 : 282,
            right: hideAvatars ? 120 : 282,
            bottom: 20,
            minHeight: 162,
            borderRadius: 18,
            background:
              'linear-gradient(180deg, rgba(16, 25, 42, 0.96) 0%, rgba(10, 15, 28, 0.98) 100%)',
            border: `3px solid ${speakerAccent}`,
            boxShadow: `0 12px 32px rgba(0, 0, 0, 0.65), 0 0 0 2px rgba(0, 0, 0, 0.85)`,
            padding: '28px 30px 18px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
          }}
        >
          {/* Floating TV-style Speaker Nameplate overlapping top border */}
          <div
            style={{
              position: 'absolute',
              top: -22,
              left: isRightSpeaker ? undefined : 24,
              right: isRightSpeaker ? 24 : undefined,
              display: 'inline-flex',
              alignItems: 'center',
              flexDirection: isRightSpeaker ? 'row-reverse' : 'row',
              gap: 10,
            }}
          >
            <span
              style={{
                backgroundColor: speakerAccent,
                color: speakerBadgeText,
                border: '2.5px solid #0B111E',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.55)',
                fontSize: 23,
                fontWeight: 900,
                padding: '3px 18px',
                borderRadius: 10,
                letterSpacing: '0.04em',
              }}
            >
              {activeProfile.name}
            </span>
            <span
              style={{
                backgroundColor: '#0B111E',
                color: '#E2E8F0',
                border: `1.5px solid ${speakerAccent}`,
                fontSize: 18,
                fontWeight: 800,
                padding: '3px 12px',
                borderRadius: 8,
              }}
            >
              {activeProfile.roleLabel}
            </span>
          </div>

          <div
            style={{
              color: '#FFFFFF',
              fontSize: 42,
              fontWeight: 800,
              lineHeight: 1.34,
              letterSpacing: '0.01em',
              fontFeatureSettings: '"palt" 1',
              wordBreak: 'auto-phrase',
              overflowWrap: 'anywhere',
              WebkitTextStroke: '5px rgba(8, 12, 22, 0.92)',
              paintOrder: 'stroke fill',
              textShadow: '0 3px 8px rgba(0, 0, 0, 0.88)',
            }}
          >
            <KineticSubtitleText
              text={activeLine.text}
              localFrame={frame}
              lineStartFrame={activeStartFrame}
              accentColor="#FFD60A"
              baseColor="#FFFFFF"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
};
