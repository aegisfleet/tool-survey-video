import {
  type ChapterId,
  type ChapterTiming,
  type DialogueLine,
  FPS,
  type LineTiming,
  MAX_SHORTS_SEC,
} from './types';

export const DEFAULT_LINE_PAUSE_SEC = 0.28;
export const DEFAULT_SHORTS_LINE_PAUSE_SEC = 0.12;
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
  {
    id: 'intro',
    label: 'オープニング・キャラ紹介',
    defaultSeconds: 15,
    minSeconds: 8,
    narrationOffsetFrames: 6,
    tailPadSeconds: 0.8,
  },
  {
    id: 'hook',
    label: '概要・結論',
    defaultSeconds: 18,
    minSeconds: 8,
    narrationOffsetFrames: 10,
    tailPadSeconds: 0.8,
  },
  {
    id: 'problem',
    label: '課題と流れ',
    defaultSeconds: 22,
    minSeconds: 10,
    narrationOffsetFrames: 10,
    tailPadSeconds: 0.8,
  },
  {
    id: 'features',
    label: '主要機能と仕組み',
    defaultSeconds: 26,
    minSeconds: 12,
    narrationOffsetFrames: 10,
    tailPadSeconds: 0.9,
  },
  {
    id: 'quickstart',
    label: 'クイックスタート',
    defaultSeconds: 20,
    minSeconds: 10,
    narrationOffsetFrames: 10,
    tailPadSeconds: 0.8,
  },
  {
    id: 'evaluation',
    label: '強みと注意点（Pros/Cons）',
    defaultSeconds: 22,
    minSeconds: 10,
    narrationOffsetFrames: 10,
    tailPadSeconds: 0.8,
  },
  {
    id: 'closing',
    label: 'まとめ・レポート案内',
    defaultSeconds: 16,
    minSeconds: 8,
    narrationOffsetFrames: 10,
    tailPadSeconds: 1.2,
  },
];

export const CHAPTER_DEFS = MAIN_CHAPTER_DEFS;

export type TimingOptions = {
  openerSec?: number | null;
  endingSec?: number | null;
  chapterLabels?: Partial<Record<ChapterId, string>>;
};

export const hasPerLineDurations = (dialogue?: DialogueLine[]): boolean =>
  Array.isArray(dialogue) &&
  dialogue.length > 0 &&
  dialogue.some(
    (l) => typeof l.durationSec === 'number' && Number.isFinite(l.durationSec) && l.durationSec > 0,
  );

export const computeDialogueFrames = (
  dialogue: DialogueLine[],
  defaultPauseSec = DEFAULT_LINE_PAUSE_SEC,
): number => {
  let total = 0;
  for (let i = 0; i < dialogue.length; i++) {
    const line = dialogue[i];
    const sec =
      typeof line.durationSec === 'number' &&
      Number.isFinite(line.durationSec) &&
      line.durationSec > 0
        ? line.durationSec
        : Math.max(1.8, line.text.length * 0.14);
    const audioFrames = Math.ceil(sec * FPS);
    const pauseSec = i < dialogue.length - 1 ? (line.pauseAfterSec ?? defaultPauseSec) : 0;
    const pauseFrames = Math.round(pauseSec * FPS);
    total += audioFrames + pauseFrames;
  }
  return total;
};

