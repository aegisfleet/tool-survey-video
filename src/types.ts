import type {ThemePreset} from './theme';

export const WIDTH = 1920;
export const HEIGHT = 1080;
export const SHORTS_WIDTH = 1080;
export const SHORTS_HEIGHT = 1920;
export const MAX_SHORTS_SEC = 175;
export const FPS = 30;

export type SpeakerRole = 'lead' | 'junior';

export type CharacterEmotion =
  | 'normal'
  | 'explain'
  | 'playful'
  | 'caution'
  | 'thinking'
  | 'surprised'
  | 'sparkle'
  | (string & {});

export type SeKind =
  | 'pageFlip'
  | 'good'
  | 'bad'
  | 'whoosh'
  | 'swoosh'
  | 'riser'
  | 'chime'
  | 'shimmer'
  | 'impact'
  | 'outro'
  | 'resolve'
  | 'pop'
  | 'tick'
  | 'type'
  | 'sparkle'
  | 'alert';

export type SeAudioConfig = Partial<Record<SeKind, string>>;

export type DialogueCutIn = {
  badge?: string;
  text: string;
  subtext?: string;
  tone?: 'accent' | 'ok' | 'warning' | 'surprise';
  durationSec?: number;
  delaySec?: number;
  side?: 'left' | 'right';
};

export type DialogueStamp = {
  bigText: string;
  label?: string;
  tone?: 'accent' | 'ok' | 'warning';
  durationSec?: number;
  delaySec?: number;
};

export type SlideFocusTarget =
  | 'both'
  | 'left'
  | 'right'
  | 'pros'
  | 'cons'
  | 'pain'
  | 'solution'
  | 'prerequisites'
  | 'commands'
  | 'feature-0'
  | 'feature-1'
  | 'feature-2'
  | 'features-0-1'
  | 'architecture'
  | 'code'
  | 'frameseek'
  | 'diffreview'
  | 'remotedesktop'
  | 'mesh3d'
  | 'audio3d'
  | 'arch3d'
  | 'radar3d'
  | 'cloth3d'
  | 'compare3d'
  | 'uispotlight'
  | 'videoshowcase';

export type DialogueLine = {
  speaker: SpeakerRole;
  text: string;
  emotion?: CharacterEmotion;
  mangaEmote?:
    | 'auto'
    | 'none'
    | 'lightbulb'
    | 'gloom'
    | 'sweat'
    | 'surprise'
    | 'question'
    | 'sparkle';
  gesture?:
    | 'auto'
    | 'none'
    | 'nod'
    | 'emphasize'
    | 'excited'
    | 'head_tilt'
    | 'shake_head'
    | 'wave'
    | 'deep_nod'
    | 'curious_lean'
    | 'look_slide'
    | 'slight_shrug'
    | 'confident_turn'
    | 'listen_react';
  audioFile?: string;
  durationSec?: number;
  pauseAfterSec?: number;
  se?: SeKind;
  cutIn?: DialogueCutIn;
  stamp?: DialogueStamp;
  cameraZoom?: number;
  bgmDropSec?: number;
  focus?: SlideFocusTarget;
  /** When true, this line plays in 16:9 landscape only and is omitted from 9:16 Shorts to stay under 175s. */
  shortsExclude?: boolean;
  /** Optional Shorts-only replacement subtitle text so transitions stay natural when intro or prior lines are skipped. */
  shortsText?: string;
  /** Optional Shorts-only replacement voice WAV matching shortsText (automatically staged at --shorts-tempo). */
  shortsAudioFile?: string;
  shortsDurationSec?: number;
  /** When true, marks this line as a standalone audio demo sample (skips host F0 pitch check). */
  isDemoAudio?: boolean;
};

