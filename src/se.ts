import {staticFile} from 'remotion';
import type {ChapterId, DialogueLine, SeAudioConfig, SeKind} from './types';

const SAMPLE_RATE = 44100;

const encodeWavDataUri = (samples: Float32Array): string => {
  const numSamples = samples.length;
  const dataSize = numSamples * 2;
  const buf = new Uint8Array(44 + dataSize);
  const view = new DataView(buf.buffer);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) buf[offset + i] = s.charCodeAt(i);
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
  }
  let binary = '';
  for (let i = 0; i < buf.length; i += 0x8000) {
    binary += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  }
  const base64 = btoa(binary);
  return `data:audio/wav;base64,${base64}`;
};

const synth = (durationSec: number, fn: (t: number, p: number) => number): string => {
  const n = Math.floor(SAMPLE_RATE * durationSec);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = fn(i / SAMPLE_RATE, i / n);
  return encodeWavDataUri(out);
};

export const SE_WHOOSH = synth(0.22, (t, p) => {
  const noise = Math.sin(t * 12345.67) * Math.cos(t * 5432.1);
  const tone = Math.sin(2 * Math.PI * (280 + p * 300) * t) * 0.22;
  const env = Math.sin(Math.PI * p) ** 1.4;
  return (noise * 0.35 + tone) * env * 0.5;
});

// Sleek upward cyber-slide swoosh for architecture & technical feature transitions
export const SE_SWOOSH = synth(0.28, (t, p) => {
  const sweepFreq = 220 + 980 * p ** 1.6;
  const harmonic = Math.sin(2 * Math.PI * sweepFreq * t) * 0.32;
  const air =
    Math.sin(t * 9871.3) *
    Math.cos(t * 4129.7) *
    Math.sin(2 * Math.PI * (600 + 800 * p) * t) *
    0.36;
  const env = Math.sin(Math.PI * p) ** 1.25;
  return (harmonic + air) * env * 0.55;
});

// Short punchy upward pitch riser for hook entry & surprise cut-ins
export const SE_RISER = synth(0.32, (t, p) => {
  const f1 = 300 * 2 ** (p * 1.45);
  const f2 = f1 * 1.5;
  const env = Math.min(1, p * 8) * (1 - p ** 4) * (p > 0.88 ? (1 - p) / 0.12 : 1);
  return (
    (Math.sin(2 * Math.PI * f1 * t) * 0.45 + Math.sin(2 * Math.PI * f2 * t) * 0.22) * env * 0.52
  );
});

export const SE_CHIME = synth(0.3, (t, p) => {
  const env = Math.min(1, p * 25) * Math.exp(-t * 9);
  const s1 = Math.sin(2 * Math.PI * 1046.5 * t);
  const s2 = Math.sin(2 * Math.PI * 1567.98 * Math.max(0, t - 0.05));
  return (s1 * 0.35 + s2 * 0.4) * env * 0.4;
});

// Warm glassy triad shimmer for evaluation & analytical insights (distinct from chime/sparkle)
export const SE_SHIMMER = synth(0.42, (t, p) => {
  const bell = (freq: number, start: number, decay: number) => {
    const dt = t - start;
    if (dt < 0) return 0;
    const env = Math.min(1, dt / 0.01) * Math.exp(-dt * decay);
    return (
      (Math.sin(2 * Math.PI * freq * dt) * 0.72 + Math.sin(2 * Math.PI * freq * 2.01 * dt) * 0.22) *
      env
    );
  };
  const tailFade = p > 0.85 ? (1 - p) / 0.15 : 1;
  return (
    (bell(659.25, 0, 6.5) + bell(987.77, 0.045, 6.0) + bell(1318.51, 0.095, 5.5)) * 0.28 * tailFade
  );
});

// Punchy low-end "ドン！" impact + crisp upper transient for opening hook reveal after 0.3s silence
export const SE_IMPACT = synth(0.42, (t, p) => {
  const attack = Math.min(1, t / 0.006);
  const subFreq = 135 * Math.exp(-t * 7.5) + 46;
  const sub = Math.sin(2 * Math.PI * subFreq * t) * Math.exp(-t * 7.2);
  const punch = Math.sin(2 * Math.PI * 320 * t) * Math.exp(-t * 28) * 0.45;
  const click = Math.sin(t * 18500) * Math.cos(t * 7300) * Math.exp(-t * 45) * 0.35;
  const sparkle = Math.sin(2 * Math.PI * 1318.5 * Math.max(0, t - 0.015)) * Math.exp(-t * 10) * 0.2;
  const tailFade = p > 0.85 ? (1 - p) / 0.15 : 1;
  return (sub * 0.85 + punch + click + sparkle) * attack * tailFade * 0.85;
});

