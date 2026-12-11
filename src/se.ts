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
  const base64 =
    typeof btoa === 'function' ? btoa(binary) : Buffer.from(buf).toString('base64');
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