export type DiagramIconKind =
  | 'user'
  | 'shield'
  | 'brain'
  | 'vm'
  | 'browser'
  | 'card'
  | 'phone'
  | 'device'
  | 'cloud'
  | 'code'
  | 'check'
  | 'cpu'
  | 'gpu'
  | 'layers'
  | 'memory'
  | 'terminal'
  | 'bot'
  | 'film'
  | 'html'
  | 'git-pr'
  | 'play';

export type DiagramNode = {
  id: string;
  label: string;
  sublabel?: string;
  icon?: DiagramIconKind;
  tone?: 'accent' | 'emerald' | 'indigo' | 'sky' | 'rose';
};

export type DiagramEdge = {
  from: string;
  to: string;
  label?: string;
  dashed?: boolean;
};

export type FlowDiagramSpec = {
  title?: string;
  nodes: DiagramNode[];
  edges?: DiagramEdge[];
  highlightByLine?: number[][];
};

export type ArchitectureLayerNode = {
  id: string;
  label: string;
  sublabel?: string;
  icon?: DiagramIconKind;
  tone?: 'accent' | 'emerald' | 'indigo' | 'sky' | 'rose';
  /** Relative horizontal width weight within its layer (default 1) */
  span?: number;
};

export type ArchitectureLayer = {
  id: string;
  label: string;
  tone?: 'accent' | 'emerald' | 'indigo' | 'sky' | 'rose';
  /** If true, this layer is enclosed inside the optional groupBox boundary */
  inGroupBox?: boolean;
  nodes: ArchitectureLayerNode[];
};

export type ArchitectureEdge = {
  id?: string;
  from: string;
  to: string;
  /** Short label rendered on the edge/packet (e.g. "svc #0x80", "Metal→Vulkan") */
  label?: string;
  tone?: 'accent' | 'emerald' | 'indigo' | 'sky' | 'rose';
  dashed?: boolean;
  bidirectional?: boolean;
};

export type ArchitectureStepHighlight = {
  /** Node IDs to highlight for this dialogue line (empty/omitted = highlight all) */
  nodes?: string[];
  /** Primary focal node ID(s) currently being explained (shows "▶ 解説中" spotlight badge) */
  focusNodes?: string[];
  /** Optional Shorts-only override when shortsText summarizes multiple services in one beat */
  shortsNodes?: string[];
  /** Optional Shorts-only focusNodes override */
  shortsFocusNodes?: string[];
  /** Optional Shorts-only header callout override */
  shortsCallout?: string;
  /** Edge IDs or "from->to" keys to animate packets on */
  edges?: string[];
  /** Emphasize the outer groupBox boundary on this step */
  highlightGroupBox?: boolean;
  /** Short status callout pill displayed in the diagram header */
  callout?: string;
  /** Optional alias for callout */
  label?: string;
};

export type ArchitectureDiagramSpec = {
  title?: string;
  groupBox?: {
    label: string;
    tone?: 'accent' | 'emerald' | 'indigo' | 'sky' | 'rose';
  };
  layers: ArchitectureLayer[];
  edges: ArchitectureEdge[];
  /** Indexed by dialogue line index in the scene */
  stepsByLine?: ArchitectureStepHighlight[];
  /** Subtle pan/zoom toward highlighted nodes when stepsByLine filters a subset (default true) */
  zoomToActive?: boolean;
};

export type SplitPipelineStep = {
  id: string;
  label: string;
  sublabel?: string;
  icon?: DiagramIconKind;
};

export type SplitPipelineLane = {
  badge: string;
  title: string;
  summaryTag?: string;
  tone?: 'accent' | 'emerald' | 'indigo' | 'sky' | 'rose';
  steps: SplitPipelineStep[];
};

export type SplitPipelineSpec = {
  title?: string;
  before: SplitPipelineLane;
  after: SplitPipelineLane;
};

export type FrameSeekStage = {
  label: string;
  frameNum: number;
  accent?: string;
  caption?: string;
};

