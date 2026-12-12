import {ChapterId, ChapterTiming, DialogueLine, FPS, LineTiming} from './types';

export const DEFAULT_LINE_PAUSE_SEC = 0.28;
export const DEFAULT_OPENER_SEC = 2.8;
export const DEFAULT_ENDING_SEC = 4.5;

export const MAIN_CHAPTER_DEFS: {
  id: Exclude<ChapterId, 'opener' | 'ending'>;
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

export const CHAPTER_DEFS = MAIN_CHAPTER_DEFS;

export type TimingOptions = {
  openerSec?: number | null;
  endingSec?: number | null;
};

export const hasPerLineDurations = (dialogue?: DialogueLine[]): boolean =>
  Array.isArray(dialogue) &&
  dialogue.length > 0 &&
  dialogue.some((l) => typeof l.durationSec === 'number' && Number.isFinite(l.durationSec) && l.durationSec > 0);

export const computeDialogueFrames = (dialogue: DialogueLine[]): number => {
  let total = 0;
  for (let i = 0; i < dialogue.length; i++) {
    const line = dialogue[i];
    const sec =
      typeof line.durationSec === 'number' && Number.isFinite(line.durationSec) && line.durationSec > 0
        ? line.durationSec
        : Math.max(1.8, line.text.length * 0.14);
    const audioFrames = Math.ceil(sec * FPS);
    const pauseSec = i < dialogue.length - 1 ? (line.pauseAfterSec ?? DEFAULT_LINE_PAUSE_SEC) : 0;
    const pauseFrames = Math.round(pauseSec * FPS);
    total += audioFrames + pauseFrames;
  }
  return total;
};

export const computeLineTimings = (
  dialogue: DialogueLine[] = [],
  narrationOffset: number,
  narrationFrames: number,
): LineTiming[] => {
  if (dialogue.length === 0) return [];

  if (hasPerLineDurations(dialogue)) {
    let cursor = narrationOffset;
    return dialogue.map((line, i) => {
      const sec =
        typeof line.durationSec === 'number' && Number.isFinite(line.durationSec) && line.durationSec > 0
          ? line.durationSec
          : Math.max(1.8, line.text.length * 0.14);
      const audioFrames = Math.ceil(sec * FPS);
      const pauseSec = i < dialogue.length - 1 ? (line.pauseAfterSec ?? DEFAULT_LINE_PAUSE_SEC) : 0;
      const pauseFrames = Math.round(pauseSec * FPS);
      const durationFrames = audioFrames + pauseFrames;
      const item: LineTiming = {
        line,
        startFrame: cursor,
        audioFrames,
        durationFrames,
      };
      cursor += durationFrames;
      return item;
    });
  }

  const totalChars = dialogue.reduce((s, l) => s + Math.max(1, l.text.length), 0);
  let cursor = narrationOffset;
  return dialogue.map((line, i) => {
    const span =
      i === dialogue.length - 1
        ? Math.max(1, narrationOffset + narrationFrames - cursor)
        : Math.max(1, Math.round((Math.max(1, line.text.length) / totalChars) * narrationFrames));
    const item: LineTiming = {
      line,
      startFrame: cursor,
      audioFrames: span,
      durationFrames: span,
    };
    cursor += span;
    return item;
  });
};

export const computeChapterTimings = (
  segmentDurations: (number | null)[] = [],
  sceneDialogues?: (DialogueLine[] | undefined)[],
  options?: TimingOptions,
): ChapterTiming[] => {
  const chapters: ChapterTiming[] = [];
  let cursor = 0;

  if (typeof options?.openerSec === 'number' && options.openerSec > 0) {
    const durationInFrames = Math.round(options.openerSec * FPS);
    chapters.push({
      id: 'opener',
      label: '冒頭フック',
      from: cursor,
      durationInFrames,
      narrationOffset: 0,
      narrationFrames: 0,
    });
    cursor += durationInFrames;
  }

  for (let i = 0; i < MAIN_CHAPTER_DEFS.length; i++) {
    const def = MAIN_CHAPTER_DEFS[i];
    const dialogue = sceneDialogues?.[i];
    const usePerLine = hasPerLineDurations(dialogue);
    const sec = segmentDurations[i];
    const hasSegmentAudio = typeof sec === 'number' && Number.isFinite(sec) && sec > 0;

    let narrationFrames: number;
    let durationInFrames: number;

    if (usePerLine && dialogue) {
      narrationFrames = computeDialogueFrames(dialogue);
      durationInFrames = Math.max(
        Math.round(def.minSeconds * FPS),
        def.narrationOffsetFrames + narrationFrames + Math.round(def.tailPadSeconds * FPS),
      );
    } else if (hasSegmentAudio) {
      narrationFrames = Math.ceil(sec * FPS);
      durationInFrames = Math.max(
        Math.round(def.minSeconds * FPS),
        def.narrationOffsetFrames + narrationFrames + Math.round(def.tailPadSeconds * FPS),
      );
    } else {
      narrationFrames = Math.round((def.defaultSeconds - def.tailPadSeconds) * FPS) - def.narrationOffsetFrames;
      durationInFrames = Math.round(def.defaultSeconds * FPS);
    }

    chapters.push({
      id: def.id,
      label: def.label,
      from: cursor,
      durationInFrames,
      narrationOffset: def.narrationOffsetFrames,
      narrationFrames,
    });
    cursor += durationInFrames;
  }

  if (typeof options?.endingSec === 'number' && options.endingSec > 0) {
    const durationInFrames = Math.round(options.endingSec * FPS);
    chapters.push({
      id: 'ending',
      label: 'エンディング',
      from: cursor,
      durationInFrames,
      narrationOffset: 0,
      narrationFrames: 0,
    });
    cursor += durationInFrames;
  }

  return chapters;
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
