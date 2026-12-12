import {ChapterTiming, FPS} from './types';

export const CHAPTER_DEFS: {
  id: ChapterTiming['id'];
  label: string;
  defaultSeconds: number;
  minSeconds: number;
  narrationOffsetFrames: number;
  tailPadSeconds: number;
}[] = [
  {id: 'intro', label: 'オープニング・キャラ紹介', defaultSeconds: 15, minSeconds: 8, narrationOffsetFrames: 12, tailPadSeconds: 0.8},
  {id: 'hook', label: '概要・結論', defaultSeconds: 18, minSeconds: 8, narrationOffsetFrames: 10, tailPadSeconds: 0.8},
  {id: 'problem', label: '課題と流れ', defaultSeconds: 22, minSeconds: 10, narrationOffsetFrames: 10, tailPadSeconds: 0.8},
  {id: 'features', label: '主要機能と仕組み', defaultSeconds: 26, minSeconds: 12, narrationOffsetFrames: 10, tailPadSeconds: 0.9},
  {id: 'quickstart', label: 'クイックスタート', defaultSeconds: 20, minSeconds: 10, narrationOffsetFrames: 10, tailPadSeconds: 0.8},
  {id: 'evaluation', label: '強みと注意点（Pros/Cons）', defaultSeconds: 22, minSeconds: 10, narrationOffsetFrames: 10, tailPadSeconds: 0.8},
  {id: 'closing', label: 'まとめ・レポート案内', defaultSeconds: 16, minSeconds: 8, narrationOffsetFrames: 10, tailPadSeconds: 1.2},
];

export const computeChapterTimings = (
  segmentDurations: (number | null)[] = [],
): ChapterTiming[] => {
  let cursor = 0;
  return CHAPTER_DEFS.map((def, i) => {
    const sec = segmentDurations[i];
    const hasAudio = typeof sec === 'number' && Number.isFinite(sec) && sec > 0;
    const narrationFrames = hasAudio
      ? Math.ceil(sec * FPS)
      : Math.round((def.defaultSeconds - def.tailPadSeconds) * FPS) - def.narrationOffsetFrames;
    const durationInFrames = hasAudio
      ? Math.max(
          Math.round(def.minSeconds * FPS),
          def.narrationOffsetFrames + narrationFrames + Math.round(def.tailPadSeconds * FPS),
        )
      : Math.round(def.defaultSeconds * FPS);

    const chapter: ChapterTiming = {
      id: def.id,
      label: def.label,
      from: cursor,
      durationInFrames,
      narrationOffset: def.narrationOffsetFrames,
      narrationFrames,
    };
    cursor += durationInFrames;
    return chapter;
  });
};

export const totalVideoFrames = (chapters: ChapterTiming[]): number =>
  chapters.reduce((sum, c) => sum + c.durationInFrames, 0);

export const formatTimestamp = (frames: number): string => {
  const totalSec = Math.floor(frames / FPS);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

export const buildYouTubeChapters = (chapters: ChapterTiming[]): string =>
  chapters.map((c) => `${formatTimestamp(c.from)} ${c.label}`).join('\n');
