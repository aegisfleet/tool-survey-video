import type React from 'react';
import {
  AbsoluteFill,
  Audio,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {getSeSource} from '../se';
import {resolveThemeAccent, THEME} from '../theme';
import {resolveCharacterAvatar, type ToolVideoProps} from '../types';
import {CheckIcon, CrossIcon} from './Icons';
import {Live2DAvatar} from './Live2DAvatar';
import {BlurSplitText, BorderBeam, GlitchEffect} from './MotionEffects';
import {OmniClipLayer} from './OmniClipLayer';
import {Opener3DStage} from './Opener3DStage';

export const OPENER_SILENCE_START = 27; // 0.90s
export const OPENER_SILENCE_END = 35; // 1.17s (~0.3s silence)
export const OPENER_DROP_FRAME = 36; // 1.20s ("ドン！")

export const computeOpenerTiming = (
  durationInFrames: number,
  opener?: ToolVideoProps['scenes']['opener'],
) => {
  if (opener?.audioFile) {
    const ratio = opener.audioSwitchRatio ?? 0.46;
    const dropFrame = Math.max(
      24,
      Math.min(durationInFrames - 18, Math.round(durationInFrames * ratio)),
    );
    const silenceStart = Math.max(12, dropFrame - 9);
    const silenceEnd = Math.max(silenceStart + 1, dropFrame - 1);
    return {silenceStart, silenceEnd, dropFrame};
  }
  return {
    silenceStart: OPENER_SILENCE_START,
    silenceEnd: OPENER_SILENCE_END,
    dropFrame: OPENER_DROP_FRAME,
  };
};

const BranchingNodeBg: React.FC<{frame: number}> = ({frame}) => {
  const pulse = interpolate(Math.sin(frame * 0.14), [-1, 1], [0.5, 0.95]);
  const drift = frame * 1.4;
  return (
    <svg
      width="1920"
      height="1080"
      viewBox="0 0 1920 1080"
      style={{position: 'absolute', inset: 0, opacity: 0.34}}
    >
      <defs>
        <linearGradient id="opLine" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.85" />
          <stop offset="55%" stopColor="#A1A1AA" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#34D399" stopOpacity="0.85" />
        </linearGradient>
      </defs>
      <g stroke="url(#opLine)" strokeWidth="2" fill="none">
        <path d={`M ${-80 + drift} 220 Q 420 120 880 340 T 1980 260`} />
        <path d={`M ${-120 + drift * 0.8} 620 Q 520 480 1040 660 T 1980 540`} />
        <path d={`M ${-60 + drift * 1.1} 880 Q 620 720 1240 840 T 1980 780`} />
        <line x1="280" y1="210" x2="540" y2="555" strokeOpacity="0.35" />
        <line x1="880" y1="340" x2="1040" y2="660" strokeOpacity="0.35" />
        <line x1="1240" y1="290" x2="1520" y2="610" strokeOpacity="0.35" />
      </g>
      {[
        [280, 210, 8],
        [540, 555, 10],
        [880, 340, 10],
        [1040, 660, 9],
        [1240, 290, 7],
        [1520, 610, 10],
      ].map(([cx, cy, r], idx) => (
        <g key={idx}>
          <circle cx={cx} cy={cy} r={r * 2.2} fill="#F59E0B" opacity={0.1 * pulse} />
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill={idx % 2 === 0 ? '#F59E0B' : '#34D399'}
            opacity={0.85}
          />
        </g>
      ))}
    </svg>
  );
};

export const OpenerHookSlide: React.FC<{
  props: ToolVideoProps;
  durationInFrames?: number;
}> = ({props, durationInFrames: propDuration}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames: configDuration} = useVideoConfig();
  const durationInFrames = propDuration ?? configDuration;
  const opener = props.scenes.opener;
  if (!opener) return null;

  const {silenceStart, dropFrame} = computeOpenerTiming(durationInFrames, opener);
  const isPhaseDrop = frame >= dropFrame;
  const isInterrupt = frame >= silenceStart && frame < dropFrame;
  const palette = resolveThemeAccent(props.meta.themePreset);
  const use3D = opener.enable3D !== false;
  const metricShock = opener.variant === 'metric-shock' ? opener.metricShock : undefined;
  const shockBarProgress = interpolate(frame, [4, Math.max(24, silenceStart - 4)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const ngScale = interpolate(frame, [0, silenceStart], [1.0, 1.04], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const interruptSpring = spring({
    frame: Math.max(0, frame - silenceStart),
    fps,
    config: {damping: 14, stiffness: 280},
    durationInFrames: 8,
  });
  const interruptX = interpolate(interruptSpring, [0, 1], [1280, 0]);

  const dropLocal = Math.max(0, frame - dropFrame);
  const dropSpring = spring({
    frame: dropLocal,
    fps,
    config: {damping: 13, stiffness: 220},
    durationInFrames: 16,
  });
  const okScale = interpolate(dropSpring, [0, 1], [1.2, 1.0]);
  const flashOpacity = interpolate(dropLocal, [0, 7], [0.42, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <GlitchEffect triggerFrame={silenceStart} durationFrames={7} intensity={1.0}>
      <AbsoluteFill
        style={{
          backgroundColor: palette.bgTint,
          overflow: 'hidden',
          lineBreak: 'strict',
          isolation: 'isolate',
        }}
      >
        {opener.audioFile ? (
          <Sequence from={2} durationInFrames={Math.max(1, durationInFrames - 2)}>
            <Audio src={staticFile(opener.audioFile)} volume={1.02} />
          </Sequence>
        ) : null}
        <Sequence from={silenceStart} durationInFrames={9}>
          <Audio src={getSeSource('whoosh', props.audio.se)} volume={0.34} />
        </Sequence>
        <Sequence from={dropFrame} durationInFrames={22}>
          <Audio src={getSeSource('impact', props.audio.se)} volume={0.52} />
        </Sequence>
        <Sequence from={dropFrame + 2} durationInFrames={22}>
          <Audio src={getSeSource('chime', props.audio.se)} volume={0.28} />
        </Sequence>

        {/* Continuous 3D WebGL stage spanning NG -> Interrupt -> OK Drop without unmounting */}
        {use3D ? (
          <Opener3DStage
            durationInFrames={durationInFrames}
            silenceStart={silenceStart}
            dropFrame={dropFrame}
            themePreset={props.meta.themePreset}
            aspect="landscape"
          />
        ) : null}

        {!isPhaseDrop ? (
          <AbsoluteFill>
            {!use3D ? (
              <>
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background:
                      'radial-gradient(circle at 26% 42%, rgba(251,113,133,0.18) 0%, #121316 58%, #0D0E12 100%)',
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    backgroundImage:
                      'linear-gradient(rgba(251,113,133,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(251,113,133,0.05) 1px, transparent 1px)',
                    backgroundSize: '72px 72px',
                  }}
                />
              </>
            ) : null}

            <div
              style={{
                position: 'absolute',
                inset: 0,
                transform: `scale(${ngScale})`,
                transformOrigin: '16% 50%',
                opacity: isInterrupt ? 0.42 : 1,
                display: 'grid',
                gridTemplateColumns: '1.04fr 0.96fr',
                alignItems: 'center',
                padding: '56px 84px',
                gap: 20,
              }}
            >
              {metricShock ? (
                <div style={{display: 'flex', flexDirection: 'column', gap: 26}}>
                  <div style={{display: 'flex', alignItems: 'center', gap: 16}}>
                    <span
                      style={{
                        background: THEME.roseSoft,
                        border: `2px solid ${THEME.rose}`,
                        color: THEME.roseText,
                        fontFamily: THEME.monoFamily,
                        fontSize: 30,
                        fontWeight: 900,
                        padding: '8px 24px',
                        borderRadius: 12,
                        letterSpacing: '0.08em',
                      }}
                    >
                      {metricShock.badge ?? 'BENCHMARK SHOCK'}
                    </span>
                  </div>

                  <div
                    style={{
                      fontSize: 66,
                      fontWeight: 900,
                      color: THEME.textPrimary,
                      lineHeight: 1.18,
                      letterSpacing: '-0.02em',
                    }}
                  >
                    {metricShock.headline}
                  </div>

                  {/* Animated Shock Comparison Bars */}
                  <div
                    style={{
                      background: 'rgba(13, 19, 25, 0.92)',
                      border: '1.5px solid rgba(251, 113, 133, 0.42)',
                      borderRadius: 20,
                      padding: '24px 28px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 20,
                    }}
                  >
                    <div style={{display: 'flex', flexDirection: 'column', gap: 8}}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'baseline',
                        }}
                      >
                        <span style={{fontSize: 28, fontWeight: 800, color: THEME.roseText}}>
                          {metricShock.leftLabel}
                        </span>
                        <span
                          style={{
                            fontFamily: THEME.monoFamily,
                            fontSize: 38,
                            fontWeight: 900,
                            color: THEME.rose,
                          }}
                        >
                          {metricShock.leftValue}
                        </span>
                      </div>
                      <div
                        style={{
                          height: 26,
                          borderRadius: 999,
                          background: 'rgba(251,113,133,0.14)',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: `${Math.round(shockBarProgress * metricShock.leftRatio * 100)}%`,
                            height: '100%',
                            borderRadius: 999,
                            background: 'linear-gradient(90deg, #F43F5E 0%, #FB7185 100%)',
                            boxShadow: '0 0 20px rgba(244, 63, 94, 0.55)',
                          }}
                        />
                      </div>
                      {metricShock.leftSub ? (
                        <span style={{fontSize: 21, color: THEME.textSecondary, fontWeight: 600}}>
                          {metricShock.leftSub}
                        </span>
                      ) : null}
                    </div>

                    <div style={{display: 'flex', flexDirection: 'column', gap: 8}}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'baseline',
                        }}
                      >
                        <span style={{fontSize: 28, fontWeight: 800, color: palette.accentText}}>
                          {metricShock.rightLabel}
                        </span>
                        <span
                          style={{
                            fontFamily: THEME.monoFamily,
                            fontSize: 38,
                            fontWeight: 900,
                            color: palette.accent,
                          }}
                        >
                          {metricShock.rightValue}
                        </span>
                      </div>
                      <div
                        style={{
                          height: 26,
                          borderRadius: 999,
                          background: palette.accentSoft,
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: `${Math.max(8, Math.round(shockBarProgress * metricShock.rightRatio * 100))}%`,
                            height: '100%',
                            borderRadius: 999,
                            background: `linear-gradient(90deg, ${palette.accent} 0%, #22D3EE 100%)`,
                            boxShadow: `0 0 20px ${palette.accentBorder}`,
                          }}
                        />
                      </div>
                      {metricShock.rightSub ? (
                        <span style={{fontSize: 21, color: palette.accentText, fontWeight: 700}}>
                          {metricShock.rightSub}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{display: 'flex', flexDirection: 'column', gap: 28}}>
                  <div style={{display: 'flex', alignItems: 'center', gap: 20}}>
                    <div
                      style={{
                        width: 96,
                        height: 96,
                        borderRadius: 20,
                        background: THEME.rose,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 56,
                        fontWeight: 900,
                        color: '#121316',
                      }}
                    >
                      <CrossIcon size={46} color="#121316" strokeWidth={3.6} />
                    </div>
                    <span
                      style={{
                        background: THEME.roseSoft,
                        border: `2px solid ${THEME.rose}`,
                        color: THEME.roseText,
                        fontFamily: THEME.monoFamily,
                        fontSize: 36,
                        fontWeight: 800,
                        padding: '10px 28px',
                        borderRadius: 12,
                        letterSpacing: '0.06em',
                      }}
                    >
                      {opener.ngLabel ?? 'NG パターン'}
                    </span>
                  </div>

                  <div
                    style={{
                      fontSize: 72,
                      fontWeight: 800,
                      color: THEME.textPrimary,
                      lineHeight: 1.2,
                      letterSpacing: '-0.02em',
                      textShadow: '0 6px 28px rgba(4, 6, 14, 0.88)',
                    }}
                  >
                    {opener.ngQuestion}
                  </div>
                </div>
              )}

              {/* Right column reserved for persistent bust-up Live2D presenter layer */}
              <div style={{height: '100%'}} />
            </div>

            {/* Viewfinder HUD */}
            <div style={{position: 'absolute', inset: 42, pointerEvents: 'none'}}>
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: 48,
                  height: 48,
                  borderTop: '4px solid rgba(244,244,245,0.65)',
                  borderLeft: '4px solid rgba(244,244,245,0.65)',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  right: 0,
                  width: 48,
                  height: 48,
                  borderTop: '4px solid rgba(244,244,245,0.65)',
                  borderRight: '4px solid rgba(244,244,245,0.65)',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  bottom: 0,
                  left: 0,
                  width: 48,
                  height: 48,
                  borderBottom: '4px solid rgba(244,244,245,0.65)',
                  borderLeft: '4px solid rgba(244,244,245,0.65)',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  bottom: 0,
                  right: 0,
                  width: 48,
                  height: 48,
                  borderBottom: '4px solid rgba(244,244,245,0.65)',
                  borderRight: '4px solid rgba(244,244,245,0.65)',
                }}
              />
            </div>

            {isInterrupt ? (
              <div
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: 0,
                  right: 0,
                  transform: `translate(${interruptX}px, -50%) rotate(-1.5deg)`,
                  display: 'flex',
                  justifyContent: 'center',
                  pointerEvents: 'none',
                }}
              >
                <div
                  style={{
                    background: palette.accent,
                    border: `4px solid ${THEME.textPrimary}`,
                    borderRadius: 20,
                    padding: '34px 88px',
                    boxShadow: '0 28px 80px rgba(0,0,0,0.78)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <span
                    style={{
                      background: '#121316',
                      color: palette.accentText,
                      fontFamily: THEME.monoFamily,
                      fontSize: 26,
                      fontWeight: 800,
                      padding: '4px 20px',
                      borderRadius: 8,
                      letterSpacing: '0.1em',
                    }}
                  >
                    {opener.interruptBadge ?? '割り込み'}
                  </span>
                  <div
                    style={{
                      fontSize: 92,
                      fontWeight: 900,
                      color: palette.accentOnSolid,
                      textShadow:
                        palette.accentOnSolid === '#FFFFFF'
                          ? '0 4px 14px rgba(0, 0, 0, 0.48)'
                          : 'none',
                      letterSpacing: '0.02em',
                    }}
                  >
                    {opener.interruptText}
                  </div>
                </div>
              </div>
            ) : null}
          </AbsoluteFill>
        ) : (
          <AbsoluteFill>
            {!use3D ? (
              <>
                <Sequence
                  from={dropFrame}
                  durationInFrames={Math.max(1, durationInFrames - dropFrame)}
                  layout="none"
                >
                  <OmniClipLayer
                    videoSrc={opener.omniVideo}
                    videoDurationSec={opener.omniVideoDurationSec}
                    accent={THEME.emerald}
                    dimOpacity={0.56}
                  />
                </Sequence>
                <BranchingNodeBg frame={dropLocal} />
              </>
            ) : null}

            <div
              style={{
                position: 'absolute',
                inset: 0,
                transform: `scale(${okScale})`,
                transformOrigin: '50% 50%',
                display: 'grid',
                gridTemplateColumns: '1.04fr 0.96fr',
                alignItems: 'center',
                padding: '56px 64px',
                gap: 20,
              }}
            >
              <div style={{display: 'flex', flexDirection: 'column', gap: 24}}>
                <div style={{display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap'}}>
                  <div
                    style={{
                      width: 88,
                      height: 88,
                      borderRadius: 18,
                      background: THEME.emerald,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 54,
                      fontWeight: 900,
                      color: '#121316',
                    }}
                  >
                    <CheckIcon size={48} color="#121316" strokeWidth={3.6} />
                  </div>
                  <span
                    style={{
                      background: THEME.emeraldSoft,
                      border: `2px solid ${THEME.emerald}`,
                      color: THEME.emeraldText,
                      fontSize: 34,
                      fontWeight: 800,
                      padding: '10px 26px',
                      borderRadius: 12,
                    }}
                  >
                    {opener.okLabel ?? 'OK！結論から'}
                  </span>
                  <span
                    style={{
                      background: palette.accent,
                      color: palette.accentOnSolid,
                      textShadow:
                        palette.accentOnSolid === '#FFFFFF'
                          ? '0 1px 4px rgba(0, 0, 0, 0.45)'
                          : 'none',
                      fontSize:
                        `${props.meta.toolName}（${props.meta.toolReading}）`.length >= 26
                          ? 26
                          : 32,
                      fontWeight: 800,
                      padding: '10px 24px',
                      borderRadius: 12,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {props.meta.toolName}（{props.meta.toolReading}）
                  </span>
                </div>

                <div
                  style={{
                    fontSize: 72,
                    fontWeight: 800,
                    color: THEME.textPrimary,
                    lineHeight: 1.18,
                    letterSpacing: '-0.02em',
                    textShadow: '0 6px 28px rgba(4, 6, 14, 0.88)',
                  }}
                >
                  <BlurSplitText
                    text={opener.okConclusion}
                    startFrame={dropFrame + 2}
                    staggerFrames={1.0}
                    blurPx={10}
                    yOffset={12}
                  />
                </div>

                {opener.okSubtext ? (
                  <div
                    style={{
                      position: 'relative',
                      alignSelf: 'flex-start',
                      background: THEME.bgPanel,
                      border: `2px solid ${palette.accentBorder}`,
                      borderRadius: 14,
                      padding: '16px 32px',
                      fontSize: 40,
                      fontWeight: 800,
                      color: palette.accentText,
                      boxShadow: '0 14px 40px rgba(0,0,0,0.5)',
                    }}
                  >
                    <BorderBeam
                      borderRadius={14}
                      borderWidth={2.4}
                      durationFrames={96}
                      delayFrames={dropFrame}
                      beamLength={24}
                      color={palette.accent}
                      secondaryColor={THEME.emerald}
                      dual
                    />
                    {opener.okSubtext}
                  </div>
                ) : null}
              </div>

              {/* Right column reserved for persistent bust-up Live2D presenter layer */}
              <div style={{height: '100%'}} />
            </div>

            {flashOpacity > 0 ? (
              <AbsoluteFill
                style={{
                  background:
                    'radial-gradient(circle, rgba(255,255,255,0.9) 0%, rgba(245,158,11,0.3) 100%)',
                  opacity: flashOpacity,
                  pointerEvents: 'none',
                }}
              />
            ) : null}
          </AbsoluteFill>
        )}

        {/* Persistent bust-up Live2D presenters: stay mounted across NG -> OK Drop to prevent WebGL flicker */}
        <div
          style={{
            position: 'absolute',
            right: -36,
            bottom: -48,
            width: 880,
            height: 980,
            pointerEvents: 'none',
            zIndex: 6,
          }}
        >
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              opacity: isPhaseDrop || isInterrupt ? 0 : 1,
              transform: `scale(${interpolate(frame, [0, silenceStart], [0.98, 1.05], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}).toFixed(3)})`,
              transformOrigin: 'bottom center',
              filter: 'drop-shadow(0 22px 48px rgba(0,0,0,0.72))',
            }}
          >
            <Live2DAvatar
              key="opener-junior"
              speakerRole="junior"
              emotion="sad"
              mangaEmote="gloom"
              emoteSide="left"
              emotePersist
              gesture="head_tilt"
              expressiveBoost={1.35}
              isSpeaking={frame < dropFrame}
              elapsedInLine={frame}
              audioFrames={dropFrame}
              audioSrc={opener.audioFile ? staticFile(opener.audioFile) : undefined}
              audioFrame={Math.max(0, frame - 2)}
              width={880}
              height={980}
              bustFraction={0.34}
              fallbackSrc={staticFile(resolveCharacterAvatar(props.characters.junior, 'thinking'))}
            />
          </div>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              opacity: isPhaseDrop ? 1 : 0,
              transform: `scale(${interpolate(dropSpring, [0, 1], [0.92, 1.02]).toFixed(3)})`,
              transformOrigin: 'bottom center',
              filter: 'drop-shadow(0 22px 48px rgba(0,0,0,0.72))',
            }}
          >
            <Live2DAvatar
              key="opener-lead"
              speakerRole="lead"
              emotion="sparkle"
              mangaEmote="lightbulb"
              emoteSide="left"
              emotePersist
              gesture="auto"
              expressiveBoost={1.35}
              isSpeaking={frame >= dropFrame}
              elapsedInLine={Math.max(0, frame - dropFrame)}
              audioFrames={Math.max(1, durationInFrames - dropFrame)}
              audioSrc={opener.audioFile ? staticFile(opener.audioFile) : undefined}
              audioFrame={Math.max(0, frame - 2)}
              width={880}
              height={980}
              bustFraction={0.34}
              fallbackSrc={staticFile(resolveCharacterAvatar(props.characters.lead, 'sparkle'))}
            />
          </div>
        </div>
      </AbsoluteFill>
    </GlitchEffect>
  );
};
