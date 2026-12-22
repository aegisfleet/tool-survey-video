import type React from 'react';
import {interpolate, staticFile, useCurrentFrame} from 'remotion';
import {computeLineTimings} from '../timing';
import {type CharacterProfile, type DialogueLine, resolveCharacterAvatar} from '../types';
import {Live2DAvatar} from './Live2DAvatar';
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
  let activeAudioFrames = 0;
  if (timings.length > 0) {
    activeLine = timings[timings.length - 1].line;
    activeStartFrame = timings[timings.length - 1].startFrame;
    activeAudioFrames = timings[timings.length - 1].audioFrames;
    for (const t of timings) {
      if (frame < t.startFrame + t.durationFrames) {
        activeLine = t.line;
        activeStartFrame = t.startFrame;
        activeAudioFrames = t.audioFrames;
        break;
      }
    }
  }

  const speaking = activeLine?.speaker ?? 'lead';
  const isRightSpeaker = speaking === 'junior';
  const activeProfile = speaking === 'lead' ? lead : junior;
  // Pattern 2 matched speaker colors: Golden Yellow for 白石美咲, Sky Blue for 高橋翔太
  const speakerAccent = speaking === 'lead' ? '#FFD60A' : '#38BDF8';
  const speakerGradient =
    speaking === 'lead'
      ? 'linear-gradient(180deg, #FFE66D 0%, #FFD60A 60%, #D97706 100%)'
      : 'linear-gradient(180deg, #7DD3FC 0%, #38BDF8 60%, #0284C7 100%)';
  const speakerRoleColor = speaking === 'lead' ? '#FDE047' : '#7DD3FC';
  const speakerBadgeText = '#080C16';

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
      {/* Soft bottom vignette */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 235,
          background:
            'linear-gradient(180deg, rgba(8, 12, 22, 0) 0%, rgba(8, 12, 22, 0.78) 48%, rgba(8, 12, 22, 0.96) 100%)',
        }}
      />

      {!hideAvatars ? (
        <>
          {/* Left Character: 白石 美咲 */}
          <div
            style={{
              position: 'absolute',
              left: -46,
              bottom: 0,
              width: 380,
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
            <Live2DAvatar
              speakerRole="lead"
              emotion={speaking === 'lead' ? activeLine?.emotion : 'normal'}
              gesture={speaking === 'lead' ? (activeLine?.gesture ?? 'auto') : 'none'}
              isSpeaking={speaking === 'lead'}
              elapsedInLine={elapsedInLine}
              audioFrames={activeAudioFrames}
              audioSrc={
                speaking === 'lead' && activeLine?.audioFile
                  ? staticFile(activeLine.audioFile)
                  : undefined
              }
              width={380}
              height={274}
              fallbackSrc={staticFile(leadAvatar)}
            />
          </div>

          {/* Right Character: 高橋 翔太 */}
          <div
            style={{
              position: 'absolute',
              right: -46,
              bottom: 0,
              width: 380,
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
            <Live2DAvatar
              speakerRole="junior"
              emotion={speaking === 'junior' ? activeLine?.emotion : 'normal'}
              gesture={speaking === 'junior' ? (activeLine?.gesture ?? 'auto') : 'none'}
              isSpeaking={speaking === 'junior'}
              elapsedInLine={elapsedInLine}
              audioFrames={activeAudioFrames}
              audioSrc={
                speaking === 'junior' && activeLine?.audioFile
                  ? staticFile(activeLine.audioFile)
                  : undefined
              }
              width={380}
              height={262}
              fallbackSrc={staticFile(juniorAvatar)}
            />
          </div>
        </>
      ) : null}

      {/* Plan A: Sharp Japanese TV Variety Zabuton Band + Skewed Metallic Speaker Plate */}
      {activeLine ? (
        <div
          style={{
            position: 'absolute',
            left: hideAvatars ? 120 : 280,
            right: hideAvatars ? 120 : 280,
            bottom: 20,
            display: 'flex',
            flexDirection: 'column',
            alignItems: isRightSpeaker ? 'flex-end' : 'flex-start',
          }}
        >
          {/* Skewed Metallic TV Speaker Nameplate sitting flush on top edge */}
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'stretch',
              flexDirection: isRightSpeaker ? 'row-reverse' : 'row',
              marginLeft: isRightSpeaker ? 0 : 18,
              marginRight: isRightSpeaker ? 18 : 0,
              marginBottom: -2,
              transform: 'skewX(-12deg)',
              border: '2px solid #080C16',
              boxShadow: '4px 4px 0 rgba(0, 0, 0, 0.75)',
              zIndex: 2,
            }}
          >
            <div
              style={{
                background: speakerGradient,
                color: speakerBadgeText,
                fontSize: 23,
                fontWeight: 900,
                padding: '4px 20px',
                letterSpacing: '0.04em',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <span style={{transform: 'skewX(12deg)', display: 'inline-block'}}>
                {activeProfile.name}
              </span>
            </div>
            <div
              style={{
                background: '#0D1628',
                color: speakerRoleColor,
                fontSize: 18,
                fontWeight: 800,
                padding: '4px 15px',
                borderLeft: isRightSpeaker ? 'none' : `2px solid ${speakerAccent}`,
                borderRight: isRightSpeaker ? `2px solid ${speakerAccent}` : 'none',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <span style={{transform: 'skewX(12deg)', display: 'inline-block'}}>
                {activeProfile.roleLabel}
              </span>
            </div>
          </div>

          {/* Sharp TV Zabuton Band (ZERO rounded corners) + Bottom Reading Progress Rail */}
          <div
            style={{
              position: 'relative',
              width: '100%',
              minHeight: 148,
              background:
                'linear-gradient(180deg, rgba(16, 26, 48, 0.96) 0%, rgba(8, 13, 24, 0.98) 100%)',
              borderTop: `4px solid ${speakerAccent}`,
              borderBottom: '3px solid rgba(255, 255, 255, 0.14)',
              borderLeft: isRightSpeaker
                ? '2px solid rgba(255, 255, 255, 0.16)'
                : `8px solid ${speakerAccent}`,
              borderRight: isRightSpeaker
                ? `8px solid ${speakerAccent}`
                : '2px solid rgba(255, 255, 255, 0.16)',
              boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.22), 0 14px 36px rgba(0, 0, 0, 0.75)',
              padding: '20px 32px 22px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
            }}
          >
            <div
              style={{
                color: '#FFFFFF',
                fontSize: 41,
                fontWeight: 900,
                lineHeight: 1.36,
                letterSpacing: '0.01em',
                fontFeatureSettings: '"palt" 1',
                wordBreak: 'auto-phrase',
                overflowWrap: 'anywhere',
                WebkitTextStroke: '6px rgba(6, 10, 18, 0.95)',
                paintOrder: 'stroke fill',
                textShadow: '3px 3px 0 rgba(0, 0, 0, 0.9)',
              }}
            >
              <KineticSubtitleText
                text={activeLine.text}
                localFrame={frame}
                lineStartFrame={activeStartFrame}
                audioFrames={activeAudioFrames}
                accentColor="#FFD60A"
                baseColor="#FFFFFF"
              />
            </div>
            {/* Live reading progress rail */}
            {activeAudioFrames > 0 ? (
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: 0,
                  height: 3,
                  background: 'rgba(255, 255, 255, 0.08)',
                }}
              >
                <div
                  style={{
                    width: `${(Math.max(0, Math.min(1, elapsedInLine / Math.max(1, activeAudioFrames * 0.95))) * 100).toFixed(2)}%`,
                    height: '100%',
                    background: speakerAccent,
                    boxShadow: `0 0 8px ${speakerAccent}`,
                  }}
                />
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
};