export type FrameSeekDiagramSpec = {
  title?: string;
  sourceBadge?: string;
  sourceLines: string[];
  engineLabel: string;
  engineSublabel?: string;
  outputLabel: string;
  outputSublabel?: string;
  fps?: number;
  stages?: FrameSeekStage[];
};

export type LineTiming = {
  line: DialogueLine;
  startFrame: number;
  audioFrames: number;
  durationFrames: number;
};

export type CharacterProfile = {
  name: string;
  reading?: string;
  age?: string;
  roleLabel: string;
  bio?: string;
  /** Short role stance / focus note shown in the intro card bottom callout. */
  focusNote?: string;
  /** @deprecated Legacy catchphrase fallback when focusNote is omitted. */
  catchphrase?: string;
  avatar: string;
  avatars?: Record<string, string>;
  accentColor: string;
  ttsVoice?: string;
  ttsStyle?: string;
};

export const resolveCharacterAvatar = (profile: CharacterProfile, emotion?: string): string => {
  if (emotion && profile.avatars?.[emotion]) {
    return profile.avatars[emotion];
  }
  return profile.avatars?.normal ?? profile.avatar;
};

export type FeatureItem = {
  title: string;
  summary: string;
};

export type KpiItem = {
  value: number;
  prefix?: string;
  suffix?: string;
  label: string;
  sublabel?: string;
  tone?: 'accent' | 'emerald' | 'sky' | 'indigo' | 'rose';
};

export type UiSpotlightRegion = {
  /** Left position as percentage (0-100) of the screenshot */
  x: number;
  /** Top position as percentage (0-100) of the screenshot */
  y: number;
  /** Width as percentage (0-100) of the screenshot */
  w: number;
  /** Height as percentage (0-100) of the screenshot */
  h: number;
  label: string;
  tone?: 'accent' | 'emerald' | 'sky' | 'indigo' | 'rose';
  /** Dialogue line indices (0-based) during which this spotlight is active */
  lineIndices?: number[];
};

export type CodePreviewSpec = {
  /** Top file tab label, e.g. "MyVideo.tsx" */
  filename: string;
  /** Optional metadata badge on top-right, e.g. "30fps · WebGPU" */
  badge?: string;
  /** Short code lines (4–8 lines) shown in the left/top code pane */
  codeLines: string[];
  /** Live preview panel title, e.g. "Remotion Studio Live Preview" */
  previewTitle: string;
  /** Main kinetic headline rendered inside the live preview */
  previewHeadline: string;
  /** Optional subtitle below previewHeadline */
  previewSubtext?: string;
  /** Optional accent color (defaults to THEME.accent) */
  accent?: string;
  /** Preview style: 'video' renders Remotion frame counter & timeline; 'terminal' renders generic CLI status without video-editor UI. */
  previewKind?: 'video' | 'terminal';
  /** Optional custom status pill text for terminal mode (defaults to 'LIVE') */
  statusBadge?: string;
  /** Optional key-value output badges shown in terminal preview mode */
  metrics?: Array<{label: string; value: string}>;
};

export type AudioWave3DStageSpec = {
  id: string;
  step: string;
  label: string;
  sublabel: string;
  accent: string;
};

export type AudioTranscriptDemoSpec = {
  /** Dialogue line index (or array of indices) where the live ASR transcript HUD overlays the 3D wave stage */
  activeOnLineIndex: number | number[];
  /** Header badge e.g. 'LIVE WASM DEMO · ja.tzf (37 MiB)' */
  badge?: string;
  /** Input audio label e.g. '実測テスト音声（日本語 7.4秒 / CPU単体）' */
  inputLabel?: string;
  /** Actual transcribed text revealed progressively across the demo line */
  transcriptText: string;
  /** Optional secondary script variants (e.g. ひらがな / カタカナ) */
  variants?: Array<{label: string; text: string}>;
  /** Measured telemetry pill e.g. 'Wasm CPU 3.0秒 (2.5×RT)' */
  resultBadge?: string;
  /** Optional practical tip / before-after note */
  comparisonNote?: string;
};