// Warm uplifting 4-note outro arpeggio reserved exclusively for EndingOutroSlide
export const SE_OUTRO = synth(0.75, (t, p) => {
  const note = (freq: number, start: number) => {
    const dt = t - start;
    if (dt < 0) return 0;
    const env = Math.min(1, dt / 0.012) * Math.exp(-dt * 4.8);
    return (
      (Math.sin(2 * Math.PI * freq * dt) * 0.7 + Math.sin(4 * Math.PI * freq * dt) * 0.2) * env
    );
  };
  const tailFade = p > 0.85 ? (1 - p) / 0.15 : 1;
  return (
    (note(523.25, 0) + note(659.25, 0.11) + note(783.99, 0.22) + note(1046.5, 0.33)) *
    0.26 *
    tailFade
  );
});

// Calm, grounded two-step cadence for the Closing ("まとめ") chapter — sets up Ending without repeating outro
export const SE_RESOLVE = synth(0.46, (t, p) => {
  const warmTone = (freq: number, start: number) => {
    const dt = t - start;
    if (dt < 0) return 0;
    const env = Math.min(1, dt / 0.018) * Math.exp(-dt * 5.8);
    return (
      (Math.sin(2 * Math.PI * freq * dt) * 0.78 + Math.sin(2 * Math.PI * freq * 0.5 * dt) * 0.22) *
      env
    );
  };
  const tailFade = p > 0.82 ? (1 - p) / 0.18 : 1;
  return (warmTone(587.33, 0) + warmTone(440.0, 0.09) + warmTone(523.25, 0.17)) * 0.28 * tailFade;
});

// Light UI pop for progressive reveal & focus switches
export const SE_POP = synth(0.14, (t, p) => {
  const freq = 520 + 380 * Math.exp(-t * 28);
  const env = Math.min(1, p * 20) * Math.exp(-t * 22);
  return Math.sin(2 * Math.PI * freq * t) * env * 0.35;
});

// Crisp tactile UI tick (alternated with pop so consecutive lines feel varied, not repetitive)
export const SE_TICK = synth(0.09, (t, p) => {
  const freq = 1180 + 620 * Math.exp(-t * 60);
  const env = Math.min(1, p * 30) * Math.exp(-t * 42);
  return Math.sin(2 * Math.PI * freq * t) * env * 0.32;
});

// Subtle terminal double-tap for Quickstart / CLI commands
export const SE_TYPE = synth(0.16, (t, p) => {
  const tap = (start: number, freq: number) => {
    const dt = t - start;
    if (dt < 0) return 0;
    const env = Math.min(1, dt / 0.003) * Math.exp(-dt * 55);
    return (Math.sin(2 * Math.PI * freq * dt) * 0.65 + Math.sin(dt * 14500) * 0.35) * env;
  };
  const tailFade = p > 0.88 ? (1 - p) / 0.12 : 1;
  return (tap(0, 860) + tap(0.065, 1140)) * 0.38 * tailFade;
});

// Bright two-note sparkle for insights & OK reveals
export const SE_SPARKLE = synth(0.28, (t, p) => {
  const env = Math.min(1, p * 25) * Math.exp(-t * 10);
  const n1 = Math.sin(2 * Math.PI * 1318.5 * t);
  const n2 = Math.sin(2 * Math.PI * 1975.5 * Math.max(0, t - 0.055));
  return (n1 * 0.35 + n2 * 0.45) * env * 0.36;
});

// Distinct caution / warning double-pulse for Cons & pitfalls
export const SE_ALERT = synth(0.38, (t, p) => {
  const pulse = (start: number, freq: number) => {
    const dt = t - start;
    if (dt < 0) return 0;
    const env = Math.min(1, dt / 0.008) * Math.exp(-dt * 12);
    return (
      (Math.sin(2 * Math.PI * freq * dt) * 0.7 + Math.sin(2 * Math.PI * freq * 1.5 * dt) * 0.3) *
      env
    );
  };
  const tailFade = p > 0.85 ? (1 - p) / 0.15 : 1;
  return (pulse(0, 440) + pulse(0.11, 349.23)) * 0.45 * tailFade;
});

export const resolveSeSrc = (override: string | undefined, fallbackDataUri: string): string => {
  if (typeof override === 'string' && override.trim().length > 0) {
    return override.startsWith('data:') || override.startsWith('http')
      ? override
      : staticFile(override);
  }
  return fallbackDataUri;
};

const SE_DEFAULT_FILES: Partial<Record<SeKind, string>> = {
  pageFlip: 'media/se/page-flip.mp3',
  good: 'media/se/good.mp3',
  bad: 'media/se/bad.mp3',
  whoosh: 'media/se/whoosh.mp3',
  chime: 'media/se/chime.mp3',
  impact: 'media/se/impact.mp3',
  outro: 'media/se/outro.mp3',
  pop: 'media/se/pop.mp3',
  sparkle: 'media/se/sparkle.mp3',
  alert: 'media/se/alert.mp3',
};

