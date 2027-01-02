import {Highlight} from '@remotion/rough-notation';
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
import {ArchitectureStack3D} from './components/ArchitectureStack3D';
import {AudioWave3DStage} from './components/AudioWave3DStage';
import {Bgm, type BgmSectionGain} from './components/Bgm';
import {ChapterTransition3D} from './components/ChapterTransition3D';
import {CharacterStage} from './components/CharacterStage';
import {ComparisonStage3D} from './components/ComparisonStage3D';
import {DeformableCloth3DStage} from './components/DeformableCloth3DStage';
import {DialogueCueLayer} from './components/DialogueCueLayer';
import {EndingOutroSlide} from './components/EndingOutroSlide';
import {CheckIcon, CrossIcon} from './components/Icons';
import {Live2DAvatar} from './components/Live2DAvatar';
import {MeshPipeline3DViewport} from './components/MeshPipeline3DViewport';
import {
  BlurSplitText,
  BorderBeam,
  BurstAccent,
  ChapterSlideIn,
  DiagonalShapeTransition,
  GlitchEffect,
  MaskRevealText,
  MicroShakeContainer,
  ShineSweep,
  SparkleOverlay,
  TypewriterCommand,
} from './components/MotionEffects';
import {OmniClipLayer} from './components/OmniClipLayer';
import {
  OPENER_SILENCE_END,
  OPENER_SILENCE_START,
  OpenerHookSlide,
} from './components/OpenerHookSlide';
import {AnimatedRemoteDesktopDemo} from './components/RemoteDesktopDemo';
import {SecurityRadar3D} from './components/SecurityRadar3D';
import {SlideChrome} from './components/SlideChrome';
import {VideoShowcaseCard} from './components/VideoShowcaseCard';
import {
  AnimatedArchitectureDiagram,
  AnimatedDiffReview,
  AnimatedFlowDiagram,
  AnimatedFrameSeekDiagram,
  AnimatedSplitComparison,
  CodePreviewCard,
  ComparisonMatrix,
  IllustrationFrame,
  KpiStrip,
  UiSpotlightFrame,
} from './components/VisualDiagrams';
import {useLoadFonts} from './fonts';
import {getChapterTransitionSe, getSeDurationFrames, getSeSource} from './se';
import {resolveThemeAccent, THEME} from './theme';
import {
  computeChapterTimings,
  computeLineTimings,
  DEFAULT_ENDING_SEC,
  DEFAULT_OPENER_SEC,
} from './timing';
import {
  type CharacterProfile,
  type DialogueLine,
  FPS,
  resolveCharacterAvatar,
  type ToolVideoProps,
} from './types';

type ActiveLineState = {
  activeIndex: number;
  lineStartFrame: number;
  lineDurationFrames: number;
  elapsedInLine: number;
  activeLine: DialogueLine | null;
  cameraScale: number;
};

const getActiveLineState = (
  frame: number,
  dialogue: DialogueLine[] = [],
  narrationOffset: number,
  narrationFrames: number,
): ActiveLineState => {
  const timings = computeLineTimings(dialogue, narrationOffset, narrationFrames);
  if (timings.length === 0) {
    return {
      activeIndex: 0,
      lineStartFrame: 0,
      lineDurationFrames: 1,
      elapsedInLine: frame,
      activeLine: null,
      cameraScale: 1,
    };
  }
  let idx = timings.length - 1;
  for (let i = 0; i < timings.length; i++) {
    if (frame < timings[i].startFrame + timings[i].durationFrames) {
      idx = i;
      break;
    }
  }
  const active = timings[idx];
  const elapsed = Math.max(0, frame - active.startFrame);

  // Momentary punch-in camera zoom ("一瞬ズームイン": punch in 6f -> hold 12f -> ease back 18f)
  let cameraScale = 1;
  if (active.line.cameraZoom && active.line.cameraZoom > 1) {
    const target = active.line.cameraZoom;
    if (elapsed <= 6) {
      cameraScale = interpolate(elapsed, [0, 6], [1, target], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
    } else if (elapsed <= 18) {
      cameraScale = target;
    } else {
      cameraScale = interpolate(elapsed, [18, 36], [target, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
    }
  }

  return {
    activeIndex: idx,
    lineStartFrame: active.startFrame,
    lineDurationFrames: active.durationFrames,
    elapsedInLine: elapsed,
    activeLine: active.line,
    cameraScale,
  };
};

const TV_PANEL_CLIP =
  'polygon(0 0, 100% 0, 100% calc(100% - 18px), calc(100% - 18px) 100%, 0 100%)';

const TV_PANEL_SHADOW_ACTIVE = '8px 8px 0 rgba(0, 0, 0, 0.58), 0 22px 54px rgba(0, 0, 0, 0.52)';

const TV_PANEL_SHADOW_IDLE = '5px 5px 0 rgba(0, 0, 0, 0.42)';

const ActiveSpeakingBadge: React.FC<{color?: string; label?: string}> = ({
  color = THEME.accent,
  label = '▶ 解説中',
}) => (
  <span
    style={{
      display: 'inline-block',
      background: color,
      color: '#080C16',
      fontSize: 18,
      fontWeight: 900,
      padding: '3px 14px',
      transform: 'skewX(-12deg)',
      border: '2px solid #080C16',
      boxShadow: '3px 3px 0 rgba(0, 0, 0, 0.72)',
      letterSpacing: '0.04em',
      marginLeft: 'auto',
    }}
  >
    <span style={{transform: 'skewX(12deg)', display: 'inline-block'}}>{label}</span>
  </span>
);

const SceneBox: React.FC<{
  children: React.ReactNode;
  cameraScale?: number;
}> = ({children, cameraScale = 1}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const enter = spring({frame, fps, config: {damping: 18, stiffness: 180}, durationInFrames: 18});
  const ty = interpolate(enter, [0, 1], [16, 0]);
  const settled = enter >= 0.999 && cameraScale === 1;
  return (
    <div
      style={{
        position: 'absolute',
        top: 80,
        left: 56,
        right: 56,
        bottom: 264,
        transform: settled ? 'none' : `translateY(${ty.toFixed(1)}px) scale(${cameraScale})`,
        transformOrigin: 'center center',
        opacity: interpolate(enter, [0, 1], [0, 1]),
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        fontFeatureSettings: '"palt" 1',
      }}
    >
      {children}
    </div>
  );
};

const CharacterIntroCard: React.FC<{
  profile: CharacterProfile;
  isLead: boolean;
  active: boolean;
  emotion?: string;
  gesture?: DialogueLine['gesture'];
  audioSrc?: string;
  elapsedInLine: number;
  audioFrames: number;
}> = ({profile, isLead, active, emotion, gesture, audioSrc, elapsedInLine, audioFrames}) => {
  const roleAccent = isLead ? THEME.accent : '#38BDF8';
  return (
    <div
      style={{
        position: 'relative',
        display: 'grid',
        gridTemplateColumns: '360px 1fr',
        alignItems: 'center',
        gap: 28,
        background: active ? THEME.bgCardElevated : THEME.bgCard,
        borderRight: `1.5px solid ${active ? roleAccent : THEME.border}`,
        borderBottom: `1.5px solid ${active ? roleAccent : THEME.border}`,
        borderLeft: `1.5px solid ${active ? roleAccent : THEME.border}`,
        borderTop: `5px solid ${roleAccent}`,
        borderRadius: 3,
        clipPath: TV_PANEL_CLIP,
        padding: '28px 34px 0 22px',
        height: 560,
        overflow: 'hidden',
        boxShadow: active ? TV_PANEL_SHADOW_ACTIVE : TV_PANEL_SHADOW_IDLE,
        transform: `scale(${active ? 1.015 : 0.985})`,
        opacity: active ? 1 : 0.72,
      }}
    >
      <div
        style={{
          height: '100%',
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            width: 440,
            height: 410,
            marginLeft: -40,
            marginRight: -40,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            pointerEvents: 'none',
            filter: active ? 'drop-shadow(0 12px 24px rgba(0, 0, 0, 0.6))' : 'brightness(0.84)',
          }}
        >
          <Live2DAvatar
            speakerRole={isLead ? 'lead' : 'junior'}
            emotion={active ? emotion : 'normal'}
            gesture={active ? (gesture ?? 'auto') : 'none'}
            isSpeaking={active}
            elapsedInLine={active ? elapsedInLine : -1}
            audioFrames={active ? audioFrames : 0}
            audioSrc={active ? audioSrc : undefined}
            width={440}
            height={410}
            bustFraction={0.42}
            fallbackSrc={staticFile(resolveCharacterAvatar(profile, active ? emotion : 'normal'))}
          />
        </div>
      </div>

      <div style={{display: 'flex', flexDirection: 'column', gap: 18, paddingBottom: 28}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap'}}>
          <span
            style={{
              background: isLead
                ? 'linear-gradient(180deg, #FFE66D 0%, #FFD60A 60%, #D97706 100%)'
                : 'linear-gradient(180deg, #7DD3FC 0%, #38BDF8 60%, #0284C7 100%)',
              color: '#080C16',
              fontSize: 23,
              fontWeight: 900,
              padding: '5px 20px',
              transform: 'skewX(-12deg)',
              border: '2px solid #080C16',
              boxShadow: '4px 4px 0 rgba(0, 0, 0, 0.65)',
            }}
          >
            <span style={{transform: 'skewX(12deg)', display: 'inline-block'}}>
              {profile.roleLabel}
            </span>
          </span>
          {profile.age ? (
            <span
              style={{
                background: '#0A1120',
                border: `1.5px solid ${roleAccent}88`,
                color: THEME.textPrimary,
                fontFamily: THEME.monoFamily,
                fontSize: 21,
                fontWeight: 800,
                padding: '5px 15px',
                transform: 'skewX(-12deg)',
              }}
            >
              <span style={{transform: 'skewX(12deg)', display: 'inline-block'}}>
                {profile.age}
              </span>
            </span>
          ) : null}
        </div>

        <div>
          <div style={{fontSize: 54, fontWeight: 800, color: THEME.textPrimary, lineHeight: 1.12}}>
            {profile.name}
          </div>
          {profile.reading ? (
            <div
              style={{
                fontSize: 22,
                fontWeight: 600,
                color: isLead ? THEME.accentText : '#7DD3FC',
                marginTop: 6,
                letterSpacing: '0.04em',
              }}
            >
              {profile.reading}
            </div>
          ) : null}
        </div>

        {profile.bio ? (
          <div
            style={{fontSize: 29, fontWeight: 500, color: THEME.textSecondary, lineHeight: 1.48}}
          >
            {profile.bio}
          </div>
        ) : null}

        {(profile.focusNote ?? profile.catchphrase) ? (
          <div
            style={{
              marginTop: 4,
              background: THEME.bgDeep,
              borderTop: `1px solid ${THEME.border}`,
              borderRight: `1px solid ${THEME.border}`,
              borderBottom: `1px solid ${THEME.border}`,
              borderLeft: `6px solid ${roleAccent}`,
              borderRadius: 2,
              padding: '14px 20px',
              fontSize: 26,
              fontWeight: 700,
              color: THEME.textPrimary,
              lineHeight: 1.35,
            }}
          >
            {profile.focusNote ?? profile.catchphrase}
          </div>
        ) : null}
      </div>
    </div>
  );
};

type SlideProps = {
  props: ToolVideoProps;
  narrationOffset: number;
  narrationFrames: number;
};

const IntroSlide: React.FC<SlideProps> = ({props, narrationOffset, narrationFrames}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {intro} = props.scenes;
  const {activeLine, elapsedInLine, cameraScale} = getActiveLineState(
    frame,
    intro.dialogue,
    narrationOffset,
    narrationFrames,
  );
  const speaking = activeLine?.speaker ?? 'lead';
  const activeAudioFrames = activeLine?.durationSec ? Math.round(activeLine.durationSec * fps) : 0;

  return (
    <AbsoluteFill>
      <OmniClipLayer
        videoSrc={intro.omniVideo}
        videoDurationSec={intro.omniVideoDurationSec}
        accent={resolveThemeAccent(props.meta.themePreset).accent}
        bgTint={resolveThemeAccent(props.meta.themePreset).bgTint}
        bgPattern={resolveThemeAccent(props.meta.themePreset).bgPattern}
        dimOpacity={0.62}
      />
      <SceneBox cameraScale={cameraScale}>
        {intro.title || intro.subtitle ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              marginBottom: 22,
            }}
          >
            <div
              style={{
                fontSize: 52,
                fontWeight: 800,
                color: THEME.textPrimary,
                letterSpacing: '-0.02em',
                textWrap: 'balance',
                overflowWrap: 'anywhere',
              }}
            >
              {intro.title}
            </div>
            <div style={{fontSize: 26, fontWeight: 600, color: THEME.textSecondary}}>
              {intro.subtitle}
            </div>
          </div>
        ) : null}

        <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 28}}>
          <CharacterIntroCard
            profile={props.characters.lead}
            isLead
            active={speaking === 'lead'}
            emotion={activeLine?.emotion}
            gesture={speaking === 'lead' ? activeLine?.gesture : 'none'}
            audioSrc={
              speaking === 'lead' && activeLine?.audioFile
                ? staticFile(activeLine.audioFile)
                : undefined
            }
            elapsedInLine={elapsedInLine}
            audioFrames={activeAudioFrames}
          />
          <CharacterIntroCard
            profile={props.characters.junior}
            isLead={false}
            active={speaking === 'junior'}
            emotion={activeLine?.emotion}
            gesture={speaking === 'junior' ? activeLine?.gesture : 'none'}
            audioSrc={
              speaking === 'junior' && activeLine?.audioFile
                ? staticFile(activeLine.audioFile)
                : undefined
            }
            elapsedInLine={elapsedInLine}
            audioFrames={activeAudioFrames}
          />
        </div>
      </SceneBox>
    </AbsoluteFill>
  );
};