export type ArchitectureStack3DLayer = {
  id: string;
  step: string;
  label: string;
  sublabel?: string;
  items?: string[];
  accent?: string;
  callout?: string;
};

export type ComparisonStage3DCellTone = 'good' | 'mid' | 'warn' | 'bad';

export type ComparisonStage3DCell = {
  badge: string;
  detail?: string;
  tone?: ComparisonStage3DCellTone;
};

export type ComparisonStage3DColumn = {
  id: string;
  name: string;
  tagline: string;
  accent: string;
  highlight?: boolean;
  pillarHeight?: number;
  cells: ComparisonStage3DCell[];
};

export type ComparisonStage3DAxis = {
  id: string;
  label: string;
  sublabel?: string;
  heights?: number[];
};

export type ComparisonStage3DSpec = {
  title?: string;
  telemetryBadge?: string;
  axes: ComparisonStage3DAxis[];
  columns: ComparisonStage3DColumn[];
  /** Active axis index per dialogue line (-1 highlights all axes in overview) */
  axisByLine?: number[];
};

export type DeformableCloth3DStageItem = {
  label: string;
  sublabel: string;
  metric?: string;
  callout?: string;
};

export type DeformableCloth3DSpec = {
  title: string;
  badge?: string;
  statusLabel?: string;
  stages: DeformableCloth3DStageItem[];
  lineStageMap?: number[];
};

export type SecurityRadar3DTone = 'critical' | 'warn' | 'info' | 'safe';

export type SecurityRadar3DNode = {
  label: string;
  detail?: string;
  status?: string;
  tone?: SecurityRadar3DTone;
};

export type SecurityRadar3DSpec = {
  title: string;
  badge?: string;
  statusLabel?: string;
  notice?: string;
  nodes: SecurityRadar3DNode[];
  lineNodeMap?: number[];
};

export type ArchitectureStack3DSpec = {
  title: string;
  footerNote?: string;
  layers?: ArchitectureStack3DLayer[];
  /** Active layer index per dialogue line (-1 highlights all layers in overview) */
  layerByLine?: number[];
};

export type AudioWave3DSpec = {
  title?: string;
  telemetryBadge?: string;
  stages?: AudioWave3DStageSpec[];
  /** Dialogue line index -> 3D stage index (0: Text, 1: CPU SIMD DiT, 2: DACVAE Decode, 3: Multi-format/API Output) */
  stageByLine?: number[];
  /** Optional live ASR/voice transcript HUD overlaid on the 3D acoustic wave stage */
  transcriptDemo?: AudioTranscriptDemoSpec;
};

export type MeshPipeline3DStageSpec = {
  id: string;
  step: string;
  label: string;
  sublabel: string;
  accent: string;
};

export type MeshPipeline3DSpec = {
  title?: string;
  stages?: MeshPipeline3DStageSpec[];
  /** Dialogue line index -> 3D stage index (0: Clay, 1: Quad, 2: PBR, 3: Rig X-Ray) */
  stageByLine?: number[];
};

export type RemoteDesktopDemoSpec = {
  title?: string;
  fpsBadge?: string;
  hostLabel: string;
  hostSizeBadge: string;
  engineBadge: string;
  hostUrl: string;
  tunnelLabel: string;
  tunnelSublabel: string;
  videoStreamLabel: string;
  inputStreamLabel: string;
  clientLabel: string;
  clientBadge: string;
};

export type UiSpotlightSpec = {
  src: string;
  caption?: string;
  /** Natural width/height ratio of the screenshot (default 1.6 = 16:10) to prevent horizontal stretching. */
  aspectRatio?: number;
  spotlights?: UiSpotlightRegion[];
};

