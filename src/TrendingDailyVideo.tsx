import type React from 'react';
import {AbsoluteFill, Audio, interpolate, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {Bgm} from './components/Bgm';
import {CharacterStage} from './components/CharacterStage';
import {useLoadFonts} from './fonts';
import {THEME} from './theme';
import {DEFAULT_LINE_PAUSE_SEC} from './timing';
import {type CharacterProfile, type DialogueLine, FPS} from './types';

export type TrendingTopic = {
  name: string;
  summary: string;
  tag?: string;
};

export type TrendingDialogueLine = DialogueLine & {
  /** TTS input with kana readings; falls back to text when omitted. */
  ttsText?: string;
  /** Index of the topic card highlighted while this line plays. */
  topicIndex?: number;
};

export type TrendingSection = {
  id: string;
  label: string;
  heading: string;
  topics: TrendingTopic[];
  dialogue: TrendingDialogueLine[];
};

export type TrendingDailyProps = {
  date: string;
  dateLabel: string;
  title: string;
  subtitle?: string;
  reportUrl?: string;
  characters: {
    lead: CharacterProfile;
    junior: CharacterProfile;
  };
  audio?: {
    bgm?: string;
    /** Seconds before the BGM loops; set near the track length for a dedicated full-length BGM. */
    bgmLoopDurationSec?: number;
    bgmLoopStartOffsetSec?: number;
    sectionSe?: string;
  };
  sections: TrendingSection[];
};

/** Silent head room at the start of each section (section title + SE). */
export const TRENDING_SECTION_HEAD_SEC = 0.6;
/** Silent tail after the last section. */
export const TRENDING_TAIL_SEC = 1.2;

const lineFrames = (line: TrendingDialogueLine, isLast: boolean): number => {
  const sec =
    typeof line.durationSec === 'number' && line.durationSec > 0
      ? line.durationSec
      : Math.max(1.8, line.text.length * 0.14);
  const pauseSec = isLast ? 0 : (line.pauseAfterSec ?? DEFAULT_LINE_PAUSE_SEC);
  return Math.ceil(sec * FPS) + Math.round(pauseSec * FPS);
};

export const trendingSectionFrames = (section: TrendingSection): number =>
  Math.round(TRENDING_SECTION_HEAD_SEC * FPS) +
  section.dialogue.reduce(
    (sum, line, i) => sum + lineFrames(line, i === section.dialogue.length - 1),
    0,
  );

export const trendingDurationFrames = (props: TrendingDailyProps): number =>
  props.sections.reduce((sum, section) => sum + trendingSectionFrames(section), 0) +
  Math.round(TRENDING_TAIL_SEC * FPS);

const CORAL = '#FF6B4A';
const CORAL_SOFT = 'rgba(255, 107, 74, 0.16)';
const TEAL = '#14B8A6';

const SectionSlide: React.FC<{
  props: TrendingDailyProps;
  section: TrendingSection;
  sectionIndex: number;
}> = ({props, section, sectionIndex}) => {
  const frame = useCurrentFrame();
  const headFrames = Math.round(TRENDING_SECTION_HEAD_SEC * FPS);
  const dialogueFrames = trendingSectionFrames(section) - headFrames;

  // Active topic follows the dialogue line currently playing.
  let cursor = headFrames;
  let activeTopic = section.dialogue[0]?.topicIndex ?? 0;
  for (let i = 0; i < section.dialogue.length; i++) {
    const line = section.dialogue[i];
    const frames = lineFrames(line, i === section.dialogue.length - 1);
    if (frame >= cursor && frame < cursor + frames) {
      activeTopic = line.topicIndex ?? activeTopic;
      break;
    }
    if (frame >= cursor + frames) {
      activeTopic = line.topicIndex ?? activeTopic;
    }
    cursor += frames;
  }

  const titleIn = interpolate(frame, [0, 14], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  let audioCursor = headFrames;
  const audioSequences = section.dialogue.map((line, i) => {
    const from = audioCursor;
    audioCursor += lineFrames(line, i === section.dialogue.length - 1);
    if (!line.audioFile) return null;
    return (
      <Sequence key={`${section.id}-audio-${i}`} from={from}>
        <Audio src={staticFile(line.audioFile)} volume={1} />
      </Sequence>
    );
  });

  return (
    <AbsoluteFill>
      {props.audio?.sectionSe ? (
        <Audio src={staticFile(props.audio.sectionSe)} volume={0.35} />
      ) : null}
      {audioSequences}

      {/* Header: date + series title */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          padding: '34px 64px 0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontFamily: "'M PLUS Rounded 1c', sans-serif",
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 18}}>
          <div
            style={{
              background: CORAL,
              color: '#FFFFFF',
              fontWeight: 800,
              fontSize: 34,
              padding: '6px 22px',
              borderRadius: 999,
            }}
          >
            {props.dateLabel}
          </div>
          <div style={{color: THEME.textPrimary, fontWeight: 800, fontSize: 40}}>{props.title}</div>
        </div>
        <div style={{color: THEME.textMuted, fontWeight: 700, fontSize: 28}}>
          {String(sectionIndex + 1).padStart(2, '0')} /{' '}
          {String(props.sections.length).padStart(2, '0')} {section.label}
        </div>
      </div>

      {/* Section heading + topic cards */}
      <div
        style={{
          position: 'absolute',
          top: 132,
          left: 64,
          right: 64,
          opacity: titleIn,
          transform: `translateY(${(1 - titleIn) * 18}px)`,
          fontFamily: "'M PLUS Rounded 1c', sans-serif",
        }}
      >
        <div style={{color: CORAL, fontWeight: 800, fontSize: 32, letterSpacing: 2}}>
          {section.label}
        </div>
        <div
          style={{
            color: THEME.textPrimary,
            fontWeight: 800,
            fontSize: 58,
            lineHeight: 1.25,
            marginTop: 6,
          }}
        >
          {section.heading}
        </div>
        <div style={{display: 'flex', gap: section.topics.length >= 3 ? 20 : 24, marginTop: 30}}>
          {section.topics.map((topic, i) => {
            const active = i === activeTopic;
            const dense = section.topics.length >= 3;
            return (
              <div
                key={`${section.id}-topic-${topic.name}`}
                style={{
                  flex: 1,
                  minWidth: 0,
                  background: active ? CORAL_SOFT : 'rgba(23, 33, 51, 0.82)',
                  border: `3px solid ${active ? CORAL : THEME.border}`,
                  borderRadius: 24,
                  padding: dense ? '24px 26px' : '32px 34px',
                  opacity: active ? 1 : 0.62,
                  transform: active ? 'translateY(-6px)' : 'translateY(0)',
                }}
              >
                <div
                  style={{
                    color: active ? CORAL : TEAL,
                    fontWeight: 800,
                    fontSize: dense ? 38 : 44,
                    lineHeight: 1.28,
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  {topic.name}
                </div>
                <div
                  style={{
                    color: THEME.textSecondary,
                    fontWeight: 700,
                    fontSize: dense ? 28 : 32,
                    lineHeight: 1.48,
                    marginTop: 12,
                    display: '-webkit-box',
                    WebkitLineClamp: 4,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  {topic.summary}
                </div>
                {topic.tag ? (
                  <div
                    style={{
                      display: 'inline-block',
                      marginTop: 16,
                      background: active ? CORAL : THEME.bgCardElevated,
                      color: active ? '#FFFFFF' : THEME.textSecondary,
                      fontWeight: 800,
                      fontSize: dense ? 23 : 25,
                      padding: '5px 18px',
                      borderRadius: 999,
                    }}
                  >
                    {topic.tag}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
        {(section.id === 'closing' || sectionIndex === props.sections.length - 1) &&
        props.reportUrl ? (
          <div
            style={{
              marginTop: 22,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 16,
              background: 'rgba(20, 184, 166, 0.14)',
              border: `2px solid ${TEAL}`,
              borderRadius: 999,
              padding: '10px 26px',
            }}
          >
            <span style={{color: TEAL, fontWeight: 800, fontSize: 24}}>
              詳細・出典は概要欄の元記事へ
            </span>
            <span style={{color: THEME.textPrimary, fontWeight: 700, fontSize: 24}}>
              {props.reportUrl.replace(/^https?:\/\//, '')}
            </span>
          </div>
        ) : null}
      </div>

      <CharacterStage
        lead={props.characters.lead}
        junior={props.characters.junior}
        dialogue={section.dialogue}
        narrationOffset={headFrames}
        narrationFrames={dialogueFrames}
        speakerAccents={{lead: CORAL, junior: TEAL}}
        modelKeys={{lead: 'meguru', junior: 'trebo'}}
      />
    </AbsoluteFill>
  );
};

export const TrendingDailyVideo: React.FC<TrendingDailyProps> = (props) => {
  useLoadFonts();
  let cursor = 0;
  const sequences = props.sections.map((section, i) => {
    const from = cursor;
    const duration = trendingSectionFrames(section);
    cursor += duration;
    return (
      <Sequence key={section.id} from={from} durationInFrames={duration}>
        <SectionSlide props={props} section={section} sectionIndex={i} />
      </Sequence>
    );
  });

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(1200px 700px at 18% 0%, rgba(255, 107, 74, 0.20), transparent 60%), radial-gradient(1100px 650px at 88% 12%, rgba(20, 184, 166, 0.16), transparent 60%), linear-gradient(180deg, ${THEME.bgDark} 0%, ${THEME.bgDeep} 100%)`,
      }}
    >
      <Bgm
        src={props.audio?.bgm}
        volume={0.1}
        loopDurationSec={props.audio?.bgmLoopDurationSec}
        loopStartOffsetSec={props.audio?.bgmLoopStartOffsetSec}
        loop={true}
        // BGMファイル（約170秒）より長い動画では、超過が僅差でもループしないと
        // 終盤のセリフ間で無音区間が生じるため、テール許容は最小限にする。
        minLoopTailSec={2}
      />
      {sequences}
    </AbsoluteFill>
  );
};