export const computeLineTimings = (
  dialogue: DialogueLine[] = [],
  narrationOffset: number,
  narrationFrames: number,
  defaultPauseSec = DEFAULT_LINE_PAUSE_SEC,
): LineTiming[] => {
  if (dialogue.length === 0) return [];

  if (hasPerLineDurations(dialogue)) {
    let cursor = narrationOffset;
    return dialogue.map((line, i) => {
      const sec =
        typeof line.durationSec === 'number' &&
        Number.isFinite(line.durationSec) &&
        line.durationSec > 0
          ? line.durationSec
          : Math.max(1.8, line.text.length * 0.14);
      const audioFrames = Math.ceil(sec * FPS);
      const pauseSec = i < dialogue.length - 1 ? (line.pauseAfterSec ?? defaultPauseSec) : 0;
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
      label: options?.chapterLabels?.opener?.trim() || '冒頭フック',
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
      narrationFrames =
        Math.round((def.defaultSeconds - def.tailPadSeconds) * FPS) - def.narrationOffsetFrames;
      durationInFrames = Math.round(def.defaultSeconds * FPS);
    }

    chapters.push({
      id: def.id,
      label: options?.chapterLabels?.[def.id]?.trim() || def.label,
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
      label: options?.chapterLabels?.ending?.trim() || 'エンディング',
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

export type ShortsChapterId =
  'hook' | 'problem' | 'features' | 'quickstart' | 'evaluation' | 'closing';

const SHORTS_CHAPTER_DEFS: {
  id: ShortsChapterId;
  label: string;
  defaultSeconds: number;
  minSeconds: number;
  narrationOffsetFrames: number;
  tailPadSeconds: number;
}[] = [
  {
    id: 'hook',
    label: '概要・結論',
    defaultSeconds: 15,
    minSeconds: 6,
    narrationOffsetFrames: 2,
    tailPadSeconds: 0.12,
  },
  {
    id: 'problem',
    label: '課題と解決',
    defaultSeconds: 18,
    minSeconds: 8,
    narrationOffsetFrames: 2,
    tailPadSeconds: 0.12,
  },
  {
    id: 'features',
    label: '主要機能',
    defaultSeconds: 22,
    minSeconds: 8,
    narrationOffsetFrames: 2,
    tailPadSeconds: 0.12,
  },
  {
    id: 'quickstart',
    label: 'クイックスタート',
    defaultSeconds: 16,
    minSeconds: 6,
    narrationOffsetFrames: 2,
    tailPadSeconds: 0.12,
  },
  {
    id: 'evaluation',
    label: '強みと注意点',
    defaultSeconds: 20,
    minSeconds: 8,
    narrationOffsetFrames: 2,
    tailPadSeconds: 0.12,
  },
  {
    id: 'closing',
    label: 'まとめ・本編案内',
    defaultSeconds: 12,
    minSeconds: 6,
    narrationOffsetFrames: 2,
    tailPadSeconds: 0.45,
  },
];

// Filter & map dialogue lines for 9:16 Shorts (shared by Root.tsx metadata & ToolShortsVideo)
export const filterShortsDialogue = (lines?: DialogueLine[]): DialogueLine[] | undefined =>
  lines
    ? lines
        .filter((l) => !l.shortsExclude)
        .map((l) => ({
          ...l,
          text: l.shortsText ?? l.text,
          audioFile: l.shortsAudioFile ?? l.audioFile,
          durationSec: l.shortsDurationSec ?? l.durationSec,
        }))
    : undefined;

// Trim priority when total exceeds YouTube Shorts 3-minute hard cap (175s safety ceiling)
const SHORTS_DROP_ORDER: ShortsChapterId[] = ['quickstart', 'problem', 'closing'];

export const computeShortsChapterTimings = (
  dialoguesById: Partial<Record<ShortsChapterId, DialogueLine[] | undefined>>,
  options?: {
    openerSec?: number | null;
    maxSeconds?: number;
    chapterLabels?: Partial<Record<ChapterId, string>>;
  },
): ChapterTiming[] => {
  const maxFrames = Math.round((options?.maxSeconds ?? MAX_SHORTS_SEC) * FPS);
  const included = new Set<ShortsChapterId>(SHORTS_CHAPTER_DEFS.map((d) => d.id));

  const build = (): ChapterTiming[] => {
    const chapters: ChapterTiming[] = [];
    let cursor = 0;

    if (typeof options?.openerSec === 'number' && options.openerSec > 0) {
      const durationInFrames = Math.round(options.openerSec * FPS);
      chapters.push({
        id: 'opener',
        label: options?.chapterLabels?.opener?.trim() || '冒頭フック',
        from: cursor,
        durationInFrames,
        narrationOffset: 0,
        narrationFrames: 0,
      });
      cursor += durationInFrames;
    }

    for (const def of SHORTS_CHAPTER_DEFS) {
      if (!included.has(def.id)) continue;
      const dialogue = dialoguesById[def.id];
      // Omit chapters whose dialogue was explicitly excluded for Shorts (empty array)
      // rather than falling back to a silent defaultSeconds frozen screen.
      if (Array.isArray(dialogue) && dialogue.length === 0) continue;
      const usePerLine = hasPerLineDurations(dialogue);
      let narrationFrames: number;
      let durationInFrames: number;
      if (usePerLine && dialogue) {
        narrationFrames = computeDialogueFrames(dialogue, DEFAULT_SHORTS_LINE_PAUSE_SEC);
        // Fit chapter tightly to actual per-line Shorts audio so short chapters
        // (e.g. a 1-line 5.5s problem scene) do not freeze in silence up to minSeconds.
        durationInFrames =
          def.narrationOffsetFrames + narrationFrames + Math.round(def.tailPadSeconds * FPS);
      } else {
        narrationFrames =
          Math.round((def.defaultSeconds - def.tailPadSeconds) * FPS) - def.narrationOffsetFrames;
        durationInFrames = Math.round(def.defaultSeconds * FPS);
      }
      chapters.push({
        id: def.id,
        label: options?.chapterLabels?.[def.id]?.trim() || def.label,
        from: cursor,
        durationInFrames,
        narrationOffset: def.narrationOffsetFrames,
        narrationFrames,
      });
      cursor += durationInFrames;
    }
    return chapters;
  };

  let chapters = build();
  for (const dropId of SHORTS_DROP_ORDER) {
    if (totalVideoFrames(chapters) <= maxFrames) break;
    included.delete(dropId);
    chapters = build();
  }
  return chapters;
};
