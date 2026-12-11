export const WIDTH = 1920;
export const HEIGHT = 1080;
export const FPS = 30;

export type SpeakerRole = 'lead' | 'junior';

export type DialogueLine = {
  speaker: SpeakerRole;
  text: string;
};

export type CharacterProfile = {
  name: string;
  roleLabel: string;
  avatar: string;
  accentColor: string;
};

export type FeatureItem = {
  title: string;
  summary: string;
};

export type PointItem = {
  point: number;
  reason: string;
};

export type ToolVideoProps = {
  meta: {
    toolName: string;
    toolReading: string;
    category: string;
    developer: string;
    officialSite: string;
    reportUrl?: string;
    isOss: boolean;
    hasFreePlan: boolean;
    startingPrice: string;
    score: number;
    latestHighlight?: string;
    targetUsers?: string[];
  };
  characters: {
    lead: CharacterProfile;
    junior: CharacterProfile;
  };
  scenes: {
    hook: {
      headline: string;
      subheadline: string;
      highlights: string[];
      omniVideo?: string;
      dialogue?: DialogueLine[];
    };
    problem: {
      title: string;
      painPoints: string[];
      solutionSteps: string[];
      dialogue?: DialogueLine[];
    };
    features: {
      title: string;
      items: FeatureItem[];
      architectureNote: string;
      dialogue?: DialogueLine[];
    };
    quickstart: {
      title: string;
      prerequisites: string[];
      commands: string[];
      note?: string;
      dialogue?: DialogueLine[];
    };
    evaluation: {
      title: string;
      score: number;
      plusPoints: PointItem[];
      minusPoints: PointItem[];
      relatedTools: string[];
      dialogue?: DialogueLine[];
    };
    closing: {
      title: string;
      summary: string;
      cta: string;
      omniVideo?: string;
      dialogue?: DialogueLine[];
    };
  };
  audio: {
    bgm?: string;
    narrationSegments?: (string | null)[];
    segmentDurations?: (number | null)[];
  };
  durationInFrames?: number;
};

export type ChapterTiming = {
  id: 'hook' | 'problem' | 'features' | 'quickstart' | 'evaluation' | 'closing';
  label: string;
  from: number;
  durationInFrames: number;
  narrationOffset: number;
  narrationFrames: number;
};