export type VideoShowcaseClip = {
  /** Path under public/ (e.g. "media/openshorts/case-split.mp4") */
  src: string;
  /** Clip duration in seconds for deterministic <Loop durationInFrames> */
  durationSec: number;
  /** Short badge label (e.g. "SPLIT") */
  badge: string;
  /** Title displayed in the showcase monitor */
  title: string;
  /** Concise explanation of what viewers are seeing */
  caption: string;
  /** 'landscape' (16:9) or 'portrait' (9:16 phone frame) */
  orientation?: 'landscape' | 'portrait';
  /** Dialogue line indices (0-based) during which this clip is active */
  lineIndices?: number[];
};

export type VideoShowcaseSpec = {
  title?: string;
  clips: VideoShowcaseClip[];
};

export type ComparisonRating = 'excellent' | 'good' | 'fair' | 'poor';

export type ComparisonCell = {
  rating: ComparisonRating;
  note?: string;
};

export type ComparisonRow = {
  label: string;
  values: ComparisonCell[];
};

export type ComparisonMatrixSpec = {
  title?: string;
  columns: string[];
  rows: ComparisonRow[];
  /** Dialogue line index -> row indices (0-based) to highlight */
  highlightByLine?: number[][];
};

export type DiffReviewLine = {
  lineNo: number;
  kind: 'context' | 'add' | 'del';
  code: string;
  /** Highlight this line as a detected issue when the scan beam passes */
  issue?: {
    severity: 'HIGH' | 'MEDIUM' | 'INFO';
    title: string;
    detail: string;
    fix?: string;
  };
};

export type DiffReviewSpec = {
  title?: string;
  filename: string;
  branchBadge?: string;
  /** Token consumption comparison race (e.g. Generic AI 9.0x vs OCR 1.0x) */
  tokenRace: {
    baselineLabel: string;
    baselineValue: string;
    baselineSub: string;
    toolLabel: string;
    toolValue: string;
    toolSub: string;
    /** Ratio of tool tokens to baseline (e.g. 0.11 for 1/9) */
    toolRatio: number;
  };
  lines: DiffReviewLine[];
};

export type OpenerMetricShockSpec = {
  badge?: string;
  headline: string;
  leftLabel: string;
  leftValue: string;
  leftSub?: string;
  /** 0.0 - 1.0 bar width */
  leftRatio: number;
  rightLabel: string;
  rightValue: string;
  rightSub?: string;
  /** 0.0 - 1.0 bar width */
  rightRatio: number;
  verdictBadge?: string;
};

export type OpenerHookScene = {
  /** Enable commercial-grade Three.js/WebGL 3D stage backdrop (default true). */
  enable3D?: boolean;
  variant?: 'default' | 'metric-shock';
  metricShock?: OpenerMetricShockSpec;
  ngLabel?: string;
  ngQuestion: string;
  interruptBadge?: string;
  interruptText: string;
  okLabel?: string;
  okConclusion: string;
  okSubtext?: string;
  omniVideo?: string;
  omniVideoDurationSec?: number;
  audioFile?: string;
  audioSwitchRatio?: number;
  durationSec?: number;
};

export type EndingOutroScene = {
  heading: string;
  subheading?: string;
  nextVideoLabel?: string;
  reportTitle?: string;
  reportUrlLabel?: string;
  subscribeLabel?: string;
  omniVideo?: string;
  omniVideoDurationSec?: number;
  durationSec?: number;
};

