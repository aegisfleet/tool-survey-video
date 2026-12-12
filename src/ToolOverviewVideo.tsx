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
import {CharacterProfile, DialogueLine, ToolVideoProps, resolveCharacterAvatar} from './types';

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

const getActiveDialogueLine = (
  frame: number,
  dialogue: DialogueLine[] = [],
  narrationOffset: number,
  narrationFrames: number,
): DialogueLine | null => {
  const timings = computeLineTimings(dialogue, narrationOffset, narrationFrames);
  if (timings.length === 0) return null;
  for (const t of timings) {
    if (frame < t.startFrame + t.durationFrames) return t.line;
  }
  return timings[timings.length - 1].line;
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

const IntroSlide: React.FC<{
  props: ToolVideoProps;
  narrationOffset: number;
  narrationFrames: number;
}> = ({props, narrationOffset, narrationFrames}) => {
  const frame = useCurrentFrame();
  const {intro} = props.scenes;
  const activeLine = getActiveDialogueLine(frame, intro.dialogue, narrationOffset, narrationFrames);
  const speaking = activeLine?.speaker ?? 'lead';

  return (
    <AbsoluteFill>
      <OmniClipLayer videoSrc={intro.omniVideo} accent={THEME.indigo} dimOpacity={0.56} />
      <SceneBox>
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
        <div style={{fontSize: 54, fontWeight: 800, color: THEME.textPrimary, marginBottom: 22}}>
          {evaluation.title}
        </div>

        <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 26}}>
          <div
            style={{
              background: 'rgba(16, 185, 129, 0.12)',
              border: `2.5px solid rgba(16, 185, 129, 0.5)`,
              borderRadius: 22,
              padding: '24px 28px',
            }}
          >
            <div style={{fontSize: 34, fontWeight: 800, color: '#6EE7B7', marginBottom: 16}}>
              強み・メリット（Pros）
            </div>
            <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
              {evaluation.pros.slice(0, 3).map((reason, i) => (
                <div key={i} style={{fontSize: 32, fontWeight: 800, color: THEME.textPrimary, lineHeight: 1.36}}>
                  <span style={{color: THEME.emerald, marginRight: 12}}>✓</span>
                  {reason}
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              background: 'rgba(245, 158, 11, 0.12)',
              border: `2.5px solid rgba(245, 158, 11, 0.5)`,
              borderRadius: 22,
              padding: '24px 28px',
            }}
          >
            <div style={{fontSize: 34, fontWeight: 800, color: '#FCD34D', marginBottom: 16}}>
              注意点・向かない点（Cons）
            </div>
            <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
              {evaluation.cons.slice(0, 2).map((reason, i) => (
                <div key={i} style={{fontSize: 32, fontWeight: 800, color: THEME.textPrimary, lineHeight: 1.36}}>
                  <span style={{color: THEME.amber, marginRight: 12}}>!</span>
                  {reason}
                </div>
              ))}
            </div>
            {evaluation.relatedTools.length > 0 ? (
              <div style={{marginTop: 22}}>
                <div style={{fontSize: 24, fontWeight: 800, color: THEME.textSecondary, marginBottom: 10}}>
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
    switch (ch.id) {
      case 'intro':
        return (
          <IntroSlide
            props={props}
            narrationOffset={ch.narrationOffset}
            narrationFrames={ch.narrationFrames}
          />
        );
      case 'hook':
        return <HookSlide props={props} />;
      case 'problem':
        return <ProblemSlide props={props} />;
      case 'features':
        return <FeaturesSlide props={props} />;
      case 'quickstart':
        return <QuickstartSlide props={props} />;
      case 'evaluation':
        return <EvaluationSlide props={props} />;
      case 'closing':
        return <ClosingSlide props={props} />;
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

      <Bgm
        src={props.audio.bgm}
        volume={0.14}
        muteRange={
          openerChapter
            ? [openerChapter.from + OPENER_SILENCE_START, openerChapter.from + OPENER_SILENCE_END]
            : undefined
        }
      />
    </AbsoluteFill>
  );
};
