import type React from 'react';
import {interpolate, staticFile, useCurrentFrame} from 'remotion';
import {resolveThemeAccent, type ThemePreset} from '../theme';
import {computeLineTimings} from '../timing';
import {type CharacterProfile, type DialogueLine, resolveCharacterAvatar} from '../types';
import {Live2DAvatar, type Live2DModelKey} from './Live2DAvatar';
import {KineticSubtitleText} from './MotionEffects';

export const CharacterStage: React.FC<{
  lead: CharacterProfile;
  junior: CharacterProfile;
  dialogue?: DialogueLine[];
  narrationOffset: number;
  narrationFrames: number;
  hideAvatars?: boolean;
  /** Speaker accent colors; defaults to the 白石美咲/高橋翔太 pairing. */
  speakerAccents?: {lead: string; junior: string};
  /** Optional Live2D model keys for lead/junior (defaults to lead/junior; e.g. meguru/trebo). */
  modelKeys?: {lead: Live2DModelKey; junior: Live2DModelKey};
  themePreset?: ThemePreset;
}> = ({
  lead,
  junior,
  dialogue = [],
  narrationOffset,
  narrationFrames,
  hideAvatars = false,
  speakerAccents,
  modelKeys,
  themePreset,
}) => {
  const palette = resolveThemeAccent(themePreset);
  const frame = useCurrentFrame();
  const timings = computeLineTimings(dialogue, narrationOffset, narrationFrames);

  let activeLine: DialogueLine | null = null;
  let activeStartFrame = 0;
  let activeAudioFrames = 0;
  let activeIdx = timings.length - 1;
  if (timings.length > 0) {
    activeLine = timings[timings.length - 1].line;
    activeStartFrame = timings[timings.length - 1].startFrame;
    activeAudioFrames = timings[timings.length - 1].audioFrames;
    for (let i = 0; i < timings.length; i++) {
      const t = timings[i];
      if (frame < t.startFrame + t.durationFrames) {
        activeLine = t.line;
        activeStartFrame = t.startFrame;
        activeAudioFrames = t.audioFrames;
        activeIdx = i;
        break;
      }
    }
  }

  const speaking = activeLine?.speaker ?? 'lead';
  const isRightSpeaker = speaking === 'junior';
  const activeProfile = speaking === 'lead' ? lead : junior;
  // Category-synced lead speaker accent + Sky Blue for 高橋翔太
  const leadAccent = speakerAccents?.lead ?? palette.accent;
  const juniorAccent = speakerAccents?.junior ?? '#38BDF8';
  const speakerAccent = speaking === 'lead' ? leadAccent : juniorAccent;
  const speakerGradient = speakerAccents
    ? `linear-gradient(180deg, ${speakerAccent} 0%, ${speakerAccent} 100%)`
    : speaking === 'lead'
      ? palette.accentGradient
      : 'linear-gradient(180deg, #7DD3FC 0%, #38BDF8 60%, #0284C7 100%)';
  const speakerRoleColor = speakerAccents
    ? speakerAccent
    : speaking === 'lead'
      ? palette.accentText
      : '#7DD3FC';
  const speakerBadgeText =
    !speakerAccents && speaking === 'lead' ? palette.accentOnSolid : '#080C16';

  const leadAvatar = resolveCharacterAvatar(
    lead,
    speaking === 'lead' ? activeLine?.emotion : 'normal',
  );
  const juniorAvatar = resolveCharacterAvatar(
    junior,
    speaking === 'junior' ? activeLine?.emotion : 'normal',
  );
  const elapsedInLine = frame - activeStartFrame;
  // Smooth 10-frame speaker-focus transition so avatars never snap in scale/opacity/brightness on speaker switches
  const prevSpeaker = activeIdx > 0 ? timings[activeIdx - 1]?.line?.speaker : undefined;
  const speakerChanged = prevSpeaker !== undefined && prevSpeaker !== speaking;
  const focusRaw = speakerChanged
    ? interpolate(elapsedInLine, [0, 10], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      })
    : 1;
  const focusEase = focusRaw * focusRaw * (3 - 2 * focusRaw);
  const leadFocus = speaking === 'lead' ? focusEase : 1 - focusEase;
  const juniorFocus = 1 - leadFocus;

  const leadScale = interpolate(leadFocus, [0, 1], [0.96, 1.03]);
  const juniorScale = interpolate(juniorFocus, [0, 1], [0.96, 1.03]);
  const leadY = interpolate(leadFocus, [0, 1], [4, 0]);
  const juniorY = interpolate(juniorFocus, [0, 1], [4, 0]);
  const leadOpacity = interpolate(leadFocus, [0, 1], [0.76, 1]);
  const juniorOpacity = interpolate(juniorFocus, [0, 1], [0.76, 1]);
  const leadBright = interpolate(leadFocus, [0, 1], [0.8, 1]);
  const juniorBright = interpolate(juniorFocus, [0, 1], [0.8, 1]);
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
              left: -116,
              bottom: 0,
              width: 520,
              height: 274,
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              transform: `translateY(${leadY.toFixed(2)}px) scale(${leadScale.toFixed(3)})`,
              transformOrigin: 'bottom center',
              opacity: leadOpacity,
              filter: `brightness(${leadBright.toFixed(3)}) drop-shadow(0 12px 24px rgba(0, 0, 0, 0.65))`,
            }}
          >
            <Live2DAvatar
              speakerRole="lead"
              modelKey={modelKeys?.lead ?? 'lead'}
              emotion={speaking === 'lead' ? activeLine?.emotion : 'normal'}
              mangaEmote={speaking === 'lead' ? (activeLine?.mangaEmote ?? 'auto') : 'none'}
              gesture={speaking === 'lead' ? (activeLine?.gesture ?? 'auto') : 'none'}
              isSpeaking={speaking === 'lead'}
              elapsedInLine={elapsedInLine}
              audioFrames={activeAudioFrames}
              audioSrc={
                speaking === 'lead' && activeLine?.audioFile
                  ? staticFile(activeLine.audioFile)
                  : undefined
              }
              width={520}
              height={274}
              fallbackSrc={staticFile(leadAvatar)}
            />
          </div>

          {/* Right Character: 高橋 翔太 */}
          <div
            style={{
              position: 'absolute',
              right: -106,
              bottom: 0,
              width: 500,
              height: 262,
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              transform: `translateY(${juniorY.toFixed(2)}px) scale(${juniorScale.toFixed(3)})`,
              transformOrigin: 'bottom center',
              opacity: juniorOpacity,
              filter: `brightness(${juniorBright.toFixed(3)}) drop-shadow(0 12px 24px rgba(0, 0, 0, 0.65))`,
            }}
          >
            <Live2DAvatar
              speakerRole="junior"
              modelKey={modelKeys?.junior ?? 'junior'}
              emotion={speaking === 'junior' ? activeLine?.emotion : 'normal'}
              mangaEmote={speaking === 'junior' ? (activeLine?.mangaEmote ?? 'auto') : 'none'}
              gesture={speaking === 'junior' ? (activeLine?.gesture ?? 'auto') : 'none'}
              isSpeaking={speaking === 'junior'}
              elapsedInLine={elapsedInLine}
              audioFrames={activeAudioFrames}
              audioSrc={
                speaking === 'junior' && activeLine?.audioFile
                  ? staticFile(activeLine.audioFile)
                  : undefined
              }
              width={500}
              height={262}
              bustFraction={modelKeys?.junior === 'trebo' ? 0.95 : undefined}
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
                accentColor={speakerRoleColor}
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
