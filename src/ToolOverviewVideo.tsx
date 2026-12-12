import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {Bgm} from './components/Bgm';
import {CharacterStage} from './components/CharacterStage';
import {DialogueCueLayer} from './components/DialogueCueLayer';
import {EndingOutroSlide} from './components/EndingOutroSlide';
import {OmniClipLayer} from './components/OmniClipLayer';
import {
  OPENER_SILENCE_END,
  OPENER_SILENCE_START,
  OpenerHookSlide,
} from './components/OpenerHookSlide';
import {SlideChrome} from './components/SlideChrome';
import {useLoadFonts} from './fonts';
import {SE_CHIME, SE_WHOOSH, resolveSeSrc} from './se';
import {THEME} from './theme';
import {
  DEFAULT_ENDING_SEC,
  DEFAULT_OPENER_SEC,
  computeChapterTimings,
  computeLineTimings,
} from './timing';
import {
  CharacterProfile,
  DialogueLine,
  FPS,
  ToolVideoProps,
  resolveCharacterAvatar,
} from './types';

type ActiveLineState = {
  activeIndex: number;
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
    return {activeIndex: 0, elapsedInLine: frame, activeLine: null, cameraScale: 1};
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
    elapsedInLine: elapsed,
    activeLine: active.line,
    cameraScale,
  };
};

const SceneBox: React.FC<{
  children: React.ReactNode;
  cameraScale?: number;
}> = ({children, cameraScale = 1}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const enter = spring({frame, fps, config: {damping: 18, stiffness: 180}, durationInFrames: 18});
  const ty = interpolate(enter, [0, 1], [24, 0]);
  return (
    <div
      style={{
        position: 'absolute',
        top: 108,
        left: 48,
        right: 48,
        bottom: 238,
        transform: `translateY(${ty}px) scale(${cameraScale})`,
        transformOrigin: 'center center',
        opacity: interpolate(enter, [0, 1], [0, 1]),
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
      }}
    >
      {children}
    </div>
  );
};

