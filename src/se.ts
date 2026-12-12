import {staticFile} from 'remotion';
import type {SeAudioConfig, SeKind} from './types';

const SAMPLE_RATE = 22050;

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
  const base64 = typeof btoa === 'function' ? btoa(binary) : Buffer.from(buf).toString('base64');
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

export const SE_CHIME = synth(0.3, (t, p) => {
  const env = Math.min(1, p * 25) * Math.exp(-t * 9);
  const s1 = Math.sin(2 * Math.PI * 1046.5 * t);
  const s2 = Math.sin(2 * Math.PI * 1567.98 * Math.max(0, t - 0.05));
  return (s1 * 0.35 + s2 * 0.4) * env * 0.4;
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

// Warm uplifting 3-note outro arpeggio for Ending screen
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

// Light UI pop for progressive reveal & focus switches
export const SE_POP = synth(0.14, (t, p) => {
  const freq = 520 + 380 * Math.exp(-t * 28);
  const env = Math.min(1, p * 20) * Math.exp(-t * 22);
  return Math.sin(2 * Math.PI * freq * t) * env * 0.35;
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

const SE_FALLBACKS: Record<SeKind, string> = {
  whoosh: SE_WHOOSH,
  chime: SE_CHIME,
  impact: SE_IMPACT,
  outro: SE_OUTRO,
  pop: SE_POP,
  sparkle: SE_SPARKLE,
  alert: SE_ALERT,
};

const SE_DEFAULT_VOLUMES: Record<SeKind, number> = {
  whoosh: 0.28,
  chime: 0.32,
  impact: 0.56,
  outro: 0.42,
  pop: 0.26,
  sparkle: 0.32,
  alert: 0.44,
};

const SE_DURATION_FRAMES: Record<SeKind, number> = {
  whoosh: 15,
  chime: 22,
  impact: 22,
  outro: 36,
  pop: 12,
  sparkle: 18,
  alert: 22,
};

export const getSeSource = (kind: SeKind, config?: SeAudioConfig): string =>
  resolveSeSrc(config?.[kind], SE_FALLBACKS[kind]);

export const getSeDefaultVolume = (kind: SeKind): number => SE_DEFAULT_VOLUMES[kind];

export const getSeDurationFrames = (kind: SeKind): number => SE_DURATION_FRAMES[kind];