const HookSlide: React.FC<SlideProps> = ({props, narrationOffset, narrationFrames}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {meta, scenes} = props;
  const {activeIndex, elapsedInLine, cameraScale} = getActiveLineState(
    frame,
    scenes.hook.dialogue,
    narrationOffset,
    narrationFrames,
  );

  const highlightsActive = activeIndex >= 1 || (scenes.hook.dialogue?.length ?? 0) <= 1;

  return (
    <AbsoluteFill>
      <OmniClipLayer
        videoSrc={scenes.hook.omniVideo}
        videoDurationSec={scenes.hook.omniVideoDurationSec}
        accent={resolveThemeAccent(props.meta.themePreset).accent}
        bgTint={resolveThemeAccent(props.meta.themePreset).bgTint}
        bgPattern={resolveThemeAccent(props.meta.themePreset).bgPattern}
        dimOpacity={0.58}
      />
      <SceneBox cameraScale={cameraScale}>
        <div style={{display: 'flex', gap: 14, marginBottom: 18, flexWrap: 'wrap'}}>
          <span
            style={{
              background: 'linear-gradient(180deg, #FFE66D 0%, #FFD60A 60%, #D97706 100%)',
              border: '2px solid #080C16',
              color: '#080C16',
              fontFamily: THEME.monoFamily,
              fontSize: 23,
              fontWeight: 900,
              padding: '5px 22px',
              transform: 'skewX(-12deg)',
              boxShadow: '4px 4px 0 rgba(0, 0, 0, 0.72)',
            }}
          >
            <span style={{transform: 'skewX(12deg)', display: 'inline-block'}}>
              {meta.category}
            </span>
          </span>
          {meta.isOss ? (
            <span
              style={{
                background: 'linear-gradient(180deg, #16302B 0%, #0D1E1B 100%)',
                border: `2px solid ${THEME.emerald}`,
                color: THEME.emeraldText,
                fontFamily: THEME.monoFamily,
                fontSize: 23,
                fontWeight: 900,
                padding: '5px 22px',
                transform: 'skewX(-12deg)',
                boxShadow: '4px 4px 0 rgba(0, 0, 0, 0.65)',
              }}
            >
              <span style={{transform: 'skewX(12deg)', display: 'inline-block'}}>
                OSS · {meta.startingPrice}
              </span>
            </span>
          ) : null}
        </div>
        <div
          style={{
            position: 'relative',
            display: 'inline-flex',
            alignItems: 'center',
            marginBottom: 16,
          }}
        >
          <MaskRevealText startFrame={2} durationFrames={12}>
            <div
              style={{
                fontSize: 96,
                fontWeight: 800,
                color: THEME.textPrimary,
                lineHeight: 1.18,
                letterSpacing: '-0.025em',
              }}
            >
              {meta.toolName}
              <span
                style={{
                  fontSize: 42,
                  color: THEME.accentText,
                  marginLeft: 22,
                  fontWeight: 700,
                  letterSpacing: '0',
                }}
              >
                （{meta.toolReading}）
              </span>
            </div>
          </MaskRevealText>
          <BurstAccent
            startFrame={10}
            durationFrames={15}
            size={76}
            style={{marginLeft: 10, marginTop: -24}}
          />
        </div>
        {scenes.hook.illustration ? (
          <>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1.15fr 0.85fr',
                gap: 28,
                alignItems: 'center',
              }}
            >
              <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
                <div
                  style={{
                    fontSize: 38,
                    fontWeight: 700,
                    color: THEME.textSecondary,
                    lineHeight: 1.32,
                    marginBottom: 4,
                  }}
                >
                  <BlurSplitText
                    text={scenes.hook.headline}
                    startFrame={4}
                    staggerFrames={0.8}
                    blurPx={8}
                    yOffset={10}
                  />
                </div>
                {(scenes.hook.highlights ?? []).slice(0, 3).map((h, i) => {
                  const pop =
                    activeIndex === 1
                      ? spring({
                          frame: Math.max(0, elapsedInLine - i * 6),
                          fps,
                          config: {damping: 14, stiffness: 220},
                          durationInFrames: 14,
                        })
                      : highlightsActive
                        ? 1
                        : 0;
                  const cardOpacity = highlightsActive ? interpolate(pop, [0, 1], [0.28, 1]) : 0.36;
                  const cardY = highlightsActive ? interpolate(pop, [0, 1], [14, 0]) : 6;
                  return (
                    <div
                      key={i}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 16,
                        background: highlightsActive ? THEME.bgCardElevated : THEME.bgCard,
                        borderTop: `1.5px solid ${highlightsActive ? THEME.accentBorder : THEME.border}`,
                        borderRight: `1.5px solid ${highlightsActive ? THEME.accentBorder : THEME.border}`,
                        borderBottom: `1.5px solid ${highlightsActive ? THEME.accentBorder : THEME.border}`,
                        borderLeft: `7px solid ${highlightsActive ? THEME.accent : THEME.borderStrong}`,
                        borderRadius: 2,
                        boxShadow: highlightsActive ? '5px 5px 0 rgba(0,0,0,0.52)' : 'none',
                        position: 'relative',
                        padding: '14px 20px',
                        opacity: cardOpacity,
                        transform: `translateY(${cardY}px)`,
                      }}
                    >
                      {highlightsActive && i === 0 ? (
                        <BorderBeam
                          borderRadius={2}
                          borderWidth={1.8}
                          durationFrames={96}
                          beamLength={22}
                          color={THEME.accent}
                          dual={false}
                          opacity={0.85}
                        />
                      ) : null}
                      <span
                        style={{
                          fontFamily: THEME.monoFamily,
                          fontSize: 18,
                          fontWeight: 800,
                          color: THEME.accentText,
                          flexShrink: 0,
                        }}
                      >
                        0{i + 1}
                      </span>
                      <div
                        style={{
                          fontSize: 27,
                          fontWeight: 700,
                          lineHeight: 1.3,
                          color: THEME.textPrimary,
                        }}
                      >
                        {h}
                      </div>
                    </div>
                  );
                })}
              </div>
              <IllustrationFrame
                src={scenes.hook.illustration}
                caption={scenes.hook.illustrationCaption}
                accentColor={THEME.accentBorder}
                height={scenes.hook.kpis && scenes.hook.kpis.length > 0 ? 310 : 370}
              />
            </div>
            {scenes.hook.kpis && scenes.hook.kpis.length > 0 ? (
              <>
                <KpiStrip items={scenes.hook.kpis} startFrame={10} />
                {scenes.hook.kpis.slice(0, 4).map((_, i) => (
                  <Sequence
                    key={`kpi-tick-${i}`}
                    from={10 + i * 6}
                    durationInFrames={getSeDurationFrames('tick')}
                  >
                    <Audio src={getSeSource('tick', props.audio.se)} volume={0.14} />
                  </Sequence>
                ))}
              </>
            ) : null}
          </>
        ) : (
          <>
            <div
              style={{
                fontSize: 42,
                fontWeight: 700,
                color: THEME.textSecondary,
                lineHeight: 1.34,
                maxWidth: 1680,
                marginBottom: 32,
              }}
            >
              <BlurSplitText
                text={scenes.hook.headline}
                startFrame={4}
                staggerFrames={0.8}
                blurPx={8}
                yOffset={10}
              />
            </div>
            <div style={{display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 22}}>
              {(scenes.hook.highlights ?? []).slice(0, 3).map((h, i) => {
                const hookProgress = Math.min(
                  0.999,
                  Math.max(0, frame / Math.max(1, narrationFrames)),
                );
                const activeKeyIdx = Math.min(2, Math.floor(hookProgress * 3));
                const isSpotlight = i === activeKeyIdx;
                const pop =
                  activeIndex === 1
                    ? spring({
                        frame: Math.max(0, elapsedInLine - i * 6),
                        fps,
                        config: {damping: 14, stiffness: 220},
                        durationInFrames: 14,
                      })
                    : highlightsActive
                      ? 1
                      : 0;
                const cardOpacity = isSpotlight
                  ? 1
                  : highlightsActive
                    ? interpolate(pop, [0, 1], [0.35, 0.72])
                    : 0.45;
                const cardScale = isSpotlight ? 1.02 : 0.985;

                return (
                  <div
                    key={i}
                    style={{
                      background: isSpotlight ? THEME.bgCardElevated : THEME.bgCard,
                      borderRight: `2px solid ${isSpotlight ? THEME.accent : THEME.border}`,
                      borderBottom: `2px solid ${isSpotlight ? THEME.accent : THEME.border}`,
                      borderLeft: `2px solid ${isSpotlight ? THEME.accent : THEME.border}`,
                      borderTop: `6px solid ${isSpotlight ? THEME.accent : THEME.borderStrong}`,
                      borderRadius: 3,
                      clipPath: TV_PANEL_CLIP,
                      boxShadow: isSpotlight ? TV_PANEL_SHADOW_ACTIVE : TV_PANEL_SHADOW_IDLE,
                      padding: '22px 26px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                      opacity: cardOpacity,
                      transform: `scale(${cardScale})`,
                    }}
                  >
                    <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
                      <span
                        style={{
                          fontFamily: THEME.monoFamily,
                          fontSize: 23,
                          fontWeight: 900,
                          color: isSpotlight ? THEME.accent : THEME.accentText,
                          letterSpacing: '0.08em',
                        }}
                      >
                        KEY 0{i + 1}
                      </span>
                      {isSpotlight ? (
                        <ActiveSpeakingBadge color={THEME.accent} label="▶ 注目" />
                      ) : null}
                    </div>
                    <div
                      style={{
                        fontSize: 32,
                        fontWeight: 700,
                        lineHeight: 1.34,
                        color: THEME.textPrimary,
                      }}
                    >
                      {h}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </SceneBox>
    </AbsoluteFill>
  );
};

const ProblemSlide: React.FC<SlideProps> = ({props, narrationOffset, narrationFrames}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {problem} = props.scenes;
  const {activeIndex, elapsedInLine, lineDurationFrames, activeLine, cameraScale} =
    getActiveLineState(frame, problem.dialogue, narrationOffset, narrationFrames);
  const lineProgress = Math.min(
    0.999,
    Math.max(0, elapsedInLine / Math.max(1, lineDurationFrames)),
  );
  const painList = (problem.painPoints ?? []).slice(0, 3);
  const solList = (problem.solutionSteps ?? []).slice(0, 4);
  const activePainIdx = Math.min(
    Math.max(0, painList.length - 1),
    Math.floor(lineProgress * Math.max(1, painList.length)),
  );
  const activeSolIdx = Math.min(
    Math.max(0, solList.length - 1),
    Math.floor(lineProgress * Math.max(1, solList.length)),
  );

  // NG Coral -> OK Emerald progressive reveal (supports explicit line.focus)
  const lines = problem.dialogue ?? [];
  const firstSolutionIdx = lines.findIndex(
    (l) => l.focus === 'solution' || l.focus === 'right' || l.focus === 'both',
  );
  const explicitPain = activeLine?.focus === 'pain' || activeLine?.focus === 'left';
  const explicitSolution =
    activeLine?.focus === 'solution' ||
    activeLine?.focus === 'right' ||
    activeLine?.focus === 'both';
  const revealThreshold = firstSolutionIdx >= 0 ? firstSolutionIdx : 2;
  const showSolution = explicitPain
    ? false
    : explicitSolution || activeIndex >= revealThreshold || lines.length <= 1;
  const solEnter =
    activeIndex === revealThreshold
      ? spring({
          frame: elapsedInLine,
          fps,
          config: {damping: 15, stiffness: 210},
          durationInFrames: 16,
        })
      : showSolution
        ? 1
        : 0;

  const ngOpacity = showSolution ? 0.56 : 1;
  const ngScale = showSolution ? 0.985 : 1.015;
  const okOpacity = showSolution ? interpolate(solEnter, [0, 1], [0.24, 1]) : 0.24;
  const okBlur = showSolution ? interpolate(solEnter, [0, 1], [4, 0]) : 4;
  const okTranslateX = showSolution ? interpolate(solEnter, [0, 1], [44, 0]) : 0;
  const okScale = showSolution ? interpolate(solEnter, [0, 1], [0.975, 1.015]) : 0.975;

  return (
    <AbsoluteFill>
      <OmniClipLayer
        accent={showSolution ? THEME.emerald : THEME.rose}
        bgTint={resolveThemeAccent(props.meta.themePreset).bgTint}
        bgPattern={resolveThemeAccent(props.meta.themePreset).bgPattern}
        dimOpacity={0.76}
      />
      <SceneBox cameraScale={cameraScale}>
        <div
          style={{
            fontSize: 54,
            fontWeight: 800,
            color: THEME.textPrimary,
            letterSpacing: '-0.02em',
            marginBottom: 24,
            textWrap: 'balance',
            overflowWrap: 'anywhere',
          }}
        >
          {problem.title}
        </div>

        {problem.splitComparison ? (
          <AnimatedSplitComparison
            spec={problem.splitComparison}
            activeFocus={activeLine?.focus}
            startFrame={4}
          />
        ) : (
          /* Weighted 43% / 57% Asymmetric Split matching Stitch Slide 1 */
          <div style={{display: 'grid', gridTemplateColumns: '0.88fr 1.12fr', gap: 28}}>
            {/* Left Panel: NG (Charcoal Surface + Thin Coral Top Bar) */}
            <div
              style={{
                background: THEME.bgCard,
                borderRight: `1.5px solid ${showSolution ? THEME.border : 'rgba(251, 113, 133, 0.55)'}`,
                borderBottom: `1.5px solid ${showSolution ? THEME.border : 'rgba(251, 113, 133, 0.55)'}`,
                borderLeft: `1.5px solid ${showSolution ? THEME.border : 'rgba(251, 113, 133, 0.55)'}`,
                borderTop: `6px solid ${THEME.rose}`,
                borderRadius: 3,
                clipPath: TV_PANEL_CLIP,
                padding: '26px 30px',
                opacity: ngOpacity,
                transform: `scale(${ngScale})`,
                boxShadow: showSolution ? TV_PANEL_SHADOW_IDLE : TV_PANEL_SHADOW_ACTIVE,
              }}
            >
              <div style={{display: 'flex', alignItems: 'center', gap: 12, marginBottom: 22}}>
                <span
                  style={{
                    display: 'inline-block',
                    background: 'linear-gradient(180deg, #FDA4AF 0%, #FB7185 58%, #E11D48 100%)',
                    border: '2px solid #080C16',
                    color: '#1A060B',
                    fontFamily: THEME.monoFamily,
                    fontSize: 22,
                    fontWeight: 900,
                    padding: '5px 18px',
                    transform: 'skewX(-12deg)',
                    boxShadow: '4px 4px 0 rgba(0, 0, 0, 0.65)',
                    letterSpacing: '0.04em',
                  }}
                >
                  <span style={{transform: 'skewX(12deg)', display: 'inline-block'}}>
                    {problem.ngLabel ?? 'NG · 従来の課題'}
                  </span>
                </span>
                {!showSolution ? <ActiveSpeakingBadge color={THEME.rose} /> : null}
              </div>
              <div style={{display: 'flex', flexDirection: 'column', gap: 14}}>
                {painList.map((p, i) => {
                  const isSpot = !showSolution && i === activePainIdx;
                  return (
                    <div
                      key={i}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 16,
                        fontSize: 31,
                        fontWeight: 700,
                        color: THEME.textPrimary,
                        lineHeight: 1.36,
                        background: isSpot ? 'rgba(251, 113, 133, 0.12)' : 'transparent',
                        borderTop: `1px solid ${isSpot ? 'rgba(251, 113, 133, 0.38)' : 'transparent'}`,
                        borderRight: `1px solid ${isSpot ? 'rgba(251, 113, 133, 0.38)' : 'transparent'}`,
                        borderBottom: `1px solid ${isSpot ? 'rgba(251, 113, 133, 0.38)' : 'transparent'}`,
                        borderLeft: `4px solid ${isSpot ? THEME.rose : 'transparent'}`,
                        borderRadius: 6,
                        padding: '8px 12px',
                        opacity: !showSolution && !isSpot ? 0.56 : 1,
                        transform: isSpot ? 'translateX(4px)' : 'none',
                      }}
                    >
                      <span
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 999,
                          background: THEME.roseSoft,
                          color: THEME.rose,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 22,
                          fontWeight: 800,
                          flexShrink: 0,
                          marginTop: 2,
                        }}
                      >
                        <CrossIcon size={16} color={THEME.rose} strokeWidth={3.2} />
                      </span>
                      <span>{p}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right Panel: OK (Elevated Slate + Thin Emerald Top Bar + Amber 01-04 Badges) */}
            <div
              style={{
                background: showSolution ? THEME.bgCardElevated : THEME.bgCard,
                borderRight: `1.5px solid ${showSolution ? 'rgba(52, 211, 153, 0.5)' : THEME.border}`,
                borderBottom: `1.5px solid ${showSolution ? 'rgba(52, 211, 153, 0.5)' : THEME.border}`,
                borderLeft: `1.5px solid ${showSolution ? 'rgba(52, 211, 153, 0.5)' : THEME.border}`,
                borderTop: `6px solid ${THEME.emerald}`,
                borderRadius: 3,
                clipPath: TV_PANEL_CLIP,
                padding: '26px 30px',
                opacity: okOpacity,
                filter: okBlur > 0.1 ? 'grayscale(0.35) brightness(0.75)' : 'none',
                transform: `translateX(${okTranslateX}px) scale(${okScale})`,
                boxShadow: showSolution ? TV_PANEL_SHADOW_ACTIVE : TV_PANEL_SHADOW_IDLE,
              }}
            >
              <div style={{display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20}}>
                <span
                  style={{
                    display: 'inline-block',
                    background: 'linear-gradient(180deg, #6EE7B7 0%, #34D399 58%, #059669 100%)',
                    border: '2px solid #080C16',
                    color: '#051510',
                    fontFamily: THEME.monoFamily,
                    fontSize: 22,
                    fontWeight: 900,
                    padding: '5px 18px',
                    transform: 'skewX(-12deg)',
                    boxShadow: '4px 4px 0 rgba(0, 0, 0, 0.65)',
                    letterSpacing: '0.04em',
                  }}
                >
                  <span style={{transform: 'skewX(12deg)', display: 'inline-block'}}>
                    OK · {props.meta.toolName} のアプローチ
                  </span>
                </span>
                {showSolution ? <ActiveSpeakingBadge color={THEME.emerald} /> : null}
              </div>
              {problem.flowDiagram ? (
                <AnimatedFlowDiagram
                  spec={problem.flowDiagram}
                  direction="vertical"
                  activeLineIndex={activeIndex}
                  startFrame={showSolution ? 4 : 9999}
                  compact
                />
              ) : (
                <div style={{display: 'flex', flexDirection: 'column', gap: 14}}>
                  {solList.map((s, i) => {
                    const isSpot = showSolution && i === activeSolIdx;
                    return (
                      <div
                        key={i}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 16,
                          background: isSpot
                            ? 'rgba(52, 211, 153, 0.14)'
                            : 'rgba(10, 16, 30, 0.72)',
                          borderTop: `1px solid ${isSpot ? 'rgba(52, 211, 153, 0.55)' : THEME.border}`,
                          borderRight: `1px solid ${isSpot ? 'rgba(52, 211, 153, 0.55)' : THEME.border}`,
                          borderBottom: `1px solid ${isSpot ? 'rgba(52, 211, 153, 0.55)' : THEME.border}`,
                          borderLeft: `6px solid ${isSpot ? THEME.emerald : THEME.accent}`,
                          borderRadius: 2,
                          padding: '12px 18px',
                          opacity: showSolution && !isSpot ? 0.62 : 1,
                          transform: isSpot ? 'scale(1.015)' : 'none',
                        }}
                      >
                        <span
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: 10,
                            background: isSpot ? THEME.emeraldSoft : THEME.accentSoft,
                            border: `1.5px solid ${isSpot ? THEME.emerald : THEME.accentBorder}`,
                            color: isSpot ? THEME.emerald : THEME.accentText,
                            fontFamily: THEME.monoFamily,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 22,
                            fontWeight: 800,
                            flexShrink: 0,
                          }}
                        >
                          0{i + 1}
                        </span>
                        <span
                          style={{
                            fontSize: 30,
                            fontWeight: 700,
                            color: THEME.textPrimary,
                            lineHeight: 1.3,
                          }}
                        >
                          {s}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </SceneBox>
    </AbsoluteFill>
  );
};

const FeaturesSlide: React.FC<SlideProps> = ({props, narrationOffset, narrationFrames}) => {
  const frame = useCurrentFrame();
  const {features} = props.scenes;
  const palette = resolveThemeAccent(props.meta.themePreset);
  const {activeIndex, lineStartFrame, lineDurationFrames, elapsedInLine, activeLine, cameraScale} =
    getActiveLineState(frame, features.dialogue, narrationOffset, narrationFrames);

  // Asymmetric 2-Column Bento Grid (supports explicit line.focus)
  const totalLines = features.dialogue?.length ?? 0;
  const featFocus = activeLine?.focus;
  const isCardFocused = (i: number) => {
    if (featFocus === 'architecture') return false;
    if (featFocus === 'both') return true;
    if (featFocus === 'uispotlight')
      return i === Math.min(activeIndex, Math.max(0, (features.items?.length ?? 1) - 1));
    if (featFocus === 'feature-0' || featFocus === 'left') return i === 0;
    if (featFocus === 'feature-1') return i === 1;
    if (featFocus === 'feature-2' || featFocus === 'right') return i === 2;
    if (featFocus === 'features-0-1') return i === 0 || i === 1;
    if (totalLines <= 1) return true;
    if (activeIndex <= 1) return i === 0 || i === 1;
    return i === 2;
  };

  const items = (features.items ?? []).slice(0, 3);
  const first = items[0];
  const rest = items.slice(1);

  return (
    <AbsoluteFill>
      <OmniClipLayer
        accent={palette.accent}
        bgTint={palette.bgTint}
        bgPattern={palette.bgPattern}
        dimOpacity={0.78}
      />
      <SceneBox cameraScale={cameraScale}>
        <div
          style={{
            fontSize: 54,
            fontWeight: 800,
            color: THEME.textPrimary,
            letterSpacing: '-0.02em',
            marginBottom: 22,
            textWrap: 'balance',
            overflowWrap: 'anywhere',
          }}
        >
          {features.title}
        </div>

        {activeLine?.focus === 'videoshowcase' && features.videoShowcase ? (
          <VideoShowcaseCard
            spec={features.videoShowcase}
            activeLineIndex={activeIndex}
            startFrame={4}
          />
        ) : activeLine?.focus === 'compare3d' && features.comparisonStage3D ? (
          <ComparisonStage3D
            spec={features.comparisonStage3D}
            activeLineIndex={activeIndex}
            startFrame={0}
          />
        ) : activeLine?.focus === 'arch3d' && features.architectureStack3D ? (
          <ArchitectureStack3D
            spec={features.architectureStack3D}
            activeLineIndex={activeIndex}
            startFrame={0}
          />
        ) : activeLine?.focus === 'radar3d' && features.securityRadar3D ? (
          <SecurityRadar3D
            spec={features.securityRadar3D}
            activeLineIndex={activeIndex}
            startFrame={0}
          />
        ) : activeLine?.focus === 'cloth3d' && features.deformableCloth3D ? (
          <DeformableCloth3DStage
            spec={features.deformableCloth3D}
            activeLineIndex={activeIndex}
            startFrame={0}
          />
        ) : activeLine?.focus === 'audio3d' && features.audioWave3D ? (
          <AudioWave3DStage
            spec={features.audioWave3D}
            activeLineIndex={activeIndex}
            lineProgress={Math.max(0, Math.min(1, elapsedInLine / Math.max(1, lineDurationFrames)))}
            startFrame={4}
          />
        ) : activeLine?.focus === 'mesh3d' && features.meshPipeline3D ? (
          <MeshPipeline3DViewport
            spec={features.meshPipeline3D}
            activeLineIndex={activeIndex}
            startFrame={4}
          />
        ) : activeLine?.focus === 'remotedesktop' && features.remoteDesktopDemo ? (
          <AnimatedRemoteDesktopDemo spec={features.remoteDesktopDemo} startFrame={4} />
        ) : activeLine?.focus === 'diffreview' && features.diffReview ? (
          <AnimatedDiffReview spec={features.diffReview} startFrame={4} />
        ) : activeLine?.focus === 'frameseek' && features.frameSeekDiagram ? (
          <AnimatedFrameSeekDiagram spec={features.frameSeekDiagram} startFrame={4} />
        ) : activeLine?.focus === 'architecture' && features.layeredArchitecture ? (
          <AnimatedArchitectureDiagram
            spec={features.layeredArchitecture}
            activeLineIndex={activeIndex}
            startFrame={4}
          />
        ) : features.uiSpotlight || features.codePreview ? (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '0.88fr 1.12fr',
              gap: 24,
              alignItems: 'stretch',
            }}
          >
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
                justifyContent: 'space-between',
              }}
            >
              {items.slice(0, 3).map((item, i) => {
                const focused = isCardFocused(i);
                return (
                  <div
                    key={i}
                    style={{
                      position: 'relative',
                      overflow: 'hidden',
                      flex: 1,
                      background: focused ? palette.surfaceElevated : palette.surfaceCard,
                      borderTop: `2px solid ${focused ? palette.accent : THEME.border}`,
                      borderRight: `2px solid ${focused ? palette.accent : THEME.border}`,
                      borderBottom: `2px solid ${focused ? palette.accent : THEME.border}`,
                      borderLeft: `6px solid ${focused ? palette.accent : THEME.borderStrong}`,
                      borderRadius: 3,
                      clipPath: TV_PANEL_CLIP,
                      padding: '16px 20px',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'center',
                      gap: 6,
                      opacity: focused ? 1 : 0.42,
                      transform: `scale(${focused ? 1.015 : 0.985})`,
                      boxShadow: focused
                        ? `inset 0 1px 0 rgba(255, 255, 255, 0.16), inset 0 0 0 1px ${palette.focusRing}, 0 16px 38px rgba(0, 0, 0, 0.48)`
                        : 'none',
                    }}
                  >
                    <ShineSweep active={focused} triggerFrame={lineStartFrame} />
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <span
                        style={{
                          alignSelf: 'flex-start',
                          background: focused ? palette.accentSoft : THEME.bgDeep,
                          border: `1px solid ${focused ? palette.accentBorder : THEME.border}`,
                          color: focused ? palette.accentText : THEME.textSecondary,
                          fontFamily: THEME.monoFamily,
                          fontSize: 15,
                          fontWeight: 700,
                          padding: '2px 10px',
                          borderRadius: 7,
                          letterSpacing: '0.06em',
                        }}
                      >
                        {focused ? `● FEATURE 0${i + 1}` : `FEATURE 0${i + 1}`}
                      </span>
                      <span
                        aria-hidden="true"
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: 999,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          background: focused ? palette.accent : 'transparent',
                          border: `2px solid ${focused ? palette.accent : THEME.borderStrong}`,
                          boxShadow: focused ? `0 0 0 3px ${palette.focusRing}` : 'none',
                          flexShrink: 0,
                        }}
                      >
                        {focused ? (
                          <svg width={13} height={13} viewBox="0 0 14 14" fill="none">
                            <path
                              d="M2.8 7.2L5.8 10.2L11.4 4.2"
                              stroke="#080C16"
                              strokeWidth="2.4"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        ) : null}
                      </span>
                    </div>
                    <div
                      style={{
                        color: THEME.textPrimary,
                        fontSize: 27,
                        fontWeight: 800,
                        lineHeight: 1.24,
                      }}
                    >
                      {item.title}
                    </div>
                    <div
                      style={{
                        color: THEME.textSecondary,
                        fontSize: 20,
                        fontWeight: 500,
                        lineHeight: 1.35,
                      }}
                    >
                      {item.summary}
                    </div>
                  </div>
                );
              })}
            </div>
            {activeLine?.focus === 'architecture' && features.architectureDiagram ? (
              <div style={{display: 'flex', alignItems: 'center', height: 468}}>
                <AnimatedFlowDiagram
                  spec={features.architectureDiagram}
                  direction="vertical"
                  activeLineIndex={activeIndex}
                  startFrame={4}
                  compact
                />
              </div>
            ) : features.codePreview ? (
              <CodePreviewCard spec={features.codePreview} height={468} startFrame={4} />
            ) : features.uiSpotlight ? (
              <UiSpotlightFrame
                spec={features.uiSpotlight}
                activeLineIndex={activeIndex}
                height={510}
                startFrame={4}
              />
            ) : null}
          </div>
        ) : features.layeredArchitecture ? (
          <AnimatedArchitectureDiagram
            spec={features.layeredArchitecture}
            activeLineIndex={activeIndex}
            startFrame={4}
          />
        ) : features.architectureDiagram ? (
          <div style={{display: 'flex', flexDirection: 'column', gap: 18}}>
            <div style={{display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 18}}>
              {items.map((item, i) => {
                const focused = isCardFocused(i);
                return (
                  <div
                    key={i}
                    style={{
                      position: 'relative',
                      overflow: 'hidden',
                      background: focused ? THEME.bgCardElevated : THEME.bgCard,
                      borderRight: `2px solid ${focused ? THEME.accent : THEME.border}`,
                      borderBottom: `2px solid ${focused ? THEME.accent : THEME.border}`,
                      borderLeft: `2px solid ${focused ? THEME.accent : THEME.border}`,
                      borderTop: `5px solid ${focused ? THEME.accent : THEME.borderStrong}`,
                      borderRadius: 3,
                      clipPath: TV_PANEL_CLIP,
                      padding: '18px 22px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                      opacity: focused ? 1 : 0.45,
                      transform: `scale(${focused ? 1.015 : 0.985})`,
                      boxShadow: focused ? '0 16px 38px rgba(0, 0, 0, 0.46)' : 'none',
                    }}
                  >
                    <ShineSweep active={focused} triggerFrame={lineStartFrame} />
                    <span
                      style={{
                        display: 'inline-flex',
                        alignSelf: 'flex-start',
                        alignItems: 'center',
                        gap: 6,
                        background: focused ? THEME.accentSoft : THEME.bgDeep,
                        border: `1px solid ${focused ? THEME.accentBorder : THEME.border}`,
                        color: focused ? THEME.accentText : THEME.textSecondary,
                        fontFamily: THEME.monoFamily,
                        fontSize: 16,
                        fontWeight: 700,
                        padding: '3px 11px',
                        borderRadius: 7,
                        letterSpacing: '0.06em',
                      }}
                    >
                      {focused ? `● FEATURE 0${i + 1}` : `FEATURE 0${i + 1}`}
                    </span>
                    <div
                      style={{
                        color: THEME.textPrimary,
                        fontSize: 28,
                        fontWeight: 800,
                        lineHeight: 1.24,
                      }}
                    >
                      {item.title}
                    </div>
                    <div
                      style={{
                        color: THEME.textSecondary,
                        fontSize: 21,
                        fontWeight: 500,
                        lineHeight: 1.38,
                      }}
                    >
                      {item.summary}
                    </div>
                  </div>
                );
              })}
            </div>
            <AnimatedFlowDiagram
              spec={features.architectureDiagram}
              direction="horizontal"
              activeLineIndex={activeIndex}
              startFrame={6}
            />
          </div>
        ) : (
          /* Asymmetric 2-Column Bento Grid (48% Tall Featured Left + 52% Stacked Right) */
          <div style={{display: 'grid', gridTemplateColumns: '0.96fr 1.04fr', gap: 24}}>
            {/* Left Tall Featured Card (Feature 01 + Architecture Note Schematic) */}
            {first ? (
              <div
                style={{
                  position: 'relative',
                  overflow: 'hidden',
                  background: isCardFocused(0) ? THEME.bgCardElevated : THEME.bgCard,
                  borderRight: `2px solid ${isCardFocused(0) ? THEME.accent : THEME.border}`,
                  borderBottom: `2px solid ${isCardFocused(0) ? THEME.accent : THEME.border}`,
                  borderLeft: `2px solid ${isCardFocused(0) ? THEME.accent : THEME.border}`,
                  borderTop: `6px solid ${isCardFocused(0) ? THEME.accent : THEME.borderStrong}`,
                  borderRadius: 3,
                  clipPath: TV_PANEL_CLIP,
                  padding: '26px 30px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 18,
                  opacity: isCardFocused(0) ? 1 : 0.44,
                  transform: `scale(${isCardFocused(0) ? 1.015 : 0.98})`,
                  boxShadow: isCardFocused(0) ? '0 22px 54px rgba(0, 0, 0, 0.5)' : 'none',
                }}
              >
                <ShineSweep active={isCardFocused(0)} triggerFrame={lineStartFrame} />
                <div style={{display: 'flex', flexDirection: 'column', gap: 14}}>
                  <div
                    style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}
                  >
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        background: isCardFocused(0) ? THEME.accentSoft : THEME.bgDeep,
                        border: `1px solid ${isCardFocused(0) ? THEME.accentBorder : THEME.border}`,
                        color: isCardFocused(0) ? THEME.accentText : THEME.textSecondary,
                        fontFamily: THEME.monoFamily,
                        fontSize: 20,
                        fontWeight: 700,
                        padding: '5px 14px',
                        borderRadius: 8,
                        letterSpacing: '0.06em',
                      }}
                    >
                      {isCardFocused(0) ? '● FEATURE 01 · ACTIVE' : 'FEATURE 01'}
                    </span>
                  </div>
                  <div
                    style={{
                      color: THEME.textPrimary,
                      fontSize: 40,
                      fontWeight: 800,
                      lineHeight: 1.24,
                    }}
                  >
                    {first.title}
                  </div>
                  <div
                    style={{
                      color: THEME.textSecondary,
                      fontSize: 30,
                      fontWeight: 500,
                      lineHeight: 1.44,
                    }}
                  >
                    {first.summary}
                  </div>
                </div>

                {/* Inset Architecture Note Schematic Box */}
                <div
                  style={{
                    background: THEME.bgDeep,
                    border: `1px solid ${THEME.border}`,
                    borderRadius: 12,
                    padding: '16px 20px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div
                    style={{
                      fontFamily: THEME.monoFamily,
                      fontSize: 18,
                      fontWeight: 700,
                      color: THEME.accentText,
                      letterSpacing: '0.08em',
                    }}
                  >
                    ARCHITECTURE NOTE
                  </div>
                  <div
                    style={{
                      fontSize: 25,
                      fontWeight: 600,
                      lineHeight: 1.38,
                      color: THEME.textPrimary,
                    }}
                  >
                    {features.architectureNote}
                  </div>
                </div>
              </div>
            ) : null}

            {/* Right Stacked Cards (Feature 02 & Feature 03) */}
            <div style={{display: 'flex', flexDirection: 'column', gap: 22}}>
              {rest.map((item, idx) => {
                const i = idx + 1;
                const focused = isCardFocused(i);
                return (
                  <div
                    key={i}
                    style={{
                      position: 'relative',
                      overflow: 'hidden',
                      flex: 1,
                      background: focused ? THEME.bgCardElevated : THEME.bgCard,
                      borderRight: `2px solid ${focused ? THEME.accent : THEME.border}`,
                      borderBottom: `2px solid ${focused ? THEME.accent : THEME.border}`,
                      borderLeft: `2px solid ${focused ? THEME.accent : THEME.border}`,
                      borderTop: `5px solid ${focused ? THEME.accent : THEME.borderStrong}`,
                      borderRadius: 3,
                      clipPath: TV_PANEL_CLIP,
                      padding: '24px 28px',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'center',
                      gap: 10,
                      opacity: focused ? 1 : 0.44,
                      transform: `scale(${focused ? 1.015 : 0.98})`,
                      boxShadow: focused ? '0 20px 48px rgba(0, 0, 0, 0.48)' : 'none',
                    }}
                  >
                    <ShineSweep active={focused} triggerFrame={lineStartFrame} />
                    <div>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 8,
                          background: focused ? THEME.accentSoft : THEME.bgDeep,
                          border: `1px solid ${focused ? THEME.accentBorder : THEME.border}`,
                          color: focused ? THEME.accentText : THEME.textSecondary,
                          fontFamily: THEME.monoFamily,
                          fontSize: 19,
                          fontWeight: 700,
                          padding: '4px 14px',
                          borderRadius: 8,
                          letterSpacing: '0.06em',
                        }}
                      >
                        {focused ? `● FEATURE 0${i + 1} · ACTIVE` : `FEATURE 0${i + 1}`}
                      </span>
                    </div>
                    <div
                      style={{
                        color: THEME.textPrimary,
                        fontSize: 36,
                        fontWeight: 800,
                        lineHeight: 1.24,
                      }}
                    >
                      {item.title}
                    </div>
                    <div
                      style={{
                        color: THEME.textSecondary,
                        fontSize: 28,
                        fontWeight: 500,
                        lineHeight: 1.4,
                      }}
                    >
                      {item.summary}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </SceneBox>
    </AbsoluteFill>
  );
};

const QuickstartSlide: React.FC<SlideProps> = ({props, narrationOffset, narrationFrames}) => {
  const frame = useCurrentFrame();
  const {quickstart} = props.scenes;
  const {activeIndex, activeLine, cameraScale} = getActiveLineState(
    frame,
    quickstart.dialogue,
    narrationOffset,
    narrationFrames,
  );

  // Supports explicit line.focus ("prerequisites"|"left" vs "commands"|"right" vs "both")
  const qsFocus = activeLine?.focus;
  const focusLeft = qsFocus ? qsFocus === 'prerequisites' || qsFocus === 'left' : activeIndex === 1;
  const focusRight = qsFocus ? qsFocus === 'commands' || qsFocus === 'right' : activeIndex >= 2;

  return (
    <AbsoluteFill>
      <OmniClipLayer
        accent={resolveThemeAccent(props.meta.themePreset).accent}
        bgTint={resolveThemeAccent(props.meta.themePreset).bgTint}
        bgPattern={resolveThemeAccent(props.meta.themePreset).bgPattern}
        dimOpacity={0.78}
      />
      <SceneBox cameraScale={cameraScale}>
        <div
          style={{
            fontSize: 54,
            fontWeight: 800,
            color: THEME.textPrimary,
            letterSpacing: '-0.02em',
            marginBottom: 22,
            textWrap: 'balance',
            overflowWrap: 'anywhere',
          }}
        >
          {quickstart.title}
        </div>
        <div style={{display: 'grid', gridTemplateColumns: '0.82fr 1.18fr', gap: 28}}>
          {/* Left: Prerequisites Card */}
          <div
            style={{
              background: focusLeft ? THEME.bgCardElevated : THEME.bgCard,
              borderRight: `1.5px solid ${focusLeft ? THEME.emerald : THEME.border}`,
              borderBottom: `1.5px solid ${focusLeft ? THEME.emerald : THEME.border}`,
              borderLeft: `1.5px solid ${focusLeft ? THEME.emerald : THEME.border}`,
              borderTop: `6px solid ${THEME.emerald}`,
              borderRadius: 3,
              clipPath: TV_PANEL_CLIP,
              padding: '26px 28px',
              opacity: focusRight ? 0.52 : 1,
              transform: `scale(${focusLeft ? 1.02 : focusRight ? 0.985 : 1})`,
              boxShadow: focusLeft ? '0 20px 48px rgba(0, 0, 0, 0.48)' : 'none',
            }}
          >
            <div style={{display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18}}>
              <span
                style={{
                  display: 'inline-block',
                  background: 'linear-gradient(180deg, #6EE7B7 0%, #34D399 58%, #059669 100%)',
                  border: '2px solid #080C16',
                  color: '#051510',
                  fontFamily: THEME.monoFamily,
                  fontSize: 20,
                  fontWeight: 900,
                  padding: '4px 16px',
                  transform: 'skewX(-12deg)',
                }}
              >
                <span style={{transform: 'skewX(12deg)', display: 'inline-block'}}>
                  PREREQUISITES · 前提条件
                </span>
              </span>
              {focusLeft ? <ActiveSpeakingBadge color={THEME.emerald} /> : null}
            </div>
            <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
              {(quickstart.prerequisites ?? []).slice(0, 4).map((p, i) => (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 12,
                    fontSize: 33,
                    fontWeight: 700,
                    color: THEME.textPrimary,
                    lineHeight: 1.32,
                  }}
                >
                  <CheckIcon
                    size={22}
                    color={THEME.emerald}
                    strokeWidth={3.2}
                    style={{marginTop: 5}}
                  />
                  <span>{p}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right: GUI Setup Steps (+ optional Illustration) OR Custom Illustration OR Terminal Window */}
          {quickstart.steps && quickstart.steps.length > 0 ? (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
                opacity: focusLeft ? 0.52 : 1,
                transform: `scale(${focusRight ? 1.015 : 0.99})`,
              }}
            >
              {quickstart.illustration ? (
                <IllustrationFrame
                  src={quickstart.illustration}
                  caption={quickstart.illustrationCaption}
                  accentColor={focusRight ? THEME.accent : THEME.borderStrong}
                  height={210}
                  fit="cover"
                />
              ) : null}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 12,
                  flex: 1,
                }}
              >
                {quickstart.steps.slice(0, 4).map((st, idx) => (
                  <div
                    key={idx}
                    style={{
                      background: focusRight ? THEME.bgCardElevated : THEME.bgCard,
                      border: `1.5px solid ${focusRight ? THEME.accentBorder : THEME.border}`,
                      borderRadius: 14,
                      padding: '14px 18px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                      justifyContent: 'center',
                    }}
                  >
                    <span
                      style={{
                        alignSelf: 'flex-start',
                        background: THEME.accentSoft,
                        border: `1px solid ${THEME.accentBorder}`,
                        color: THEME.accentText,
                        fontFamily: THEME.monoFamily,
                        fontSize: 15,
                        fontWeight: 700,
                        padding: '2px 9px',
                        borderRadius: 6,
                      }}
                    >
                      STEP 0{idx + 1}
                    </span>
                    <div
                      style={{
                        color: THEME.textPrimary,
                        fontSize: 23,
                        fontWeight: 800,
                        lineHeight: 1.25,
                      }}
                    >
                      {st.title}
                    </div>
                    {st.detail ? (
                      <div
                        style={{
                          color: THEME.textSecondary,
                          fontSize: 18,
                          fontWeight: 500,
                          lineHeight: 1.32,
                        }}
                      >
                        {st.detail}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
              {quickstart.note ? (
                <div
                  style={{
                    background: THEME.bgCardElevated,
                    border: `1.5px solid ${THEME.accentBorder}`,
                    borderRadius: 12,
                    padding: '10px 16px',
                    fontSize: 20,
                    fontWeight: 700,
                    color: THEME.textPrimary,
                    lineHeight: 1.35,
                  }}
                >
                  {quickstart.note}
                </div>
              ) : null}
            </div>
          ) : quickstart.illustration ? (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
                opacity: focusLeft ? 0.52 : 1,
                transform: `scale(${focusRight ? 1.015 : 0.99})`,
              }}
            >
              <IllustrationFrame
                src={quickstart.illustration}
                caption={quickstart.illustrationCaption}
                accentColor={focusRight ? THEME.accent : THEME.borderStrong}
                height={380}
                fit="contain"
              />
              {quickstart.note ? (
                <div
                  style={{
                    background: THEME.bgCardElevated,
                    border: `1.5px solid ${THEME.accentBorder}`,
                    borderRadius: 14,
                    padding: '14px 20px',
                    fontSize: 23,
                    fontWeight: 700,
                    color: THEME.textPrimary,
                    lineHeight: 1.38,
                  }}
                >
                  {quickstart.note}
                </div>
              ) : null}
            </div>
          ) : (
            <div
              style={{
                background: THEME.bgDeep,
                borderRight: `1.5px solid ${focusRight ? THEME.accent : THEME.border}`,
                borderBottom: `1.5px solid ${focusRight ? THEME.accent : THEME.border}`,
                borderLeft: `1.5px solid ${focusRight ? THEME.accent : THEME.border}`,
                borderTop: `5px solid ${focusRight ? THEME.accent : THEME.borderStrong}`,
                borderRadius: 3,
                overflow: 'hidden',
                opacity: focusLeft ? 0.48 : 1,
                filter: focusLeft ? 'grayscale(0.35) brightness(0.76)' : 'none',
                transform: `scale(${focusRight ? 1.02 : focusLeft ? 0.985 : 1})`,
                boxShadow: focusRight ? TV_PANEL_SHADOW_ACTIVE : TV_PANEL_SHADOW_IDLE,
              }}
            >
              <div
                style={{
                  background: THEME.bgCardElevated,
                  padding: '12px 22px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderBottom: `1px solid ${THEME.border}`,
                }}
              >
                <div style={{display: 'flex', alignItems: 'center', gap: 9}}>
                  <span style={{width: 13, height: 13, borderRadius: 99, background: '#52525B'}} />
                  <span style={{width: 13, height: 13, borderRadius: 99, background: '#52525B'}} />
                  <span style={{width: 13, height: 13, borderRadius: 99, background: '#52525B'}} />
                </div>
                <span
                  style={{
                    color: THEME.textSecondary,
                    fontSize: 21,
                    fontFamily: THEME.monoFamily,
                    fontWeight: 600,
                  }}
                >
                  bash — quickstart
                </span>
                <span style={{width: 56}} />
              </div>
              {(() => {
                const cmds = (quickstart.commands ?? []).slice(0, 4);
                const dense = cmds.length >= 4 || cmds.some((c) => c.length > 56);
                const cmdFont = dense ? 21 : 27;
                const seqStart = Math.max(8, narrationOffset);
                const firstLineSpan = Math.max(
                  60,
                  Math.round(
                    narrationFrames * ((quickstart.dialogue?.length ?? 0) > 1 ? 0.56 : 0.92),
                  ),
                );
                const stepSpan = Math.max(20, Math.floor(firstLineSpan / Math.max(1, cmds.length)));
                const activeCmdIdx =
                  frame < seqStart
                    ? 0
                    : Math.min(cmds.length, Math.floor((frame - seqStart) / stepSpan));
                return (
                  <div
                    style={{
                      padding: dense ? '16px 20px' : '22px 26px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: dense ? 10 : 14,
                    }}
                  >
                    {cmds.map((cmd, i) => {
                      const stepStartFrame = seqStart + i * stepSpan;
                      const isDone = i < activeCmdIdx;
                      const isRunning =
                        i === activeCmdIdx ||
                        (activeCmdIdx >= cmds.length && i === cmds.length - 1);
                      const isPending = i > activeCmdIdx;
                      const rawProg = Math.max(0, Math.min(1, (frame - stepStartFrame) / 10));
                      const expEase = 1 - (1 - rawProg) ** 5;
                      const rowScale = isRunning && !focusLeft ? 1 + 0.015 * expEase : 1;
                      const sideBorder = isRunning
                        ? `1.5px solid ${THEME.accentBorder}`
                        : isDone
                          ? '1.5px solid rgba(52, 211, 153, 0.38)'
                          : `1px solid ${THEME.border}`;
                      const leftRail = isRunning
                        ? `4px solid ${THEME.accent}`
                        : isDone
                          ? `4px solid ${THEME.emerald}`
                          : `4px solid ${THEME.borderStrong}`;
                      return (
                        <div
                          key={i}
                          style={{
                            background: isRunning ? THEME.bgCardElevated : THEME.bgCard,
                            borderTop: sideBorder,
                            borderRight: sideBorder,
                            borderBottom: sideBorder,
                            borderLeft: leftRail,
                            borderRadius: 4,
                            padding: dense ? '10px 16px' : '14px 20px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: dense ? 4 : 6,
                            opacity: isPending ? 0.54 : 1,
                            transform: `scale(${rowScale.toFixed(4)})`,
                            boxShadow:
                              isRunning && !focusLeft ? '0 8px 22px rgba(0,0,0,0.45)' : 'none',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 10,
                            }}
                          >
                            <span
                              style={{
                                fontFamily: THEME.monoFamily,
                                fontSize: dense ? 15 : 18,
                                fontWeight: 800,
                                color: isRunning
                                  ? THEME.accent
                                  : isDone
                                    ? THEME.emerald
                                    : THEME.textSecondary,
                                letterSpacing: '0.07em',
                              }}
                            >
                              STEP 0{i + 1}
                            </span>
                            {isRunning ? (
                              <span
                                style={{
                                  fontFamily: THEME.monoFamily,
                                  fontSize: 13,
                                  fontWeight: 900,
                                  color: '#080C16',
                                  background: THEME.accent,
                                  padding: '2px 10px',
                                  transform: 'skewX(-12deg)',
                                  letterSpacing: '0.08em',
                                }}
                              >
                                <span style={{display: 'inline-block', transform: 'skewX(12deg)'}}>
                                  ▶ RUNNING
                                </span>
                              </span>
                            ) : isDone ? (
                              <span
                                style={{
                                  fontFamily: THEME.monoFamily,
                                  fontSize: 13,
                                  fontWeight: 800,
                                  color: THEME.emerald,
                                  letterSpacing: '0.06em',
                                }}
                              >
                                ✓ DONE
                              </span>
                            ) : null}
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'flex-start',
                              gap: 10,
                              fontFamily: THEME.monoFamily,
                              fontSize: cmdFont,
                              fontWeight: 600,
                              color: isPending ? THEME.textSecondary : THEME.textPrimary,
                              lineHeight: 1.3,
                            }}
                          >
                            <span
                              style={{
                                color: isRunning
                                  ? THEME.accent
                                  : isDone
                                    ? THEME.emerald
                                    : THEME.textSecondary,
                                flexShrink: 0,
                              }}
                            >
                              $
                            </span>
                            <div style={{flex: 1, minWidth: 0}}>
                              <TypewriterCommand
                                command={cmd}
                                startFrame={Math.min(stepStartFrame, 8 + i * 18)}
                                charsPerFrame={1.8}
                                fontSize={cmdFont}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    {quickstart.note ? (
                      <div
                        style={{
                          color: THEME.textSecondary,
                          fontSize: dense ? 19 : 24,
                          fontWeight: 600,
                          marginTop: 2,
                          lineHeight: 1.34,
                        }}
                      >
                        ※ {quickstart.note}
                      </div>
                    ) : null}
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      </SceneBox>
    </AbsoluteFill>
  );
};

const EvaluationSlide: React.FC<SlideProps> = ({props, narrationOffset, narrationFrames}) => {
  const frame = useCurrentFrame();
  const {evaluation} = props.scenes;
  const {activeIndex, lineStartFrame, elapsedInLine, lineDurationFrames, activeLine, cameraScale} =
    getActiveLineState(frame, evaluation.dialogue, narrationOffset, narrationFrames);
  const evalProgress = Math.min(
    0.999,
    Math.max(0, elapsedInLine / Math.max(1, lineDurationFrames)),
  );
  const prosList = (evaluation.pros ?? []).slice(0, 3);
  const consList = (evaluation.cons ?? []).slice(0, 3);
  const activeProIdx = Math.min(
    Math.max(0, prosList.length - 1),
    Math.floor(evalProgress * Math.max(1, prosList.length)),
  );
  const activeConIdx = Math.min(
    Math.max(0, consList.length - 1),
    Math.floor(evalProgress * Math.max(1, consList.length)),
  );

  // Declarative focus first ("pros"|"left" -> left card, "cons"|"right" -> right card, "both" -> both).
  // When omitted, infer safely from emotion/cutIn/keywords before falling back to left-to-right order.
  const evalFocus = activeLine?.focus;
  let focusPros = false;
  let focusCons = false;
  if (evalFocus === 'pros' || evalFocus === 'left') {
    focusPros = true;
  } else if (evalFocus === 'cons' || evalFocus === 'right') {
    focusCons = true;
  } else if (evalFocus === 'both') {
    focusPros = false;
    focusCons = false;
  } else {
    const txt = activeLine?.text ?? '';
    const looksCons =
      activeLine?.emotion === 'caution' ||
      activeLine?.cutIn?.tone === 'warning' ||
      (/注意点|弱み|デメリット|制限|制約|限定的|良いことばかりじゃない|未実装/.test(txt) &&
        !/^強み/.test(txt));
    const looksPros = /強み|メリット|良い点|おすすめ|魅力/.test(txt) && !looksCons;
    if (looksCons) {
      focusCons = true;
    } else if (looksPros) {
      focusPros = true;
    } else if (activeIndex === 0) {
      focusPros = true;
    } else if (activeIndex === 1) {
      focusCons = true;
    }
  }

  return (
    <AbsoluteFill>
      <OmniClipLayer
        accent={focusCons ? THEME.rose : THEME.emerald}
        bgTint={resolveThemeAccent(props.meta.themePreset).bgTint}
        bgPattern={resolveThemeAccent(props.meta.themePreset).bgPattern}
        dimOpacity={0.78}
      />
      <SceneBox cameraScale={cameraScale}>
        <div
          style={{
            fontSize: 54,
            fontWeight: 800,
            color: THEME.textPrimary,
            letterSpacing: '-0.02em',
            marginBottom: 24,
            textWrap: 'balance',
            overflowWrap: 'anywhere',
          }}
        >
          {evaluation.title}
        </div>

        {evaluation.comparison ? (
          <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
            <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20}}>
              <div
                style={{
                  background: focusPros ? THEME.bgCardElevated : THEME.bgCard,
                  borderRight: `1.5px solid ${focusPros ? 'rgba(52, 211, 153, 0.55)' : THEME.border}`,
                  borderBottom: `1.5px solid ${focusPros ? 'rgba(52, 211, 153, 0.55)' : THEME.border}`,
                  borderLeft: `1.5px solid ${focusPros ? 'rgba(52, 211, 153, 0.55)' : THEME.border}`,
                  borderTop: `5px solid ${THEME.emerald}`,
                  borderRadius: 3,
                  clipPath: TV_PANEL_CLIP,
                  padding: '12px 20px',
                  opacity: focusCons ? 0.52 : 1,
                }}
              >
                <div
                  style={{fontSize: 17, fontWeight: 800, color: THEME.emeraldText, marginBottom: 6}}
                >
                  PROS · 強み
                </div>
                <div style={{display: 'flex', flexDirection: 'column', gap: 5}}>
                  {(evaluation.pros ?? []).slice(0, 2).map((item, i) => (
                    <div
                      key={i}
                      style={{
                        fontSize: 20,
                        fontWeight: 700,
                        color: THEME.textPrimary,
                        lineHeight: 1.28,
                      }}
                    >
                      • {item}
                    </div>
                  ))}
                </div>
              </div>
              <div
                style={{
                  background: focusCons ? THEME.bgCardElevated : THEME.bgCard,
                  borderRight: `1.5px solid ${focusCons ? 'rgba(251, 113, 133, 0.55)' : THEME.border}`,
                  borderBottom: `1.5px solid ${focusCons ? 'rgba(251, 113, 133, 0.55)' : THEME.border}`,
                  borderLeft: `1.5px solid ${focusCons ? 'rgba(251, 113, 133, 0.55)' : THEME.border}`,
                  borderTop: `5px solid ${THEME.rose}`,
                  borderRadius: 3,
                  clipPath: TV_PANEL_CLIP,
                  padding: '12px 20px',
                  opacity: focusPros ? 0.52 : 1,
                }}
              >
                <div
                  style={{fontSize: 17, fontWeight: 800, color: THEME.roseText, marginBottom: 6}}
                >
                  CAVEATS · 注意点
                </div>
                <div style={{display: 'flex', flexDirection: 'column', gap: 5}}>
                  {(evaluation.cons ?? []).slice(0, 2).map((item, i) => (
                    <div
                      key={i}
                      style={{
                        fontSize: 20,
                        fontWeight: 700,
                        color: THEME.textPrimary,
                        lineHeight: 1.28,
                      }}
                    >
                      • {item}
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <ComparisonMatrix
              spec={evaluation.comparison}
              activeLineIndex={activeIndex}
              startFrame={6}
            />
          </div>
        ) : (
          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 28}}>
            {/* Left: Pros Card (Emerald Top Bar) */}
            <div
              style={{
                position: 'relative',
                overflow: 'hidden',
                background: focusPros ? THEME.bgCardElevated : THEME.bgCard,
                borderRight: `1.5px solid ${focusPros ? 'rgba(52, 211, 153, 0.55)' : THEME.border}`,
                borderBottom: `1.5px solid ${focusPros ? 'rgba(52, 211, 153, 0.55)' : THEME.border}`,
                borderLeft: `1.5px solid ${focusPros ? 'rgba(52, 211, 153, 0.55)' : THEME.border}`,
                borderTop: `6px solid ${THEME.emerald}`,
                borderRadius: 3,
                clipPath: TV_PANEL_CLIP,
                padding: '26px 30px',
                opacity: focusCons ? 0.46 : 1,
                filter: focusCons ? 'grayscale(0.35) brightness(0.76)' : 'none',
                transform: `scale(${focusPros ? 1.02 : focusCons ? 0.985 : 1})`,
                boxShadow: focusPros ? TV_PANEL_SHADOW_ACTIVE : TV_PANEL_SHADOW_IDLE,
              }}
            >
              <ShineSweep active={focusPros} triggerFrame={lineStartFrame} />
              <div style={{display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20}}>
                <span
                  style={{
                    background: 'linear-gradient(180deg, #6EE7B7 0%, #34D399 58%, #059669 100%)',
                    border: '2px solid #080C16',
                    color: '#051510',
                    fontFamily: THEME.monoFamily,
                    fontSize: 20,
                    fontWeight: 900,
                    padding: '4px 15px',
                    transform: 'skewX(-12deg)',
                  }}
                >
                  <span style={{transform: 'skewX(12deg)', display: 'inline-block'}}>PROS</span>
                </span>
                <div style={{fontSize: 32, fontWeight: 800, color: THEME.textPrimary}}>
                  強み・向いている用途
                </div>
                {focusPros ? <ActiveSpeakingBadge color={THEME.emerald} /> : null}
              </div>
              <div style={{display: 'flex', flexDirection: 'column', gap: 12}}>
                {prosList.map((reason, i) => {
                  const isSpot = focusPros && i === activeProIdx;
                  return (
                    <div
                      key={i}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 14,
                        fontSize: 32,
                        fontWeight: 700,
                        color: THEME.textPrimary,
                        lineHeight: 1.34,
                        background: isSpot ? 'rgba(52, 211, 153, 0.12)' : 'transparent',
                        borderTop: `1px solid ${isSpot ? 'rgba(52, 211, 153, 0.36)' : 'transparent'}`,
                        borderRight: `1px solid ${isSpot ? 'rgba(52, 211, 153, 0.36)' : 'transparent'}`,
                        borderBottom: `1px solid ${isSpot ? 'rgba(52, 211, 153, 0.36)' : 'transparent'}`,
                        borderLeft: `4px solid ${isSpot ? THEME.emerald : 'transparent'}`,
                        borderRadius: 6,
                        padding: '7px 12px',
                        opacity: focusPros && !isSpot ? 0.58 : 1,
                        transform: isSpot ? 'translateX(4px)' : 'none',
                      }}
                    >
                      <span style={{color: THEME.emerald, fontWeight: 800, flexShrink: 0}}>●</span>
                      <span>{reason}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Caveats Card (Coral Top Bar) */}
            <div
              style={{
                position: 'relative',
                overflow: 'hidden',
                background: focusCons ? THEME.bgCardElevated : THEME.bgCard,
                borderRight: `1.5px solid ${focusCons ? 'rgba(251, 113, 133, 0.55)' : THEME.border}`,
                borderBottom: `1.5px solid ${focusCons ? 'rgba(251, 113, 133, 0.55)' : THEME.border}`,
                borderLeft: `1.5px solid ${focusCons ? 'rgba(251, 113, 133, 0.55)' : THEME.border}`,
                borderTop: `6px solid ${THEME.rose}`,
                borderRadius: 3,
                clipPath: TV_PANEL_CLIP,
                padding: '26px 30px',
                opacity: focusPros ? 0.48 : 1,
                filter: focusPros ? 'grayscale(0.35) brightness(0.76)' : 'none',
                transform: `scale(${focusCons ? 1.02 : focusPros ? 0.985 : 1})`,
                boxShadow: focusCons ? TV_PANEL_SHADOW_ACTIVE : TV_PANEL_SHADOW_IDLE,
              }}
            >
              <ShineSweep active={focusCons} triggerFrame={lineStartFrame} />
              <div style={{display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20}}>
                <span
                  style={{
                    background: 'linear-gradient(180deg, #FDA4AF 0%, #FB7185 58%, #E11D48 100%)',
                    border: '2px solid #080C16',
                    color: '#1A060B',
                    fontFamily: THEME.monoFamily,
                    fontSize: 20,
                    fontWeight: 900,
                    padding: '4px 15px',
                    transform: 'skewX(-12deg)',
                  }}
                >
                  <span style={{transform: 'skewX(12deg)', display: 'inline-block'}}>CAVEATS</span>
                </span>
                <div style={{fontSize: 32, fontWeight: 800, color: THEME.textPrimary}}>
                  導入時の注意点
                </div>
                {focusCons ? <ActiveSpeakingBadge color={THEME.rose} /> : null}
              </div>
              <div style={{display: 'flex', flexDirection: 'column', gap: 12}}>
                {consList.map((reason, i) => {
                  const isSpot = focusCons && i === activeConIdx;
                  return (
                    <div
                      key={i}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 14,
                        fontSize: 31,
                        fontWeight: 700,
                        color: THEME.textPrimary,
                        lineHeight: 1.34,
                        background: isSpot ? 'rgba(251, 113, 133, 0.12)' : 'transparent',
                        borderTop: `1px solid ${isSpot ? 'rgba(251, 113, 133, 0.38)' : 'transparent'}`,
                        borderRight: `1px solid ${isSpot ? 'rgba(251, 113, 133, 0.38)' : 'transparent'}`,
                        borderBottom: `1px solid ${isSpot ? 'rgba(251, 113, 133, 0.38)' : 'transparent'}`,
                        borderLeft: `4px solid ${isSpot ? THEME.rose : 'transparent'}`,
                        borderRadius: 6,
                        padding: '7px 12px',
                        opacity: focusCons && !isSpot ? 0.58 : 1,
                        transform: isSpot ? 'translateX(4px)' : 'none',
                      }}
                    >
                      <span style={{color: THEME.rose, fontWeight: 800, flexShrink: 0}}>●</span>
                      <span>{reason}</span>
                    </div>
                  );
                })}
              </div>
              {(evaluation.relatedTools?.length ?? 0) > 0 ? (
                <div
                  style={{marginTop: 24, paddingTop: 18, borderTop: `1px solid ${THEME.border}`}}
                >
                  <div
                    style={{
                      fontFamily: THEME.monoFamily,
                      fontSize: 19,
                      fontWeight: 700,
                      color: THEME.textSecondary,
                      marginBottom: 10,
                      letterSpacing: '0.06em',
                    }}
                  >
                    RELATED TOOLS · 関連・比較対象
                  </div>
                  <div style={{display: 'flex', flexWrap: 'wrap', gap: 10}}>
                    {(evaluation.relatedTools ?? []).slice(0, 5).map((t, i) => (
                      <span
                        key={i}
                        style={{
                          background: THEME.bgDeep,
                          border: `1px solid ${THEME.border}`,
                          color: THEME.textSecondary,
                          fontSize: 22,
                          fontWeight: 700,
                          padding: '6px 16px',
                          borderRadius: 8,
                        }}
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        )}
      </SceneBox>
    </AbsoluteFill>
  );
};

const ClosingSlide: React.FC<SlideProps> = ({props, narrationOffset, narrationFrames}) => {
  const frame = useCurrentFrame();
  const {closing} = props.scenes;
  const {activeIndex, cameraScale} = getActiveLineState(
    frame,
    closing.dialogue,
    narrationOffset,
    narrationFrames,
  );
  const ctaPulse = activeIndex >= 1 ? 1 + Math.sin(frame * 0.22) * 0.02 : 1;

  return (
    <AbsoluteFill>
      <OmniClipLayer
        videoSrc={closing.omniVideo}
        videoDurationSec={closing.omniVideoDurationSec}
        accent={resolveThemeAccent(props.meta.themePreset).accent}
        bgTint={resolveThemeAccent(props.meta.themePreset).bgTint}
        bgPattern={resolveThemeAccent(props.meta.themePreset).bgPattern}
        dimOpacity={0.62}
      />
      <SparkleOverlay />
      <SceneBox cameraScale={cameraScale}>
        <div
          style={{
            background:
              'linear-gradient(180deg, rgba(22, 34, 58, 0.96) 0%, rgba(12, 19, 34, 0.98) 100%)',
            borderRight: `2px solid ${THEME.accentBorder}`,
            borderBottom: `2px solid ${THEME.accentBorder}`,
            borderLeft: `2px solid ${THEME.accentBorder}`,
            borderTop: `6px solid ${THEME.accent}`,
            borderRadius: 3,
            clipPath: TV_PANEL_CLIP,
            padding: '54px 74px',
            width: '100%',
            maxWidth: 1680,
            minHeight: 460,
            margin: '0 auto',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            textAlign: 'center',
            boxShadow: '10px 10px 0 rgba(0, 0, 0, 0.65), 0 24px 60px rgba(0, 0, 0, 0.56)',
          }}
        >
          <div style={{marginBottom: 28}}>
            <Highlight
              progress={interpolate(frame, [10, 28], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              })}
              color="rgba(255, 214, 10, 0.24)"
              padding={{top: 8, bottom: 8, left: 18, right: 18}}
              seed={1}
              style={{display: 'inline-block'}}
            >
              <span
                style={{
                  color: THEME.accentText,
                  fontFamily: THEME.monoFamily,
                  fontSize: 30,
                  fontWeight: 800,
                  letterSpacing: '0.04em',
                }}
              >
                {closing.title}
              </span>
            </Highlight>
          </div>
          <div
            style={{
              color: THEME.textPrimary,
              fontSize: 52,
              fontWeight: 800,
              lineHeight: 1.42,
              marginBottom: 44,
              textWrap: 'balance',
              overflowWrap: 'anywhere',
            }}
          >
            {closing.summary}
          </div>
          <div
            style={{
              display: 'inline-block',
              background: 'linear-gradient(180deg, #FFE66D 0%, #FFD60A 55%, #D97706 100%)',
              color: '#080C16',
              fontSize: 38,
              fontWeight: 900,
              padding: '20px 58px',
              border: '3px solid #080C16',
              transform: `scale(${ctaPulse}) skewX(-10deg)`,
              boxShadow: '7px 7px 0 rgba(0, 0, 0, 0.78), 0 14px 32px rgba(0, 0, 0, 0.5)',
            }}
          >
            <span style={{transform: 'skewX(10deg)', display: 'inline-block'}}>{closing.cta}</span>
          </div>
        </div>
      </SceneBox>
    </AbsoluteFill>
  );
};

const OVERVIEW_WIPE_FRAMES = 18;

const OverviewChapterShell: React.FC<{
  enableSlideIn: boolean;
  enableShapeWipe?: boolean;
  enableGlitch?: boolean;
  dialogue: DialogueLine[];
  narrationOffset: number;
  narrationFrames: number;
  children: React.ReactNode;
}> = ({
  enableSlideIn,
  enableShapeWipe = false,
  enableGlitch = false,
  dialogue,
  narrationOffset,
  narrationFrames,
  children,
}) => {
  const localFrame = useCurrentFrame();
  const {activeLine, lineStartFrame} = getActiveLineState(
    localFrame,
    dialogue,
    narrationOffset,
    narrationFrames,
  );
  const shouldShake =
    activeLine?.emotion === 'surprised' ||
    activeLine?.se === 'alert' ||
    activeLine?.se === 'impact';
  return (
    <DiagonalShapeTransition enabled={enableShapeWipe} durationFrames={OVERVIEW_WIPE_FRAMES}>
      <ChapterSlideIn enabled={enableSlideIn && !enableShapeWipe}>
        <GlitchEffect active={enableGlitch} triggerFrame={0} durationFrames={6} intensity={0.7}>
          <MicroShakeContainer
            active={shouldShake}
            localFrame={localFrame}
            lineStartFrame={lineStartFrame}
          >
            {children}
          </MicroShakeContainer>
        </GlitchEffect>
      </ChapterSlideIn>
    </DiagonalShapeTransition>
  );
};

export const ToolOverviewVideo: React.FC<ToolVideoProps> = (props) => {
  const palette = resolveThemeAccent(props.meta.themePreset);
  useLoadFonts();
  const frame = useCurrentFrame();
  const dialogues = [
    props.scenes.intro.dialogue,
    props.scenes.hook.dialogue,
    props.scenes.problem.dialogue,
    props.scenes.features.dialogue,
    props.scenes.quickstart.dialogue,
    props.scenes.evaluation.dialogue,
    props.scenes.closing.dialogue,
  ];
  const openerSec = props.scenes.opener
    ? (props.scenes.opener.durationSec ?? DEFAULT_OPENER_SEC)
    : null;
  const endingSec = props.scenes.ending
    ? (props.scenes.ending.durationSec ?? DEFAULT_ENDING_SEC)
    : null;

  const chapters = computeChapterTimings(props.audio.segmentDurations ?? [], dialogues, {
    openerSec,
    endingSec,
    chapterLabels: props.meta?.chapterLabels,
  });

  const mainChapters = chapters.filter((c) => c.id !== 'opener' && c.id !== 'ending');
  const openerChapter = chapters.find((c) => c.id === 'opener');

  // Collect all BGM brief silence windows ("一瞬無音→ドン") from opener + body DialogueLines
  const bgmMuteRanges: Array<[number, number]> = [];
  if (openerChapter && !props.scenes.opener?.audioFile) {
    bgmMuteRanges.push([
      openerChapter.from + OPENER_SILENCE_START,
      openerChapter.from + OPENER_SILENCE_END,
    ]);
  }
  mainChapters.forEach((ch, idx) => {
    const lineList = dialogues[idx] ?? [];
    const timings = computeLineTimings(lineList, ch.narrationOffset, ch.narrationFrames);
    for (const lt of timings) {
      if (lt.line.bgmDropSec && lt.line.bgmDropSec > 0) {
        const dropFrames = Math.round(lt.line.bgmDropSec * FPS);
        const end = ch.from + lt.startFrame;
        const start = Math.max(0, end - dropFrames);
        bgmMuteRanges.push([start, end]);
      }
    }
  });

  const bgmSectionGains: BgmSectionGain[] = [];
  for (const ch of chapters) {
    if (ch.id === 'opener') {
      const switchAt =
        ch.from + Math.round(ch.durationInFrames * (props.scenes.opener?.audioSwitchRatio ?? 0.46));
      bgmSectionGains.push({start: switchAt, end: ch.from + ch.durationInFrames, gain: 1.12});
    } else if (ch.id === 'problem') {
      bgmSectionGains.push({start: ch.from, end: ch.from + ch.durationInFrames, gain: 0.88});
    } else if (ch.id === 'evaluation') {
      bgmSectionGains.push({start: ch.from, end: ch.from + ch.durationInFrames, gain: 0.84});
    } else if (ch.id === 'closing' || ch.id === 'ending') {
      bgmSectionGains.push({start: ch.from, end: ch.from + ch.durationInFrames, gain: 1.1});
    }
  }

  let activeChapter = chapters[0];
  for (const ch of chapters) {
    if (frame >= ch.from) activeChapter = ch;
  }

  const isFullBleed = activeChapter.id === 'opener' || activeChapter.id === 'ending';
  const activeMainIndex = Math.max(
    0,
    mainChapters.findIndex((c) => c.id === activeChapter.id),
  );

  const segs = props.audio.narrationSegments ?? [];
  const badgeText = props.meta.isOss
    ? `OSS · ${props.meta.startingPrice}`
    : props.meta.startingPrice;

  const renderMainScene = (ch: (typeof mainChapters)[number], mainIdx: number) => {
    const common = {
      props,
      narrationOffset: ch.narrationOffset,
      narrationFrames: ch.narrationFrames,
    };
    switch (ch.id) {
      case 'intro':
        return <IntroSlide {...common} />;
      case 'hook':
        return <HookSlide {...common} />;
      case 'problem':
        return <ProblemSlide {...common} />;
      case 'features':
        return <FeaturesSlide {...common} />;
      case 'quickstart':
        return <QuickstartSlide {...common} />;
      case 'evaluation':
        return <EvaluationSlide {...common} />;
      case 'closing':
        return <ClosingSlide {...common} />;
      default:
        return mainIdx >= 0 ? null : null;
    }
  };

  return (
    <AbsoluteFill style={{fontFamily: THEME.fontFamily, backgroundColor: THEME.bgDark}}>
      {chapters.map((ch, chIdx) => {
        if (ch.id === 'opener') {
          return (
            <Sequence
              key={ch.id}
              from={ch.from}
              durationInFrames={ch.durationInFrames + OVERVIEW_WIPE_FRAMES}
              style={{isolation: 'isolate', zIndex: chIdx + 1}}
            >
              <OpenerHookSlide props={props} durationInFrames={ch.durationInFrames} />
            </Sequence>
          );
        }
        if (ch.id === 'ending') {
          return (
            <Sequence
              key={ch.id}
              from={ch.from}
              durationInFrames={ch.durationInFrames}
              style={{isolation: 'isolate', zIndex: chIdx + 1}}
            >
              <DiagonalShapeTransition enabled durationFrames={OVERVIEW_WIPE_FRAMES}>
                <EndingOutroSlide props={props} />
              </DiagonalShapeTransition>
            </Sequence>
          );
        }

        const mainIdx = mainChapters.findIndex((m) => m.id === ch.id);
        const lineList = dialogues[mainIdx] ?? [];
        const hasLineAudio = lineList.some((l) => Boolean(l.audioFile));

        const isLastChapter = ch.id === chapters[chapters.length - 1]?.id;
        return (
          <Sequence
            key={ch.id}
            from={ch.from}
            durationInFrames={
              isLastChapter ? ch.durationInFrames : ch.durationInFrames + OVERVIEW_WIPE_FRAMES
            }
            style={{isolation: 'isolate', zIndex: chIdx + 1}}
          >
            <OverviewChapterShell
              enableSlideIn={false}
              enableShapeWipe={mainIdx > 0 || Boolean(openerChapter)}
              enableGlitch={ch.id === 'problem'}
              dialogue={lineList}
              narrationOffset={ch.narrationOffset}
              narrationFrames={ch.narrationFrames}
            >
              {renderMainScene(ch, mainIdx)}
              <DialogueCueLayer
                chapterId={ch.id}
                dialogue={lineList}
                narrationOffset={ch.narrationOffset}
                narrationFrames={ch.narrationFrames}
                lead={props.characters.lead}
                junior={props.characters.junior}
                seConfig={props.audio.se}
                enableAutoStepPop
              />
              <CharacterStage
                lead={props.characters.lead}
                junior={props.characters.junior}
                dialogue={dialogues[mainIdx]}
                narrationOffset={ch.narrationOffset}
                narrationFrames={ch.narrationFrames}
                hideAvatars={ch.id === 'intro'}
                themePreset={props.meta.themePreset}
              />
            </OverviewChapterShell>
            {mainIdx > 0 ? (
              <ChapterTransition3D
                width={1920}
                height={1080}
                accentHex={palette.accent}
                secondaryHex="#38BDF8"
                durationFrames={18}
              />
            ) : null}
            {(() => {
              const trSe = getChapterTransitionSe(ch.id);
              return (
                <Sequence
                  from={mainIdx > 0 ? 0 : 4}
                  durationInFrames={getSeDurationFrames(trSe.kind)}
                >
                  <Audio src={getSeSource(trSe.kind, props.audio.se)} volume={trSe.volume} />
                </Sequence>
              );
            })()}
            {hasLineAudio ? (
              computeLineTimings(lineList, ch.narrationOffset, ch.narrationFrames).map(
                (lt, lineIdx) =>
                  lt.line.audioFile ? (
                    <Sequence
                      key={lineIdx}
                      from={lt.startFrame}
                      durationInFrames={lt.audioFrames + 4}
                    >
                      <Audio src={staticFile(lt.line.audioFile)} volume={1.15} />
                    </Sequence>
                  ) : null,
              )
            ) : segs[mainIdx] ? (
              <Sequence from={ch.narrationOffset}>
                <Audio src={staticFile(segs[mainIdx]!)} volume={1.15} />
              </Sequence>
            ) : null}
          </Sequence>
        );
      })}

      {!isFullBleed ? (
        <SlideChrome
          toolName={props.meta.toolName}
          category={props.meta.category}
          badgeText={badgeText}
          chapters={mainChapters}
          activeIndex={activeMainIndex}
          themePreset={props.meta.themePreset}
        />
      ) : null}

      <Bgm
        src={props.audio.bgm}
        volume={0.14}
        muteRanges={bgmMuteRanges}
        sectionGains={bgmSectionGains}
      />
    </AbsoluteFill>
  );
};