const CharacterIntroCard: React.FC<{
  profile: CharacterProfile;
  active: boolean;
  emotion?: string;
}> = ({profile, active, emotion}) => {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '330px 1fr',
        alignItems: 'center',
        gap: 24,
        background: THEME.bgCard,
        border: `3px solid ${active ? profile.accentColor : THEME.borderStrong}`,
        borderRadius: 28,
        padding: '22px 28px 0 18px',
        height: 490,
        overflow: 'hidden',
        boxShadow: active
          ? `0 20px 50px rgba(0,0,0,0.5), 0 0 36px ${profile.accentColor}55`
          : '0 14px 34px rgba(0,0,0,0.38)',
        transform: `scale(${active ? 1.015 : 0.985})`,
        opacity: active ? 1 : 0.84,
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
        <Img
          src={staticFile(resolveCharacterAvatar(profile, active ? emotion : 'normal'))}
          style={{
            width: '100%',
            height: 455,
            objectFit: 'contain',
            objectPosition: 'bottom center',
            filter: active ? `drop-shadow(0 0 22px ${profile.accentColor}88)` : 'none',
          }}
        />
      </div>

      <div style={{display: 'flex', flexDirection: 'column', gap: 14, paddingBottom: 24}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap'}}>
          <span
            style={{
              backgroundColor: profile.accentColor,
              color: '#FFFFFF',
              fontSize: 26,
              fontWeight: 800,
              padding: '6px 20px',
              borderRadius: 999,
            }}
          >
            {profile.roleLabel}
          </span>
          {profile.age ? (
            <span
              style={{
                background: 'rgba(148, 163, 184, 0.16)',
                border: `1.5px solid ${THEME.borderStrong}`,
                color: THEME.textSecondary,
                fontSize: 24,
                fontWeight: 800,
                padding: '5px 16px',
                borderRadius: 999,
              }}
            >
              {profile.age}
            </span>
          ) : null}
        </div>

        <div>
          <div style={{fontSize: 52, fontWeight: 800, color: '#FFFFFF', lineHeight: 1.12}}>
            {profile.name}
          </div>
          {profile.reading ? (
            <div style={{fontSize: 24, fontWeight: 700, color: THEME.cyan, marginTop: 4}}>
              {profile.reading}
            </div>
          ) : null}
        </div>

        {profile.bio ? (
          <div style={{fontSize: 29, fontWeight: 700, color: THEME.textSecondary, lineHeight: 1.4}}>
            {profile.bio}
          </div>
        ) : null}

        {profile.catchphrase ? (
          <div
            style={{
              marginTop: 4,
              background: 'rgba(15, 23, 42, 0.9)',
              borderLeft: `5px solid ${profile.accentColor}`,
              borderRadius: 12,
              padding: '12px 18px',
              fontSize: 26,
              fontWeight: 800,
              color: '#F8FAFC',
              lineHeight: 1.32,
            }}
          >
            {profile.catchphrase}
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
  const {intro} = props.scenes;
  const {activeLine, cameraScale} = getActiveLineState(
    frame,
    intro.dialogue,
    narrationOffset,
    narrationFrames,
  );
  const speaking = activeLine?.speaker ?? 'lead';

  return (
    <AbsoluteFill>
      <OmniClipLayer videoSrc={intro.omniVideo} accent={THEME.indigo} dimOpacity={0.56} />
      <SceneBox cameraScale={cameraScale}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 22,
          }}
        >
          <div style={{display: 'flex', alignItems: 'center', gap: 18}}>
            <span
              style={{
                background: `linear-gradient(135deg, ${THEME.indigo}, ${THEME.cyan})`,
                color: '#FFFFFF',
                fontSize: 26,
                fontWeight: 800,
                padding: '7px 22px',
                borderRadius: 999,
                letterSpacing: '0.06em',
              }}
            >
              CAST
            </span>
            <div style={{fontSize: 50, fontWeight: 800, color: THEME.textPrimary}}>
              {intro.title}
            </div>
          </div>
          <div style={{fontSize: 28, fontWeight: 700, color: THEME.textSecondary}}>
            {intro.subtitle}
          </div>
        </div>

        <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 28}}>
          <CharacterIntroCard
            profile={props.characters.lead}
            active={speaking === 'lead'}
            emotion={activeLine?.emotion}
          />
          <CharacterIntroCard
            profile={props.characters.junior}
            active={speaking === 'junior'}
            emotion={activeLine?.emotion}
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

  // Highlights pop in when line 1+ starts ("それなら今日紹介する imozuru を...")
  const highlightsActive = activeIndex >= 1 || (scenes.hook.dialogue?.length ?? 0) <= 1;

  return (
    <AbsoluteFill>
      <OmniClipLayer videoSrc={scenes.hook.omniVideo} accent={THEME.indigo} dimOpacity={0.52} />
      <SceneBox cameraScale={cameraScale}>
        <div style={{display: 'flex', gap: 16, marginBottom: 18, flexWrap: 'wrap'}}>
          <span
            style={{
              background: THEME.indigo,
              color: '#fff',
              fontSize: 30,
              fontWeight: 800,
              padding: '8px 26px',
              borderRadius: 999,
            }}
          >
            {meta.category}
          </span>
          {meta.isOss ? (
            <span
              style={{
                background: 'rgba(16, 185, 129, 0.24)',
                border: `2px solid ${THEME.emerald}`,
                color: '#A7F3D0',
                fontSize: 28,
                fontWeight: 800,
                padding: '8px 24px',
                borderRadius: 999,
              }}
            >
              OSS / {meta.startingPrice}
            </span>
          ) : null}
        </div>
        <div
          style={{
            fontSize: 98,
            fontWeight: 800,
            color: THEME.textPrimary,
            lineHeight: 1.08,
            letterSpacing: '-0.01em',
            marginBottom: 14,
            textShadow: '0 6px 28px rgba(0,0,0,0.55)',
          }}
        >
          {meta.toolName}
          <span style={{fontSize: 46, color: THEME.cyan, marginLeft: 24, fontWeight: 800}}>
            （{meta.toolReading}）
          </span>
        </div>
        <div
          style={{
            fontSize: 46,
            fontWeight: 800,
            color: THEME.textSecondary,
            lineHeight: 1.32,
            maxWidth: 1700,
            marginBottom: 28,
          }}
        >
          {scenes.hook.headline}
        </div>
        <div style={{display: 'flex', gap: 22}}>
          {scenes.hook.highlights.slice(0, 3).map((h, i) => {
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
            const cardOpacity = highlightsActive ? interpolate(pop, [0, 1], [0.28, 1]) : 0.34;
            const cardScale = highlightsActive ? interpolate(pop, [0, 1], [0.94, 1]) : 0.96;
            const cardY = highlightsActive ? interpolate(pop, [0, 1], [18, 0]) : 10;

            return (
              <div
                key={i}
                style={{
                  flex: 1,
                  background: THEME.bgCard,
                  border: `2.5px solid ${highlightsActive ? THEME.cyan : THEME.borderStrong}`,
                  borderRadius: 20,
                  padding: '22px 26px',
                  fontSize: 34,
                  fontWeight: 800,
                  lineHeight: 1.32,
                  color: THEME.textPrimary,
                  opacity: cardOpacity,
                  transform: `translateY(${cardY}px) scale(${cardScale})`,
                  boxShadow: highlightsActive ? '0 14px 32px rgba(34, 211, 238, 0.22)' : 'none',
                }}
              >
                <span style={{color: THEME.cyan, marginRight: 10}}>✦</span>
                {h}
              </div>
            );
          })}
        </div>
      </SceneBox>
    </AbsoluteFill>
  );
};