const SE_FALLBACKS: Record<SeKind, string> = {
  pageFlip: SE_WHOOSH,
  good: SE_SPARKLE,
  bad: SE_ALERT,
  whoosh: SE_WHOOSH,
  swoosh: SE_SWOOSH,
  riser: SE_RISER,
  chime: SE_CHIME,
  shimmer: SE_SHIMMER,
  impact: SE_IMPACT,
  outro: SE_OUTRO,
  resolve: SE_RESOLVE,
  pop: SE_POP,
  tick: SE_TICK,
  type: SE_TYPE,
  sparkle: SE_SPARKLE,
  alert: SE_ALERT,
};

const SE_DEFAULT_VOLUMES: Record<SeKind, number> = {
  pageFlip: 0.36,
  good: 0.34,
  bad: 0.34,
  whoosh: 0.28,
  swoosh: 0.28,
  riser: 0.3,
  chime: 0.32,
  shimmer: 0.32,
  impact: 0.46,
  outro: 0.42,
  resolve: 0.32,
  pop: 0.24,
  tick: 0.22,
  type: 0.26,
  sparkle: 0.32,
  alert: 0.36,
};

const SE_DURATION_FRAMES: Record<SeKind, number> = {
  pageFlip: 18,
  good: 28,
  bad: 28,
  whoosh: 15,
  swoosh: 16,
  riser: 18,
  chime: 20,
  shimmer: 24,
  impact: 22,
  outro: 36,
  resolve: 24,
  pop: 12,
  tick: 10,
  type: 12,
  sparkle: 18,
  alert: 22,
};

/**
 * Single unified page-transition SE (Kenney RPG Audio bookFlip2) across all chapters
 * so page turns stay consistent instead of changing sound on every slide.
 */
export const getChapterTransitionSe = (_chapterId: ChapterId): {kind: SeKind; volume: number} => ({
  kind: 'pageFlip',
  volume: SE_DEFAULT_VOLUMES.pageFlip,
});

/**
 * 1-to-1 effect-to-SE mapper shared by both 16:9 Overview and 9:16 Shorts:
 * - Page transition -> pageFlip (bookFlip2)
 * - Pros / ok cue   -> good (jingles_PIZZI10)
 * - Cons / warning  -> bad (jingles_PIZZI11)
 * - Standard cut-in -> chime (confirmation_002)
 * - Impact stamp    -> impact (impactPunch_heavy_001)
 * - Step / popup    -> pop (drop_003)
 * - Ending          -> outro (jingles_STEEL10, reserved for EndingOutroSlide)
 */
export const inferLineSe = (
  line: DialogueLine,
  lineIdx: number,
  enableAutoStepPop: boolean,
  chapterId?: ChapterId,
): {kind: SeKind; volume: number} | null => {
  if (line.se) {
    const safeKind: SeKind = chapterId === 'closing' && line.se === 'outro' ? 'good' : line.se;
    return {kind: safeKind, volume: getSeDefaultVolume(safeKind)};
  }
  if (line.stamp) {
    const kind: SeKind =
      line.stamp.tone === 'warning' ? 'bad' : line.stamp.tone === 'ok' ? 'good' : 'impact';
    return {kind, volume: getSeDefaultVolume(kind)};
  }
  if (line.cutIn) {
    const kind: SeKind =
      line.cutIn.tone === 'warning' ? 'bad' : line.cutIn.tone === 'ok' ? 'good' : 'chime';
    return {kind, volume: getSeDefaultVolume(kind)};
  }
  if (chapterId === 'evaluation') {
    if (line.focus === 'pros') {
      return {kind: 'good', volume: getSeDefaultVolume('good')};
    }
    if (line.focus === 'cons') {
      return {kind: 'bad', volume: getSeDefaultVolume('bad')};
    }
  }
  if (enableAutoStepPop && lineIdx > 0) {
    return {kind: 'pop', volume: 0.2};
  }
  return null;
};

export const getSeSource = (kind: SeKind, config?: SeAudioConfig): string => {
  const override = config?.[kind];
  if (typeof override === 'string' && override.trim().length > 0) {
    return resolveSeSrc(override, SE_FALLBACKS[kind]);
  }
  const defaultFile = SE_DEFAULT_FILES[kind];
  if (defaultFile) {
    return staticFile(defaultFile);
  }
  return SE_FALLBACKS[kind];
};

export const getSeDefaultVolume = (kind: SeKind): number => SE_DEFAULT_VOLUMES[kind];

export const getSeDurationFrames = (kind: SeKind): number => SE_DURATION_FRAMES[kind];