export type ToolVideoProps = {
  meta: {
    toolName: string;
    toolReading: string;
    category: string;
    developer: string;
    officialSite: string;
    reportUrl?: string;
    relatedLinks?: Array<{label: string; url: string}>;
    isOss: boolean;
    hasFreePlan: boolean;
    startingPrice: string;
    latestHighlight?: string;
    targetUsers?: string[];
    themePreset?: ThemePreset;
    /** Optional custom chapter labels (especially for extra/article explainer episodes). */
    chapterLabels?: Partial<Record<ChapterId, string>>;
  };
  characters: {
    lead: CharacterProfile;
    junior: CharacterProfile;
  };
  scenes: {
    opener?: OpenerHookScene;
    intro: {
      title: string;
      subtitle: string;
      omniVideo?: string;
      omniVideoDurationSec?: number;
      dialogue?: DialogueLine[];
    };
    hook: {
      headline: string;
      subheadline: string;
      highlights: string[];
      kpis?: KpiItem[];
      illustration?: string;
      illustrationCaption?: string;
      omniVideo?: string;
      omniVideoDurationSec?: number;
      dialogue?: DialogueLine[];
    };
    problem: {
      title: string;
      ngLabel?: string;
      painPoints: string[];
      solutionSteps: string[];
      illustration?: string;
      illustrationCaption?: string;
      flowDiagram?: FlowDiagramSpec;
      splitComparison?: SplitPipelineSpec;
      dialogue?: DialogueLine[];
    };
    features: {
      title: string;
      items: FeatureItem[];
      architectureNote: string;
      architectureDiagram?: FlowDiagramSpec;
      /** Layered 2D SVG system architecture diagram with dialogue-synced packet animations */
      layeredArchitecture?: ArchitectureDiagramSpec;
      /** Animated SVG timeline frame-seek & deterministic capture diagram */
      frameSeekDiagram?: FrameSeekDiagramSpec;
      /** Live PR diff scan + token consumption race diagram */
      diffReview?: DiffReviewSpec;
      /** P2P remote desktop streaming & browser mirror demo */
      remoteDesktopDemo?: RemoteDesktopDemoSpec;
      /** Interactive Three.js/WebGL 4-stage 3D mesh pipeline viewport */
      meshPipeline3D?: MeshPipeline3DSpec;
      /** Interactive Three.js/WebGL 4-stage 3D acoustic/CPU-inference pipeline stage */
      audioWave3D?: AudioWave3DSpec;
      /** Interactive Three.js/WebGL frosted-glass 3D layered architecture stack */
      architectureStack3D?: ArchitectureStack3DSpec;
      securityRadar3D?: SecurityRadar3DSpec;
      deformableCloth3D?: DeformableCloth3DSpec;
      comparisonStage3D?: ComparisonStage3DSpec;
      uiSpotlight?: UiSpotlightSpec;
      videoShowcase?: VideoShowcaseSpec;
      codePreview?: CodePreviewSpec;
      illustration?: string;
      illustrationCaption?: string;
      dialogue?: DialogueLine[];
    };
    quickstart: {
      title: string;
      prerequisites: string[];
      commands: string[];
      steps?: Array<{title: string; detail?: string}>;
      note?: string;
      illustration?: string;
      illustrationCaption?: string;
      dialogue?: DialogueLine[];
    };
    evaluation: {
      title: string;
      pros: string[];
      cons: string[];
      relatedTools: string[];
      comparison?: ComparisonMatrixSpec;
      dialogue?: DialogueLine[];
    };
    closing: {
      title: string;
      summary: string;
      cta: string;
      illustration?: string;
      illustrationCaption?: string;
      omniVideo?: string;
      omniVideoDurationSec?: number;
      dialogue?: DialogueLine[];
    };
    ending?: EndingOutroScene;
  };
  audio: {
    bgm?: string;
    se?: SeAudioConfig;
    narrationSegments?: (string | null)[];
    segmentDurations?: (number | null)[];
  };
  thumbnail?: {
    variant?: 'duo-split' | 'duo-desk';
    kicker?: string;
    headline?: string;
    artwork?: string;
    badge?: string;
  };
  durationInFrames?: number;
};

export type ChapterId =
  | 'opener'
  | 'intro'
  | 'hook'
  | 'problem'
  | 'features'
  | 'quickstart'
  | 'evaluation'
  | 'closing'
  | 'ending';

export type ChapterTiming = {
  id: ChapterId;
  label: string;
  from: number;
  durationInFrames: number;
  narrationOffset: number;
  narrationFrames: number;
};