const ProblemSlide: React.FC<SlideProps> = ({props, narrationOffset, narrationFrames}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {problem} = props.scenes;
  const {activeIndex, elapsedInLine, cameraScale} = getActiveLineState(
    frame,
    problem.dialogue,
    narrationOffset,
    narrationFrames,
  );

  // NG赤バツ -> OK緑 対比: Line 0-1 focus NG painPoints; Line 2+ reveals & focuses OK solutionSteps
  const showSolution = activeIndex >= 2 || (problem.dialogue?.length ?? 0) <= 1;
  const solEnter =
    activeIndex === 2
      ? spring({frame: elapsedInLine, fps, config: {damping: 15, stiffness: 210}, durationInFrames: 16})
      : showSolution
        ? 1
        : 0;

  const ngOpacity = showSolution ? 0.5 : 1;
  const ngScale = showSolution ? 0.98 : 1.02;
  const okOpacity = showSolution ? interpolate(solEnter, [0, 1], [0.22, 1]) : 0.22;
  const okBlur = showSolution ? interpolate(solEnter, [0, 1], [5, 0]) : 5;
  const okTranslateX = showSolution ? interpolate(solEnter, [0, 1], [48, 0]) : 0;
  const okScale = showSolution ? interpolate(solEnter, [0, 1], [0.97, 1.02]) : 0.97;

  return (
    <AbsoluteFill>
      <OmniClipLayer accent={showSolution ? THEME.emerald : THEME.rose} dimOpacity={0.76} />
      <SceneBox cameraScale={cameraScale}>
        <div style={{fontSize: 54, fontWeight: 800, color: THEME.textPrimary, marginBottom: 20}}>
          {problem.title}
        </div>
        <div style={{display: 'grid', gridTemplateColumns: '1fr 1.12fr', gap: 28}}>
          <div
            style={{
              background: 'rgba(244, 63, 94, 0.14)',
              border: `3px solid ${showSolution ? 'rgba(244, 63, 94, 0.35)' : 'rgba(244, 63, 94, 0.85)'}`,
              borderRadius: 22,
              padding: '24px 28px',
              opacity: ngOpacity,
              transform: `scale(${ngScale})`,
              boxShadow: showSolution ? 'none' : '0 18px 44px rgba(244, 63, 94, 0.28)',
            }}
          >
            <div style={{display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16}}>
              <span
                style={{
                  background: THEME.rose,
                  color: '#fff',
                  fontSize: 22,
                  fontWeight: 800,
                  padding: '4px 14px',
                  borderRadius: 999,
                }}
              >
                NG
              </span>
              <div style={{fontSize: 34, fontWeight: 800, color: '#FDA4AF'}}>
                従来の AI 調査の課題
              </div>
            </div>
            <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
              {problem.painPoints.slice(0, 3).map((p, i) => (
                <div
                  key={i}
                  style={{fontSize: 34, fontWeight: 800, color: THEME.textPrimary, lineHeight: 1.35}}
                >
                  <span style={{color: THEME.rose, marginRight: 12}}>✕</span>
                  {p}
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              background: showSolution ? 'rgba(16, 185, 129, 0.12)' : THEME.bgCard,
              border: `3px solid ${showSolution ? THEME.emerald : THEME.borderStrong}`,
              borderRadius: 22,
              padding: '24px 28px',
              opacity: okOpacity,
              filter: okBlur > 0.1 ? `blur(${okBlur}px)` : 'none',
              transform: `translateX(${okTranslateX}px) scale(${okScale})`,
              boxShadow: showSolution ? '0 20px 48px rgba(16, 185, 129, 0.28)' : 'none',
            }}
          >
            <div style={{display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16}}>
              <span
                style={{
                  background: THEME.emerald,
                  color: '#064E3B',
                  fontSize: 22,
                  fontWeight: 800,
                  padding: '4px 14px',
                  borderRadius: 999,
                }}
              >
                OK
              </span>
              <div style={{fontSize: 34, fontWeight: 800, color: '#6EE7B7'}}>
                {props.meta.toolName} の解決フロー
              </div>
            </div>
            <div style={{display: 'flex', flexDirection: 'column', gap: 12}}>
              {problem.solutionSteps.slice(0, 4).map((s, i) => (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 16,
                    background: 'rgba(99, 102, 241, 0.18)',
                    borderRadius: 14,
                    padding: '12px 18px',
                  }}
                >
                  <span
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 999,
                      background: THEME.indigo,
                      color: '#fff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 26,
                      fontWeight: 800,
                      flexShrink: 0,
                    }}
                  >
                    {i + 1}
                  </span>
                  <span
                    style={{
                      fontSize: 32,
                      fontWeight: 800,
                      color: THEME.textPrimary,
                      lineHeight: 1.28,
                    }}
                  >
                    {s}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </SceneBox>
    </AbsoluteFill>
  );
};

