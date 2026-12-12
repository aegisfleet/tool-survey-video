import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {Bgm} from './components/Bgm';
import {CharacterStage} from './components/CharacterStage';
import {OmniClipLayer} from './components/OmniClipLayer';
import {SlideChrome} from './components/SlideChrome';
import {useLoadFonts} from './fonts';
import {SE_CHIME, SE_WHOOSH} from './se';
import {THEME} from './theme';
import {computeChapterTimings} from './timing';
import {ToolVideoProps} from './types';

const SceneBox: React.FC<{children: React.ReactNode}> = ({children}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const enter = spring({frame, fps, config: {damping: 18, stiffness: 180}, durationInFrames: 18});
  return (
    <div
      style={{
        position: 'absolute',
        top: 108,
        left: 48,
        right: 48,
        bottom: 238,
        transform: `translateY(${interpolate(enter, [0, 1], [24, 0])}px)`,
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

const HookSlide: React.FC<{props: ToolVideoProps}> = ({props}) => {
  const {meta, scenes} = props;
  return (
    <AbsoluteFill>
      <OmniClipLayer videoSrc={scenes.hook.omniVideo} accent={THEME.indigo} dimOpacity={0.52} />
      <SceneBox>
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
          {scenes.hook.omniVideo ? (
            <span
              style={{
                background: 'rgba(34, 211, 238, 0.2)',
                border: `2px solid ${THEME.cyan}`,
                color: '#CFFAFE',
                fontSize: 26,
                fontWeight: 800,
                padding: '8px 22px',
                borderRadius: 999,
              }}
            >
              Gemini Omni OP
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
          {scenes.hook.highlights.slice(0, 3).map((h, i) => (
            <div
              key={i}
              style={{
                flex: 1,
                background: THEME.bgCard,
                border: `2px solid ${THEME.borderStrong}`,
                borderRadius: 20,
                padding: '22px 26px',
                fontSize: 34,
                fontWeight: 800,
                lineHeight: 1.32,
                color: THEME.textPrimary,
              }}
            >
              <span style={{color: THEME.cyan, marginRight: 10}}>✦</span>
              {h}
            </div>
          ))}
        </div>
      </SceneBox>
    </AbsoluteFill>
  );
};

const ProblemSlide: React.FC<{props: ToolVideoProps}> = ({props}) => {
  const {problem} = props.scenes;
  return (
    <AbsoluteFill>
      <OmniClipLayer accent={THEME.rose} dimOpacity={0.76} />
      <SceneBox>
        <div style={{fontSize: 54, fontWeight: 800, color: THEME.textPrimary, marginBottom: 20}}>
          {problem.title}
        </div>
        <div style={{display: 'grid', gridTemplateColumns: '1fr 1.12fr', gap: 28}}>
          <div
            style={{
              background: 'rgba(244, 63, 94, 0.12)',
              border: `2.5px solid rgba(244, 63, 94, 0.52)`,
              borderRadius: 22,
              padding: '24px 28px',
            }}
          >
            <div style={{fontSize: 34, fontWeight: 800, color: '#FDA4AF', marginBottom: 16}}>
              従来の AI 調査の課題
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
              background: THEME.bgCard,
              border: `2.5px solid ${THEME.borderStrong}`,
              borderRadius: 22,
              padding: '24px 28px',
            }}
          >
            <div style={{fontSize: 34, fontWeight: 800, color: THEME.cyan, marginBottom: 16}}>
              {props.meta.toolName} の解決フロー
            </div>
            <div style={{display: 'flex', flexDirection: 'column', gap: 12}}>
              {problem.solutionSteps.slice(0, 4).map((s, i) => (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 16,
                    background: 'rgba(99, 102, 241, 0.16)',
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
                  <span style={{fontSize: 32, fontWeight: 800, color: THEME.textPrimary, lineHeight: 1.28}}>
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

const FeaturesSlide: React.FC<{props: ToolVideoProps}> = ({props}) => {
  const {features} = props.scenes;
  return (
    <AbsoluteFill>
      <OmniClipLayer accent={THEME.cyan} dimOpacity={0.78} />
      <SceneBox>
        <div style={{fontSize: 54, fontWeight: 800, color: THEME.textPrimary, marginBottom: 20}}>
          {features.title}
        </div>
        <div style={{display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 24, marginBottom: 20}}>
          {features.items.slice(0, 3).map((item, i) => (
            <div
              key={i}
              style={{
                background: THEME.bgCard,
                border: `2.5px solid ${THEME.borderStrong}`,
                borderRadius: 22,
                padding: '24px 26px',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div style={{color: THEME.cyan, fontSize: 26, fontWeight: 800}}>
                POINT 0{i + 1}
              </div>
              <div style={{color: THEME.textPrimary, fontSize: 38, fontWeight: 800, lineHeight: 1.24}}>
                {item.title}
              </div>
              <div style={{color: THEME.textSecondary, fontSize: 30, fontWeight: 700, lineHeight: 1.38}}>
                {item.summary}
              </div>
            </div>
          ))}
        </div>
        <div
          style={{
            background: 'rgba(34, 211, 238, 0.12)',
            border: `2px solid rgba(34, 211, 238, 0.45)`,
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

const QuickstartSlide: React.FC<{props: ToolVideoProps}> = ({props}) => {
  const {quickstart} = props.scenes;
  return (
    <AbsoluteFill>
      <OmniClipLayer accent={THEME.emerald} dimOpacity={0.78} />
      <SceneBox>
        <div style={{fontSize: 54, fontWeight: 800, color: THEME.textPrimary, marginBottom: 20}}>
          {quickstart.title}
        </div>
        <div style={{display: 'grid', gridTemplateColumns: '0.82fr 1.18fr', gap: 28}}>
          <div
            style={{
              background: THEME.bgCard,
              border: `2px solid ${THEME.border}`,
              borderRadius: 22,
              padding: '24px 28px',
            }}
          >
            <div style={{fontSize: 32, fontWeight: 800, color: THEME.emerald, marginBottom: 16}}>
              前提条件
            </div>
            <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
              {quickstart.prerequisites.slice(0, 4).map((p, i) => (
                <div key={i} style={{fontSize: 32, fontWeight: 800, color: THEME.textPrimary, lineHeight: 1.34}}>
                  <span style={{color: THEME.emerald, marginRight: 10}}>✓</span>
                  {p}
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              background: '#060A14',
              border: `2.5px solid ${THEME.borderStrong}`,
              borderRadius: 22,
              overflow: 'hidden',
              boxShadow: '0 20px 48px rgba(0,0,0,0.45)',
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
              <span style={{marginLeft: 12, color: THEME.textSecondary, fontSize: 24, fontFamily: THEME.monoFamily}}>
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
                <div style={{color: THEME.textSecondary, fontSize: 26, fontWeight: 700, marginTop: 4, lineHeight: 1.35}}>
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

const EvaluationSlide: React.FC<{props: ToolVideoProps}> = ({props}) => {
  const {evaluation} = props.scenes;
  return (
    <AbsoluteFill>
      <OmniClipLayer accent={THEME.amber} dimOpacity={0.78} />
      <SceneBox>
        <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18}}>
          <div style={{fontSize: 54, fontWeight: 800, color: THEME.textPrimary}}>
            {evaluation.title}
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              gap: 12,
              background: 'rgba(16, 185, 129, 0.18)',
              border: `2.5px solid ${THEME.emerald}`,
              borderRadius: 18,
              padding: '8px 28px',
            }}
          >
            <span style={{fontSize: 28, fontWeight: 800, color: THEME.emerald}}>総合スコア</span>
            <span style={{fontSize: 64, fontWeight: 800, color: '#fff'}}>{evaluation.score}</span>
            <span style={{fontSize: 28, fontWeight: 700, color: THEME.textMuted}}>/ 100</span>
          </div>
        </div>

        <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 26}}>
          <div
            style={{
              background: 'rgba(16, 185, 129, 0.12)',
              border: `2.5px solid rgba(16, 185, 129, 0.5)`,
              borderRadius: 22,
              padding: '22px 26px',
            }}
          >
            <div style={{fontSize: 34, fontWeight: 800, color: '#6EE7B7', marginBottom: 14}}>
              強み・加点（Pros）
            </div>
            <div style={{display: 'flex', flexDirection: 'column', gap: 14}}>
              {evaluation.plusPoints.slice(0, 3).map((p, i) => (
                <div key={i} style={{fontSize: 31, fontWeight: 800, color: THEME.textPrimary, lineHeight: 1.34}}>
                  <span style={{color: THEME.emerald, marginRight: 10}}>+{p.point}</span>
                  {p.reason}
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              background: 'rgba(245, 158, 11, 0.12)',
              border: `2.5px solid rgba(245, 158, 11, 0.5)`,
              borderRadius: 22,
              padding: '22px 26px',
            }}
          >
            <div style={{fontSize: 34, fontWeight: 800, color: '#FCD34D', marginBottom: 14}}>
              注意点・減点（Cons）
            </div>
            <div style={{display: 'flex', flexDirection: 'column', gap: 14}}>
              {evaluation.minusPoints.slice(0, 2).map((m, i) => (
                <div key={i} style={{fontSize: 31, fontWeight: 800, color: THEME.textPrimary, lineHeight: 1.34}}>
                  <span style={{color: THEME.amber, marginRight: 10}}>{m.point}</span>
                  {m.reason}
                </div>
              ))}
            </div>
            {evaluation.relatedTools.length > 0 ? (
              <div style={{marginTop: 18, display: 'flex', flexWrap: 'wrap', gap: 10}}>
                {evaluation.relatedTools.slice(0, 4).map((t, i) => (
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
            ) : null}
          </div>
        </div>
      </SceneBox>
    </AbsoluteFill>
  );
};

const ClosingSlide: React.FC<{props: ToolVideoProps}> = ({props}) => {
  const {closing} = props.scenes;
  return (
    <AbsoluteFill>
      <OmniClipLayer videoSrc={closing.omniVideo} accent={THEME.indigo} dimOpacity={0.56} />
      <SceneBox>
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
  const chapters = computeChapterTimings(props.audio.segmentDurations ?? []);

  let activeIndex = 0;
  for (let i = 0; i < chapters.length; i++) {
    if (frame >= chapters[i].from) activeIndex = i;
  }

  const sceneNodes = [
    <HookSlide key="hook" props={props} />,
    <ProblemSlide key="problem" props={props} />,
    <FeaturesSlide key="features" props={props} />,
    <QuickstartSlide key="quickstart" props={props} />,
    <EvaluationSlide key="evaluation" props={props} />,
    <ClosingSlide key="closing" props={props} />,
  ];

  const dialogues = [
    props.scenes.hook.dialogue,
    props.scenes.problem.dialogue,
    props.scenes.features.dialogue,
    props.scenes.quickstart.dialogue,
    props.scenes.evaluation.dialogue,
    props.scenes.closing.dialogue,
  ];

  const segs = props.audio.narrationSegments ?? [];

  return (
    <AbsoluteFill style={{fontFamily: THEME.fontFamily, backgroundColor: THEME.bgDark}}>
      {chapters.map((ch, idx) => (
        <Sequence key={ch.id} from={ch.from} durationInFrames={ch.durationInFrames}>
          {sceneNodes[idx]}
          <CharacterStage
            lead={props.characters.lead}
            junior={props.characters.junior}
            dialogue={dialogues[idx]}
            narrationOffset={ch.narrationOffset}
            narrationFrames={ch.narrationFrames}
          />
          {idx > 0 ? (
            <Sequence from={0} durationInFrames={12}>
              <Audio src={SE_WHOOSH} volume={0.22} />
            </Sequence>
          ) : (
            <Sequence from={4} durationInFrames={15}>
              <Audio src={SE_CHIME} volume={0.25} />
            </Sequence>
          )}
          {segs[idx] ? (
            <Sequence from={ch.narrationOffset}>
              <Audio src={staticFile(segs[idx]!)} volume={1.35} />
            </Sequence>
          ) : null}
        </Sequence>
      ))}

      <SlideChrome
        toolName={props.meta.toolName}
        category={props.meta.category}
        score={props.meta.score}
        chapters={chapters}
        activeIndex={activeIndex}
      />

      <Bgm src={props.audio.bgm} volume={0.14} />
    </AbsoluteFill>
  );
};