const FeaturesSlide: React.FC<SlideProps> = ({props, narrationOffset, narrationFrames}) => {
  const frame = useCurrentFrame();
  const {features} = props.scenes;
  const {activeIndex, cameraScale} = getActiveLineState(
    frame,
    features.dialogue,
    narrationOffset,
    narrationFrames,
  );

  // Line 0-1 focus cards 0 & 1 (Gear + Line-number check); Line 2+ focuses card 2 (imogui)
  const totalLines = features.dialogue?.length ?? 0;
  const isCardFocused = (i: number) => {
    if (totalLines <= 1) return true;
    if (activeIndex <= 1) return i === 0 || i === 1;
    return i === 2;
  };

  return (
    <AbsoluteFill>
      <OmniClipLayer accent={THEME.cyan} dimOpacity={0.78} />
      <SceneBox cameraScale={cameraScale}>
        <div style={{fontSize: 54, fontWeight: 800, color: THEME.textPrimary, marginBottom: 20}}>
          {features.title}
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 24,
            marginBottom: 20,
          }}
        >
          {features.items.slice(0, 3).map((item, i) => {
            const focused = isCardFocused(i);
            return (
              <div
                key={i}
                style={{
                  background: focused ? 'rgba(30, 41, 59, 0.94)' : THEME.bgCard,
                  border: `3px solid ${focused ? THEME.cyan : THEME.borderStrong}`,
                  borderRadius: 22,
                  padding: '24px 26px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                  opacity: focused ? 1 : 0.45,
                  filter: focused ? 'none' : 'blur(1.5px)',
                  transform: `scale(${focused ? 1.03 : 0.96})`,
                  boxShadow: focused ? '0 18px 44px rgba(34, 211, 238, 0.25)' : 'none',
                }}
              >
                <div style={{color: THEME.cyan, fontSize: 26, fontWeight: 800}}>
                  POINT 0{i + 1}
                </div>
                <div
                  style={{
                    color: THEME.textPrimary,
                    fontSize: 38,
                    fontWeight: 800,
                    lineHeight: 1.24,
                  }}
                >
                  {item.title}
                </div>
                <div
                  style={{
                    color: THEME.textSecondary,
                    fontSize: 30,
                    fontWeight: 700,
                    lineHeight: 1.38,
                  }}
                >
                  {item.summary}
                </div>
              </div>
            );
          })}
        </div>
        <div
          style={{
            background: activeIndex >= 2 ? 'rgba(34, 211, 238, 0.2)' : 'rgba(34, 211, 238, 0.1)',
            border: `2px solid ${activeIndex >= 2 ? THEME.cyan : 'rgba(34, 211, 238, 0.4)'}`,
            borderRadius: 16,
            padding: '16px 24px',
            fontSize: 30,
            fontWeight: 800,
            lineHeight: 1.32,
            color: '#E0F2FE',
          }}
        >
          構成ポイント：{features.architectureNote}
        </div>
      </SceneBox>
    </AbsoluteFill>
  );
};

const QuickstartSlide: React.FC<SlideProps> = ({props, narrationOffset, narrationFrames}) => {
  const frame = useCurrentFrame();
  const {quickstart} = props.scenes;
  const {activeIndex, cameraScale} = getActiveLineState(
    frame,
    quickstart.dialogue,
    narrationOffset,
    narrationFrames,
  );

  // Line 0: neutral; Line 1: focus prerequisites (left); Line 2-3: focus terminal commands (right)
  const focusLeft = activeIndex === 1;
  const focusRight = activeIndex >= 2;

  return (
    <AbsoluteFill>
      <OmniClipLayer accent={THEME.emerald} dimOpacity={0.78} />
      <SceneBox cameraScale={cameraScale}>
        <div style={{fontSize: 54, fontWeight: 800, color: THEME.textPrimary, marginBottom: 20}}>
          {quickstart.title}
        </div>
        <div style={{display: 'grid', gridTemplateColumns: '0.82fr 1.18fr', gap: 28}}>
          <div
            style={{
              background: THEME.bgCard,
              border: `3px solid ${focusLeft ? THEME.emerald : THEME.border}`,
              borderRadius: 22,
              padding: '24px 28px',
              opacity: focusRight ? 0.56 : 1,
              transform: `scale(${focusLeft ? 1.03 : focusRight ? 0.98 : 1})`,
              boxShadow: focusLeft ? '0 18px 44px rgba(16, 185, 129, 0.28)' : 'none',
            }}
          >
            <div style={{fontSize: 32, fontWeight: 800, color: THEME.emerald, marginBottom: 16}}>
              前提条件
            </div>
            <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
              {quickstart.prerequisites.slice(0, 4).map((p, i) => (
                <div
                  key={i}
                  style={{fontSize: 32, fontWeight: 800, color: THEME.textPrimary, lineHeight: 1.34}}
                >
                  <span style={{color: THEME.emerald, marginRight: 10}}>✓</span>
                  {p}
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              background: '#060A14',
              border: `3px solid ${focusRight ? THEME.cyan : THEME.borderStrong}`,
              borderRadius: 22,
              overflow: 'hidden',
              opacity: focusLeft ? 0.48 : 1,
              filter: focusLeft ? 'blur(1.5px)' : 'none',
              transform: `scale(${focusRight ? 1.025 : focusLeft ? 0.98 : 1})`,
              boxShadow: focusRight
                ? '0 22px 54px rgba(34, 211, 238, 0.3)'
                : '0 20px 48px rgba(0,0,0,0.45)',
            }}
          >
            <div
              style={{
                background: '#111827',
                padding: '12px 22px',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                borderBottom: `1.5px solid ${THEME.border}`,
              }}
            >
              <span style={{width: 15, height: 15, borderRadius: 99, background: '#EF4444'}} />
              <span style={{width: 15, height: 15, borderRadius: 99, background: '#F59E0B'}} />
              <span style={{width: 15, height: 15, borderRadius: 99, background: '#10B981'}} />
              <span
                style={{
                  marginLeft: 12,
                  color: THEME.textSecondary,
                  fontSize: 24,
                  fontFamily: THEME.monoFamily,
                }}
              >
                terminal — quickstart
              </span>
            </div>
            <div style={{padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 16}}>
              {quickstart.commands.slice(0, 4).map((cmd, i) => (
                <div
                  key={i}
                  style={{
                    fontFamily: THEME.monoFamily,
                    fontSize: 34,
                    fontWeight: 700,
                    color: '#67E8F9',
                    background: 'rgba(30, 41, 59, 0.72)',
                    padding: '14px 20px',
                    borderRadius: 12,
                    borderLeft: `5px solid ${THEME.cyan}`,
                    lineHeight: 1.3,
                  }}
                >
                  $ {cmd}
                </div>
              ))}
              {quickstart.note ? (
                <div
                  style={{
                    color: THEME.textSecondary,
                    fontSize: 26,
                    fontWeight: 700,
                    marginTop: 4,
                    lineHeight: 1.35,
                  }}
                >
                  ※ {quickstart.note}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </SceneBox>
    </AbsoluteFill>
  );
};

const EvaluationSlide: React.FC<SlideProps> = ({props, narrationOffset, narrationFrames}) => {
  const frame = useCurrentFrame();
  const {evaluation} = props.scenes;
  const {activeIndex, cameraScale} = getActiveLineState(
    frame,
    evaluation.dialogue,
    narrationOffset,
    narrationFrames,
  );

  // Line 0: "ただ、良いことばかりじゃないんです" -> focus Cons (right); Line 1: both; Line 2: focus Pros (left)
  const focusCons = activeIndex === 0;
  const focusPros = activeIndex >= 2;

  return (
    <AbsoluteFill>
      <OmniClipLayer accent={focusCons ? THEME.rose : THEME.amber} dimOpacity={0.78} />
      <SceneBox cameraScale={cameraScale}>
        <div style={{fontSize: 54, fontWeight: 800, color: THEME.textPrimary, marginBottom: 22}}>
          {evaluation.title}
        </div>

        <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 26}}>
          <div
            style={{
              background: 'rgba(16, 185, 129, 0.14)',
              border: `3px solid ${focusPros ? THEME.emerald : 'rgba(16, 185, 129, 0.45)'}`,
              borderRadius: 22,
              padding: '24px 28px',
              opacity: focusCons ? 0.36 : 1,
              filter: focusCons ? 'blur(2.5px)' : 'none',
              transform: `scale(${focusPros ? 1.03 : focusCons ? 0.97 : 1})`,
              boxShadow: focusPros ? '0 18px 46px rgba(16, 185, 129, 0.3)' : 'none',
            }}
          >
            <div style={{fontSize: 34, fontWeight: 800, color: '#6EE7B7', marginBottom: 16}}>
              強み・メリット（Pros）
            </div>
            <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
              {evaluation.pros.slice(0, 3).map((reason, i) => (
                <div
                  key={i}
                  style={{fontSize: 32, fontWeight: 800, color: THEME.textPrimary, lineHeight: 1.36}}
                >
                  <span style={{color: THEME.emerald, marginRight: 12}}>✓</span>
                  {reason}
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              background: focusCons ? 'rgba(245, 158, 11, 0.18)' : 'rgba(245, 158, 11, 0.12)',
              border: `3px solid ${focusCons ? '#FBBF24' : 'rgba(245, 158, 11, 0.45)'}`,
              borderRadius: 22,
              padding: '24px 28px',
              opacity: focusPros ? 0.56 : 1,
              transform: `scale(${focusCons ? 1.03 : focusPros ? 0.98 : 1})`,
              boxShadow: focusCons ? '0 18px 46px rgba(245, 158, 11, 0.34)' : 'none',
            }}
          >
            <div style={{fontSize: 34, fontWeight: 800, color: '#FCD34D', marginBottom: 16}}>
              注意点・向かない点（Cons）
            </div>
            <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
              {evaluation.cons.slice(0, 2).map((reason, i) => (
                <div
                  key={i}
                  style={{fontSize: 32, fontWeight: 800, color: THEME.textPrimary, lineHeight: 1.36}}
                >
                  <span style={{color: THEME.amber, marginRight: 12}}>!</span>
                  {reason}
                </div>
              ))}
            </div>
            {evaluation.relatedTools.length > 0 ? (
              <div style={{marginTop: 22}}>
                <div
                  style={{
                    fontSize: 24,
                    fontWeight: 800,
                    color: THEME.textSecondary,
                    marginBottom: 10,
                  }}
                >
                  関連・比較対象ツール
                </div>
                <div style={{display: 'flex', flexWrap: 'wrap', gap: 10}}>
                  {evaluation.relatedTools.slice(0, 5).map((t, i) => (
                    <span
                      key={i}
                      style={{
                        background: 'rgba(15, 23, 42, 0.88)',
                        border: `1.5px solid ${THEME.border}`,
                        color: THEME.textSecondary,
                        fontSize: 24,
                        fontWeight: 800,
                        padding: '6px 16px',
                        borderRadius: 999,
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
  const ctaPulse = activeIndex >= 1 ? 1 + Math.sin(frame * 0.22) * 0.025 : 1;

  return (
    <AbsoluteFill>
      <OmniClipLayer videoSrc={closing.omniVideo} accent={THEME.indigo} dimOpacity={0.56} />
      <SceneBox cameraScale={cameraScale}>
        <div
          style={{
            background: THEME.bgCard,
            border: `2.5px solid ${THEME.borderStrong}`,
            borderRadius: 28,
            padding: '40px 52px',
            maxWidth: 1580,
            margin: '0 auto',
            textAlign: 'center',
          }}
        >
          <div style={{color: THEME.cyan, fontSize: 32, fontWeight: 800, marginBottom: 16}}>
            {closing.title}
          </div>
          <div
            style={{
              color: THEME.textPrimary,
              fontSize: 48,
              fontWeight: 800,
              lineHeight: 1.38,
              marginBottom: 28,
            }}
          >
            {closing.summary}
          </div>
          <div
            style={{
              display: 'inline-block',
              background: `linear-gradient(135deg, ${THEME.indigo}, ${THEME.cyan})`,
              color: '#fff',
              fontSize: 36,
              fontWeight: 800,
              padding: '18px 44px',
              borderRadius: 999,
              transform: `scale(${ctaPulse})`,
              boxShadow: '0 10px 30px rgba(99, 102, 241, 0.45)',
            }}
          >
            {closing.cta}
          </div>
        </div>
      </SceneBox>
    </AbsoluteFill>
  );
};

export const ToolOverviewVideo: React.FC<ToolVideoProps> = (props) => {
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
  });

  const mainChapters = chapters.filter((c) => c.id !== 'opener' && c.id !== 'ending');
  const openerChapter = chapters.find((c) => c.id === 'opener');

  // Collect all BGM brief silence windows ("一瞬無音→ドン") from opener + body DialogueLines
  const bgmMuteRanges: Array<[number, number]> = [];
  if (openerChapter) {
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
    ? `OSS / ${props.meta.startingPrice}`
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
      {chapters.map((ch) => {
        if (ch.id === 'opener') {
          return (
            <Sequence key={ch.id} from={ch.from} durationInFrames={ch.durationInFrames}>
              <OpenerHookSlide props={props} />
            </Sequence>
          );
        }
        if (ch.id === 'ending') {
          return (
            <Sequence key={ch.id} from={ch.from} durationInFrames={ch.durationInFrames}>
              <EndingOutroSlide props={props} />
            </Sequence>
          );
        }

        const mainIdx = mainChapters.findIndex((m) => m.id === ch.id);
        const lineList = dialogues[mainIdx] ?? [];
        const hasLineAudio = lineList.some((l) => Boolean(l.audioFile));

        return (
          <Sequence key={ch.id} from={ch.from} durationInFrames={ch.durationInFrames}>
            {renderMainScene(ch, mainIdx)}
            <DialogueCueLayer
              dialogue={lineList}
              narrationOffset={ch.narrationOffset}
              narrationFrames={ch.narrationFrames}
              lead={props.characters.lead}
              junior={props.characters.junior}
              seConfig={props.audio.se}
              enableAutoStepPop={ch.id !== 'intro' && ch.id !== 'closing'}
            />
            <CharacterStage
              lead={props.characters.lead}
              junior={props.characters.junior}
              dialogue={dialogues[mainIdx]}
              narrationOffset={ch.narrationOffset}
              narrationFrames={ch.narrationFrames}
              hideAvatars={ch.id === 'intro'}
            />
            {mainIdx > 0 ? (
              <Sequence from={0} durationInFrames={15}>
                <Audio src={resolveSeSrc(props.audio.se?.whoosh, SE_WHOOSH)} volume={0.28} />
              </Sequence>
            ) : (
              <Sequence from={4} durationInFrames={22}>
                <Audio src={resolveSeSrc(props.audio.se?.chime, SE_CHIME)} volume={0.32} />
              </Sequence>
            )}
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
        />
      ) : null}

      <Bgm src={props.audio.bgm} volume={0.14} muteRanges={bgmMuteRanges} />
    </AbsoluteFill>
  );
};
