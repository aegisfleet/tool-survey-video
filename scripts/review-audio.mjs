#!/usr/bin/env node
/**
 * Automated audio / BGM / voice artifact review gate for tool-survey-video.
 *
 * Detects:
 *   1. BGM asset silence gaps (leading / internal / trailing silence that causes
 *      loop dropouts when Remotion loops `<Audio loop />`).
 *   2. TTS voice asset defects (digital clipping, flat-top saturation, excessive DC
 *      offset, isolated digital click/pop impulses, or unexpectedly quiet/empty clips).
 *   3. Rendered video BGM dropouts / unexpected silent windows inside the body
 *      (ignoring intentional fade-in / fade-out margins at start & end), overall
 *      loudness sanity, and output clipping / DC offset / digital clicks.
 *
 * Usage:
 *   node scripts/review-audio.mjs --bgm public/media/bgm-theme.mp3
 *   node scripts/review-audio.mjs --voice path/to/opener.wav
 *   node scripts/review-audio.mjs --voice path/to/wav-dir/
 *   node scripts/review-audio.mjs --video out/open_notebook.mp4
 */
import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const VOICE_EXTENSIONS = new Set(['.wav', '.mp3', '.m4a', '.flac', '.ogg']);

export const formatTimestamp = (sec) => {
  const s = Math.max(0, sec);
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const rem = (s % 60).toFixed(1).padStart(4, '0');
  return `${mm}:${rem}`;
};

export const probeDuration = (mediaPath) => {
  const out = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mediaPath],
    {encoding: 'utf8'},
  );
  const sec = parseFloat(out.trim());
  if (!Number.isFinite(sec) || sec <= 0) {
    throw new Error(`Could not probe valid duration for ${mediaPath}`);
  }
  return sec;
};

export const detectVolume = (mediaPath, {startSec, durationSec} = {}) => {
  const args = ['-hide_banner'];
  if (typeof startSec === 'number' && startSec > 0) {
    args.push('-ss', String(startSec));
  }
  if (typeof durationSec === 'number' && durationSec > 0) {
    args.push('-t', String(durationSec));
  }
  args.push('-i', mediaPath, '-af', 'volumedetect', '-f', 'null', '-');
  const res = spawnSync('ffmpeg', args, {
    encoding: 'utf8',
  });
  const stderr = res.stderr ?? '';
  const meanMatch = stderr.match(/mean_volume:\s*(-?\d+(?:\.\d+)?)\s*dB/);
  const maxMatch = stderr.match(/max_volume:\s*(-?\d+(?:\.\d+)?)\s*dB/);
  return {
    meanDb: meanMatch ? parseFloat(meanMatch[1]) : null,
    maxDb: maxMatch ? parseFloat(maxMatch[1]) : null,
  };
};

/**
 * Inspect aggregate audio statistics (peak dB, DC offset, flat-top clipping factor)
 * via ffmpeg's `astats` filter.
 */
export const detectAudioStats = (mediaPath) => {
  const res = spawnSync(
    'ffmpeg',
    ['-i', mediaPath, '-af', 'astats=metadata=0:reset=0', '-f', 'null', '-'],
    {encoding: 'utf8'},
  );
  const stderr = res.stderr ?? '';
  // Parse the Overall section (last occurrence of each metric in astats output)
  const lastFloat = (pattern) => {
    const matches = [...stderr.matchAll(pattern)];
    if (matches.length === 0) return null;
    const val = parseFloat(matches[matches.length - 1][1]);
    return Number.isFinite(val) ? val : null;
  };
  return {
    dcOffset: lastFloat(/DC offset:\s*(-?\d+(?:\.\d+)?)/g),
    peakDb: lastFloat(/Peak level dB:\s*(-?\d+(?:\.\d+)?)/g),
    rmsDb: lastFloat(/RMS level dB:\s*(-?\d+(?:\.\d+)?)/g),
    flatFactor: lastFloat(/Flat factor:\s*(-?\d+(?:\.\d+)?)/g),
  };
};

/**
 * Detect isolated 1-sample digital click/pop impulse discontinuities without
 * false-positiving on natural Japanese plosives or sibilants.
 *
 * A genuine digital click appears as a single-sample spike whose difference from
 * BOTH immediate neighbors exceeds `jumpThreshold` while both neighbors stay calm
 * (`<= quietNeighborMax`).
 */
export const detectDigitalClicks = (
  mediaPath,
  {
    sampleRate = 24000,
    spikeMin = 0.75,
    jumpThreshold = 0.75,
    surroundMaxRms = 0.08,
    windowRadius = 8,
    minSpacingSec = 0.15,
  } = {},
) => {
  const res = spawnSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-i',
      mediaPath,
      '-vn',
      '-ac',
      '1',
      '-ar',
      String(sampleRate),
      '-f',
      'f32le',
      'pipe:1',
    ],
    {maxBuffer: 128 * 1024 * 1024},
  );
  if (res.status !== 0 || !res.stdout || res.stdout.length < 12) {
    return [];
  }
  const buf = res.stdout;
  const sampleCount = Math.floor(buf.length / 4);
  const samples = new Float32Array(buf.buffer, buf.byteOffset, sampleCount);
  const clicks = [];
  let lastClickIdx = -Infinity;
  const minSpacingSamples = Math.round(minSpacingSec * sampleRate);

  for (let i = windowRadius; i < sampleCount - windowRadius; i++) {
    const curr = samples[i];
    if (Math.abs(curr) < spikeMin) continue;
    const prev = samples[i - 1];
    const next = samples[i + 1];
    const dPrev = Math.abs(curr - prev);
    const dNext = Math.abs(next - curr);
    if (dPrev < jumpThreshold || dNext < jumpThreshold) continue;
    if (i - lastClickIdx < minSpacingSamples) continue;

    // Verify surrounding samples (excluding the spike itself) are calm so high-frequency
    // speech sibilants do not trigger false positives.
    let sumSq = 0;
    let count = 0;
    for (let j = i - windowRadius; j <= i + windowRadius; j++) {
      if (j === i) continue;
      sumSq += samples[j] * samples[j];
      count++;
    }
    const surroundRms = Math.sqrt(sumSq / count);
    if (surroundRms <= surroundMaxRms) {
      clicks.push({
        timeSec: i / sampleRate,
        amplitude: Math.abs(curr),
        jump: Math.min(dPrev, dNext),
      });
      lastClickIdx = i;
    }
  }
  return clicks;
};

export const detectSilences = (mediaPath, {noiseDb = -35, minSilenceSec = 0.35} = {}) => {
  const durationSec = probeDuration(mediaPath);
  const res = spawnSync(
    'ffmpeg',
    [
      '-i',
      mediaPath,
      '-af',
      `silencedetect=noise=${noiseDb}dB:d=${minSilenceSec}`,
      '-f',
      'null',
      '-',
    ],
    {encoding: 'utf8'},
  );
  const stderr = res.stderr ?? '';
  const gaps = [];
  let pendingStart = null;

  for (const line of stderr.split(/\r?\n/)) {
    const startMatch = line.match(/silence_start:\s*(-?\d+(?:\.\d+)?)/);
    if (startMatch) {
      pendingStart = Math.max(0, parseFloat(startMatch[1]));
      continue;
    }
    const endMatch = line.match(
      /silence_end:\s*(-?\d+(?:\.\d+)?)\s*\|\s*silence_duration:\s*(-?\d+(?:\.\d+)?)/,
    );
    if (endMatch) {
      const end = parseFloat(endMatch[1]);
      const dur = parseFloat(endMatch[2]);
      const start = pendingStart != null ? pendingStart : Math.max(0, end - dur);
      gaps.push({start, end, duration: dur});
      pendingStart = null;
    }
  }
  if (pendingStart != null) {
    const dur = Math.max(0, durationSec - pendingStart);
    if (dur >= minSilenceSec) {
      gaps.push({start: pendingStart, end: durationSec, duration: dur});
    }
  }

  return {durationSec, gaps};
};

const evaluateSignalDefects = (
  label,
  stats,
  clicks,
  {maxPeakDb = -0.1, maxFlatFactor = 0.05, maxDcOffset = 0.02} = {},
) => {
  const errors = [];
  if (stats.flatFactor != null && stats.flatFactor > maxFlatFactor) {
    errors.push(
      `${label} shows flat-top clipping (flat_factor=${stats.flatFactor.toFixed(3)} > ${maxFlatFactor})`,
    );
  }
  if (maxPeakDb != null && stats.peakDb != null && stats.peakDb >= maxPeakDb) {
    errors.push(
      `${label} peaks at digital full-scale clipping (${stats.peakDb.toFixed(2)} dB >= ${maxPeakDb} dB)`,
    );
  }
  if (stats.dcOffset != null && Math.abs(stats.dcOffset) > maxDcOffset) {
    errors.push(
      `${label} has excessive DC offset (${stats.dcOffset.toFixed(4)}, max allowed ±${maxDcOffset})`,
    );
  }
  for (const c of clicks.slice(0, 5)) {
    errors.push(
      `${label} digital click/pop impulse at ${formatTimestamp(c.timeSec)} (jump=${c.jump.toFixed(2)})`,
    );
  }
  return errors;
};

/**
 * Review a single TTS voice clip (WAV/MP3) for clipping, DC offset, digital clicks,
 * and loudness sanity before rendering.
 */
export const reviewVoiceAsset = (
  audioPath,
  {
    minMeanDb = -35,
    minDurationSec = 0.25,
    maxPeakDb = null,
    maxFlatFactor = 0.05,
    maxDcOffset = 0.02,
  } = {},
) => {
  if (!fs.existsSync(audioPath)) {
    return {
      ok: false,
      errors: [`Voice file not found: ${audioPath}`],
      warnings: [],
      durationSec: 0,
      volume: {meanDb: null, maxDb: null},
      stats: {dcOffset: null, peakDb: null, rmsDb: null, flatFactor: null},
      clicks: [],
    };
  }
  const durationSec = probeDuration(audioPath);
  const volume = detectVolume(audioPath);
  const stats = detectAudioStats(audioPath);
  const clicks = detectDigitalClicks(audioPath);
  const errors = [];
  const warnings = [];
  const name = path.basename(audioPath);

  if (durationSec < minDurationSec) {
    errors.push(
      `Voice clip ${name} is unexpectedly short (${durationSec.toFixed(2)}s < ${minDurationSec}s)`,
    );
  }
  if (volume.meanDb == null || volume.meanDb < minMeanDb) {
    errors.push(
      `Voice clip ${name} is too quiet or unreadable (mean=${volume.meanDb?.toFixed(1) ?? '?'} dB, min ${minMeanDb} dB)`,
    );
  }
  errors.push(
    ...evaluateSignalDefects(`Voice clip ${name}`, stats, clicks, {
      maxPeakDb,
      maxFlatFactor,
      maxDcOffset,
    }),
  );

  return {ok: errors.length === 0, errors, warnings, durationSec, volume, stats, clicks};
};

/**
 * Review a BGM source asset for loop-breaking silence (leading, internal, or trailing).
 */
export const reviewBgmAsset = (bgmPath, {noiseDb = -45, minSilenceSec = 0.35} = {}) => {
  if (!fs.existsSync(bgmPath)) {
    return {
      ok: false,
      errors: [`BGM file not found: ${bgmPath}`],
      warnings: [],
      gaps: [],
      durationSec: 0,
      volume: {meanDb: null, maxDb: null},
    };
  }
  const {durationSec, gaps} = detectSilences(bgmPath, {noiseDb, minSilenceSec});
  const volume = detectVolume(bgmPath);
  const errors = [];
  const warnings = [];

  for (const g of gaps) {
    const where = g.start < 0.2 ? 'leading' : g.end > durationSec - 0.2 ? 'trailing' : 'internal';
    errors.push(
      `BGM ${where} silence ${formatTimestamp(g.start)}-${formatTimestamp(g.end)} (${g.duration.toFixed(2)}s <= ${noiseDb}dB) — will cause audible BGM dropout on loop`,
    );
  }
  if (volume.meanDb == null || volume.meanDb < -40) {
    errors.push(`BGM asset is unexpectedly silent or unreadable (mean=${volume.meanDb} dB)`);
  }

  return {ok: errors.length === 0, errors, warnings, gaps, durationSec, volume};
};

/**
 * Verify MP4/MOV top-level box boundaries and decoded audio-vs-video tail alignment.
 * Catches silently truncated downloads (e.g., faststart MP4 with incomplete mdat)
 * that still report valid header duration via ffprobe.
 */
export const checkMediaContainerIntegrity = (videoPath, {maxTailGapSec = 0.25} = {}) => {
  const errors = [];
  if (videoPath.toLowerCase().endsWith('.mp4') || videoPath.toLowerCase().endsWith('.mov')) {
    const stat = fs.statSync(videoPath);
    const fsize = stat.size;
    const fd = fs.openSync(videoPath, 'r');
    try {
      let pos = 0;
      const hdr = Buffer.alloc(16);
      while (pos + 8 <= fsize) {
        fs.readSync(fd, hdr, 0, Math.min(16, fsize - pos), pos);
        let sz = hdr.readUInt32BE(0);
        const boxType = hdr.toString('latin1', 4, 8);
        if (sz === 1) {
          if (pos + 16 > fsize) {
            errors.push(`MP4 container header truncated at box "${boxType}" (offset ${pos})`);
            break;
          }
          sz = Number(hdr.readBigUInt64BE(8));
        } else if (sz === 0) {
          sz = fsize - pos;
        }
        if (sz < 8) {
          errors.push(`Invalid MP4 box size (${sz}) at offset ${pos}`);
          break;
        }
        if (pos + sz > fsize) {
          errors.push(
            `Truncated MP4 container: box "${boxType}" declares ${pos + sz} bytes but file is ${fsize} bytes (missing ${pos + sz - fsize} bytes)`,
          );
          break;
        }
        pos += sz;
      }
    } finally {
      fs.closeSync(fd);
    }
  }

  // Verify audio stream decodes without partial-file / corrupt packet errors and matches video length
  const probe = spawnSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'stream=codec_type,duration', '-of', 'json', videoPath],
    {encoding: 'utf8'},
  );
  let videoDur = null;
  if (probe.status === 0 && probe.stdout) {
    try {
      const parsed = JSON.parse(probe.stdout);
      const vStream = (parsed.streams ?? []).find((s) => s.codec_type === 'video');
      if (vStream?.duration) videoDur = parseFloat(vStream.duration);
    } catch {
      // ignore
    }
  }

  const dec = spawnSync('ffmpeg', ['-v', 'error', '-i', videoPath, '-vn', '-f', 'null', '-'], {
    encoding: 'utf8',
  });
  const errLines = (dec.stderr ?? '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => /partial file|corrupt|invalid data/i.test(l));
  if (errLines.length > 0) {
    errors.push(`Corrupt or partial media stream detected: ${errLines[0]}`);
  }

  if (videoDur != null && Number.isFinite(videoDur) && videoDur > 1) {
    const pktRes = spawnSync(
      'ffprobe',
      [
        '-v',
        'error',
        '-select_streams',
        'a:0',
        '-show_entries',
        'packet=pts_time,duration_time',
        '-of',
        'csv=p=0',
        videoPath,
      ],
      {encoding: 'utf8'},
    );
    const pktLines = (pktRes.stdout ?? '').trim().split(/\r?\n/).filter(Boolean);
    if (pktLines.length > 0) {
      const lastParts = pktLines[pktLines.length - 1].split(',');
      const lastPts = parseFloat(lastParts[0]);
      const lastDur = parseFloat(lastParts[1] ?? '0');
      if (Number.isFinite(lastPts)) {
        const audioEnd = lastPts + (Number.isFinite(lastDur) ? lastDur : 0);
        const gap = videoDur - audioEnd;
        if (gap > maxTailGapSec) {
          errors.push(
            `Audio stream ends ${gap.toFixed(2)}s before video end (audio_end=${audioEnd.toFixed(2)}s vs video=${videoDur.toFixed(2)}s, max allowed ${maxTailGapSec}s)`,
          );
        }
      }
    }
  }

  return errors;
};

/**
 * Review a rendered MP4 video for BGM dropouts / unexpected silent windows,
 * overall loudness sanity, clipping, DC offset, and digital click impulses.
 */
export const reviewRenderedVideo = (
  videoPath,
  {
    noiseDb = -35,
    minSilenceSec = 0.35,
    startMarginSec = 3.0,
    endMarginSec = 2.0,
    minMeanDb = -30,
    maxPeakDb = -0.1,
    maxFlatFactor = 0.05,
    maxDcOffset = 0.02,
  } = {},
) => {
  if (!fs.existsSync(videoPath)) {
    return {
      ok: false,
      errors: [`Video file not found: ${videoPath}`],
      warnings: [],
      gaps: [],
      durationSec: 0,
      volume: {meanDb: null, maxDb: null},
      stats: {dcOffset: null, peakDb: null, rmsDb: null, flatFactor: null},
      clicks: [],
    };
  }
  const {durationSec, gaps} = detectSilences(videoPath, {noiseDb, minSilenceSec});
  const hardDropoutDb = Math.min(noiseDb - 7, -42);
  const hardSilence = detectSilences(videoPath, {noiseDb: hardDropoutDb, minSilenceSec});
  const volume = detectVolume(videoPath);
  const stats = detectAudioStats(videoPath);
  const clicks = detectDigitalClicks(videoPath);
  const errors = [];
  const warnings = [];
  errors.push(...checkMediaContainerIntegrity(videoPath));

  const unexpectedGaps = [];
  for (const g of hardSilence.gaps) {
    const inStartFade = g.end <= startMarginSec;
    const inEndFade = g.start >= Math.max(0, durationSec - endMarginSec);
    if (inStartFade || inEndFade) continue;
    unexpectedGaps.push(g);
    errors.push(
      `BGM dropout / hard silence at ${formatTimestamp(g.start)}-${formatTimestamp(g.end)} (${g.duration.toFixed(2)}s <= ${hardDropoutDb}dB)`,
    );
  }
  for (const g of gaps) {
    const inStartFade = g.end <= startMarginSec;
    const inEndFade = g.start >= Math.max(0, durationSec - endMarginSec);
    if (inStartFade || inEndFade) continue;
    const overlapsHard = unexpectedGaps.some((h) => g.start < h.end && h.start < g.end);
    if (overlapsHard) continue;
    if (g.duration >= 0.6) {
      unexpectedGaps.push(g);
      errors.push(
        `Extended quiet window at ${formatTimestamp(g.start)}-${formatTimestamp(g.end)} (${g.duration.toFixed(2)}s <= ${noiseDb}dB)`,
      );
    } else {
      warnings.push(
        `Brief BGM dip at ${formatTimestamp(g.start)}-${formatTimestamp(g.end)} (${g.duration.toFixed(2)}s <= ${noiseDb}dB)`,
      );
    }
  }

  if (volume.meanDb == null) {
    errors.push(`No readable audio track found in ${path.basename(videoPath)}`);
  } else if (volume.meanDb < minMeanDb) {
    errors.push(
      `Rendered video audio is too quiet: mean=${volume.meanDb.toFixed(1)} dB (min allowed ${minMeanDb} dB)`,
    );
  }

  errors.push(
    ...evaluateSignalDefects(`Video ${path.basename(videoPath)}`, stats, clicks, {
      maxPeakDb,
      maxFlatFactor,
      maxDcOffset,
    }),
  );

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    gaps: unexpectedGaps,
    allGaps: gaps,
    durationSec,
    volume,
    stats,
    clicks,
  };
};

/**
 * Estimate median vocal fundamental frequency (F0, Hz) of a speech clip via
 * short-time autocorrelation on voiced frames (40 ms window, 10 ms hop).
 * Used to catch TTS vocal-register drops (e.g., a bright character suddenly
 * switching to a low/solemn baritone on caution/caveat lines).
 */
export const detectMedianPitchHz = (
  mediaPath,
  {sampleRate = 16000, minHz = 75, maxHz = 450, minRms = 0.03, minCorr = 0.45} = {},
) => {
  const res = spawnSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-i',
      mediaPath,
      '-vn',
      '-ac',
      '1',
      '-ar',
      String(sampleRate),
      '-f',
      'f32le',
      'pipe:1',
    ],
    {maxBuffer: 128 * 1024 * 1024},
  );
  if (res.status !== 0 || !res.stdout || res.stdout.length < 16) {
    return {medianHz: null, p90Hz: null, voicedFrames: 0};
  }
  const buf = res.stdout;
  const sampleCount = Math.floor(buf.length / 4);
  const samples = new Float32Array(buf.buffer, buf.byteOffset, sampleCount);
  const frameLen = Math.round(sampleRate * 0.04);
  const hop = Math.round(sampleRate * 0.01);
  const minLag = Math.max(1, Math.floor(sampleRate / maxHz));
  const maxLag = Math.min(frameLen - 1, Math.ceil(sampleRate / minHz));
  const f0s = [];

  for (let start = 0; start + frameLen <= sampleCount; start += hop) {
    let mean = 0;
    let sumSq = 0;
    for (let i = 0; i < frameLen; i++) {
      const v = samples[start + i];
      mean += v;
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / frameLen);
    if (rms < minRms) continue;
    mean /= frameLen;

    let r0 = 0;
    for (let i = 0; i < frameLen; i++) {
      const d = samples[start + i] - mean;
      r0 += d * d;
    }
    if (r0 <= 1e-12) continue;

    let bestLag = -1;
    let bestCorr = -1;
    for (let lag = minLag; lag <= maxLag; lag++) {
      let sum = 0;
      const limit = frameLen - lag;
      for (let i = 0; i < limit; i++) {
        sum += (samples[start + i] - mean) * (samples[start + i + lag] - mean);
      }
      const corr = sum / r0;
      if (corr > bestCorr) {
        bestCorr = corr;
        bestLag = lag;
      }
    }
    if (bestLag > 0 && bestCorr >= minCorr) {
      f0s.push(sampleRate / bestLag);
    }
  }

  if (f0s.length === 0) {
    return {medianHz: null, p90Hz: null, voicedFrames: 0};
  }
  f0s.sort((a, b) => a - b);
  const mid = Math.floor(f0s.length / 2);
  const medianHz = f0s.length % 2 === 1 ? f0s[mid] : (f0s[mid - 1] + f0s[mid]) / 2;
  const p90Hz = f0s[Math.min(f0s.length - 1, Math.floor(f0s.length * 0.9))];
  return {medianHz, p90Hz, voicedFrames: f0s.length};
};

const median = (nums) => {
  if (nums.length === 0) return null;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

/**
 * Cross-clip consistency review for all TTS voice clips referenced in a props JSON.
 * Catches:
 *   - Per-clip signal defects (clipping, DC offset, digital clicks, missing files)
 *   - Duration mismatch between props.durationSec and actual WAV duration (> 0.20s)
 *   - Per-speaker loudness outliers (> 3.0 dB from speaker median) & inter-speaker imbalance (> 3.0 dB)
 *   - Speaking-pace anomalies (chars/sec too slow = low energy/silence; too fast = skipped text/wrong file)
 *   - Excessive leading (> 0.60s) or trailing (> 0.80s) silence inside a clip
 */
export const reviewPropsVoices = (
  propsPath,
  {
    maxDurationDriftSec = 0.2,
    maxSpeakerSpreadDb = 3.0,
    warnSpeakerSpreadDb = 2.2,
    maxInterSpeakerGapDb = 3.0,
    minCharsPerSec = 3.8,
    maxCharsPerSec = 11.5,
    maxLeadingSilenceSec = 0.6,
    maxTrailingSilenceSec = 0.8,
    maxOpenerHookDropDb = 3.0,
    warnOpenerHookDropDb = 2.2,
    minOpenerFirstHalfDb = -17.5,
    maxPitchDropPct = 22,
    minPitchDropHz = 35,
    warnPitchDropPct = 16,
    warnPitchDropHz = 25,
    warnInterSpeakerPaceGap = 1.5,
    minOpenerCharsPerSec = 5.8,
  } = {},
) => {
  const propsAbs = path.resolve(propsPath);
  const propsDir = path.dirname(propsAbs);
  const props = JSON.parse(fs.readFileSync(propsAbs, 'utf8'));
  const resolveAudio = (p) => (path.isAbsolute(p) ? p : path.resolve(propsDir, p));

  const entries = [];
  if (props.scenes?.opener?.audioFile) {
    entries.push({
      id: 'opener',
      speaker: 'opener',
      text: `${props.scenes.opener.ngQuestion ?? ''} ${props.scenes.opener.interruptText ?? ''} ${props.scenes.opener.okConclusion ?? ''}`.trim(),
      declaredDur: props.scenes.opener.durationSec,
      audioSwitchRatio: props.scenes.opener.audioSwitchRatio,
      audioPath: resolveAudio(props.scenes.opener.audioFile),
      skipPaceCheck: false,
    });
  }
  const sceneKeys = ['intro', 'hook', 'problem', 'features', 'quickstart', 'evaluation', 'closing'];
  for (const sk of sceneKeys) {
    const dialogue = props.scenes?.[sk]?.dialogue;
    if (!Array.isArray(dialogue)) continue;
    dialogue.forEach((line, idx) => {
      if (line?.audioFile) {
        entries.push({
          id: `${sk}[${idx}]`,
          speaker: line.speaker ?? 'unknown',
          text: line.text ?? '',
          declaredDur: line.durationSec,
          audioPath: resolveAudio(line.audioFile),
          skipPaceCheck: Boolean(line.isDemoAudio),
          isDemoAudio: Boolean(line.isDemoAudio),
        });
      }
      if (line?.shortsAudioFile) {
        entries.push({
          id: `${sk}[${idx}].shorts`,
          speaker: line.speaker ?? 'unknown',
          text: line.shortsText ?? line.text ?? '',
          declaredDur: line.shortsDurationSec ?? line.durationSec,
          audioPath: resolveAudio(line.shortsAudioFile),
          skipPaceCheck: Boolean(line.isDemoAudio),
          isDemoAudio: Boolean(line.isDemoAudio),
        });
      }
    });
  }

  const errors = [];
  const warnings = [];
  const rows = [];

  for (const entry of entries) {
    const res = reviewVoiceAsset(entry.audioPath);
    const clipErrors = [...res.errors];
    const clipWarnings = [...res.warnings];

    if (res.durationSec > 0 && typeof entry.declaredDur === 'number') {
      const drift = Math.abs(res.durationSec - entry.declaredDur);
      if (drift > maxDurationDriftSec) {
        clipErrors.push(
          `${entry.id} durationSec mismatch: props=${entry.declaredDur}s vs actual=${res.durationSec.toFixed(2)}s (drift ${drift.toFixed(2)}s > ${maxDurationDriftSec}s)`,
        );
      }
    }

    const cleanChars = entry.text.replace(/[\s、。！？!?「」『』（）()・—…,.]/g, '').length;
    const charsPerSec =
      !entry.skipPaceCheck && res.durationSec > 0 && cleanChars >= 8
        ? cleanChars / res.durationSec
        : null;
    if (charsPerSec != null) {
      const slowFloor = entry.id === 'opener' ? minOpenerCharsPerSec : minCharsPerSec;
      if (charsPerSec < slowFloor) {
        clipWarnings.push(
          `${entry.id} unusually slow speaking pace (${charsPerSec.toFixed(1)} chars/s < ${slowFloor}; check for low vocal energy or apply --opener-tempo / body tempo)`,
        );
      } else if (charsPerSec > maxCharsPerSec) {
        clipErrors.push(
          `${entry.id} unusually fast speaking pace (${charsPerSec.toFixed(1)} chars/s > ${maxCharsPerSec}; check for skipped text or mismatched audio file)`,
        );
      }
    }

    if (fs.existsSync(entry.audioPath) && res.durationSec > 0) {
      const {gaps} = detectSilences(entry.audioPath, {noiseDb: -45, minSilenceSec: 0.25});
      for (const g of gaps) {
        if (g.start < 0.08 && g.duration > maxLeadingSilenceSec) {
          clipWarnings.push(
            `${entry.id} has ${g.duration.toFixed(2)}s leading silence (> ${maxLeadingSilenceSec}s; run npm run audio:normalize)`,
          );
        } else if (g.end > res.durationSec - 0.08 && g.duration > maxTrailingSilenceSec) {
          clipWarnings.push(
            `${entry.id} has ${g.duration.toFixed(2)}s trailing silence (> ${maxTrailingSilenceSec}s; run npm run audio:normalize)`,
          );
        }
      }

      // Opener 2-speaker hook energy balance guard: catch low-energy/flat junior opening
      // that gets masked by whole-file loudness normalization.
      if (entry.id === 'opener' && res.durationSec >= 3.0) {
        const ratio =
          typeof entry.audioSwitchRatio === 'number' &&
          entry.audioSwitchRatio > 0.15 &&
          entry.audioSwitchRatio < 0.85
            ? entry.audioSwitchRatio
            : 0.45;
        const switchSec = res.durationSec * ratio;
        const firstHalf = detectVolume(entry.audioPath, {startSec: 0, durationSec: switchSec});
        const secondHalf = detectVolume(entry.audioPath, {startSec: switchSec});
        if (firstHalf.meanDb != null && secondHalf.meanDb != null) {
          const dropDb = secondHalf.meanDb - firstHalf.meanDb;
          if (firstHalf.meanDb < minOpenerFirstHalfDb || dropDb > maxOpenerHookDropDb) {
            clipErrors.push(
              `opener hook first half (0-${switchSec.toFixed(1)}s) is too quiet/low-energy: first=${firstHalf.meanDb.toFixed(1)} dB vs second=${secondHalf.meanDb.toFixed(1)} dB (gap ${dropDb >= 0 ? '+' : ''}${dropDb.toFixed(1)} dB; min ${minOpenerFirstHalfDb} dB, max gap +${maxOpenerHookDropDb} dB). Regenerate opener with punchier high-energy Takahashi hook delivery.`,
            );
          } else if (dropDb > warnOpenerHookDropDb) {
            clipWarnings.push(
              `opener hook first half (0-${switchSec.toFixed(1)}s) is noticeably quieter than second half: first=${firstHalf.meanDb.toFixed(1)} dB vs second=${secondHalf.meanDb.toFixed(1)} dB (gap +${dropDb.toFixed(1)} dB). Verify hook energy by listening.`,
            );
          }
        }
      }
    }

    const pitch =
      !entry.isDemoAudio &&
      fs.existsSync(entry.audioPath) &&
      res.durationSec > 0 &&
      (entry.speaker === 'lead' || entry.speaker === 'junior')
        ? detectMedianPitchHz(entry.audioPath)
        : {medianHz: null, p90Hz: null, voicedFrames: 0};

    rows.push({
      id: entry.id,
      speaker: entry.speaker,
      file: path.basename(entry.audioPath),
      durationSec: res.durationSec,
      charsPerSec,
      meanDb: res.volume.meanDb,
      peakDb: res.stats.peakDb,
      medianF0Hz: pitch.medianHz,
      errors: clipErrors,
      warnings: clipWarnings,
    });
  }

  // Per-speaker loudness consistency & inter-speaker balance
  const speakerMedians = {};
  for (const sp of ['lead', 'junior']) {
    const vals = rows.filter((r) => r.speaker === sp && r.meanDb != null).map((r) => r.meanDb);
    const med = median(vals);
    if (med != null) {
      speakerMedians[sp] = med;
      for (const r of rows) {
        if (r.speaker !== sp || r.meanDb == null) continue;
        const delta = r.meanDb - med;
        if (Math.abs(delta) > maxSpeakerSpreadDb) {
          r.errors.push(
            `${r.id} (${sp}) loudness outlier: mean=${r.meanDb.toFixed(1)} dB vs ${sp} median ${med.toFixed(1)} dB (${delta >= 0 ? '+' : ''}${delta.toFixed(1)} dB, max ±${maxSpeakerSpreadDb} dB)`,
          );
        } else if (Math.abs(delta) > warnSpeakerSpreadDb) {
          r.warnings.push(
            `${r.id} (${sp}) loudness drift: mean=${r.meanDb.toFixed(1)} dB vs ${sp} median ${med.toFixed(1)} dB (${delta >= 0 ? '+' : ''}${delta.toFixed(1)} dB)`,
          );
        }
      }
    }
  }

  if (speakerMedians.lead != null && speakerMedians.junior != null) {
    const gap = Math.abs(speakerMedians.lead - speakerMedians.junior);
    if (gap > maxInterSpeakerGapDb) {
      errors.push(
        `Inter-speaker volume imbalance: lead median=${speakerMedians.lead.toFixed(1)} dB vs junior median=${speakerMedians.junior.toFixed(1)} dB (gap ${gap.toFixed(1)} dB > ${maxInterSpeakerGapDb} dB). Run "npm run audio:normalize -- --props ${path.basename(propsAbs)} --update-props" or regenerate low-energy clips.`,
      );
    }
  }

  // Per-speaker vocal pitch (F0) consistency check: catches TTS register drops
  // (e.g., Puck or Leda switching to a noticeably deeper/solemn voice on caution lines).
  const speakerPitchMedians = {};
  for (const sp of ['lead', 'junior']) {
    const f0Vals = rows
      .filter((r) => r.speaker === sp && r.medianF0Hz != null)
      .map((r) => r.medianF0Hz);
    if (f0Vals.length < 3) continue;
    const medHz = median(f0Vals);
    if (medHz != null && medHz > 0) {
      speakerPitchMedians[sp] = medHz;
      for (const r of rows) {
        if (r.speaker !== sp || r.medianF0Hz == null) continue;
        const dropHz = medHz - r.medianF0Hz;
        const dropPct = (dropHz / medHz) * 100;
        if (dropPct >= maxPitchDropPct && dropHz >= minPitchDropHz) {
          r.errors.push(
            `${r.id} (${sp}) pitch register drop: F0=${r.medianF0Hz.toFixed(0)} Hz vs ${sp} median ${medHz.toFixed(0)} Hz (-${dropHz.toFixed(0)} Hz / -${dropPct.toFixed(0)}%; regenerate with canonical bright high-energy ttsStyle)`,
          );
        } else if (dropPct >= warnPitchDropPct && dropHz >= warnPitchDropHz) {
          r.warnings.push(
            `${r.id} (${sp}) pitch register drift: F0=${r.medianF0Hz.toFixed(0)} Hz vs ${sp} median ${medHz.toFixed(0)} Hz (-${dropHz.toFixed(0)} Hz / -${dropPct.toFixed(0)}%)`,
          );
        }
      }
    }
  }

  // Inter-speaker speaking-pace balance check: catches tempo parity regressions
  const speakerPaceMedians = {};
  for (const sp of ['lead', 'junior']) {
    const paceVals = rows
      .filter((r) => r.speaker === sp && r.charsPerSec != null)
      .map((r) => r.charsPerSec);
    if (paceVals.length < 3) continue;
    const medPace = median(paceVals);
    if (medPace != null) speakerPaceMedians[sp] = medPace;
  }
  if (speakerPaceMedians.lead != null && speakerPaceMedians.junior != null) {
    const paceGap = Math.abs(speakerPaceMedians.lead - speakerPaceMedians.junior);
    if (paceGap > warnInterSpeakerPaceGap) {
      warnings.push(
        `Inter-speaker speaking-pace gap: lead median=${speakerPaceMedians.lead.toFixed(1)} c/s vs junior median=${speakerPaceMedians.junior.toFixed(1)} c/s (gap ${paceGap.toFixed(1)} c/s > ${warnInterSpeakerPaceGap} c/s; check --lead-tempo / --junior-tempo parity)`,
      );
    }
  }

  for (const r of rows) {
    errors.push(...r.errors);
    warnings.push(...r.warnings);
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    rows,
    speakerMedians,
    speakerPitchMedians,
    speakerPaceMedians,
  };
};

/**
 * Build concatenated audit WAVs (<= ~16 clips per part for 16:9 main + 1 file for 9:16 Shorts)
 * with short silence gaps and a timestamped manifest so a reviewer can listen to every single
 * spoken word before GPU rendering.
 */
export const emitAudioAuditWavs = (
  propsPath,
  outDir,
  {maxClipsPerPart = 16, gapSec = 0.45} = {},
) => {
  const propsAbs = path.resolve(propsPath);
  const propsDir = path.dirname(propsAbs);
  const props = JSON.parse(fs.readFileSync(propsAbs, 'utf8'));
  const resolveAudio = (p) => (path.isAbsolute(p) ? p : path.resolve(propsDir, p));
  fs.mkdirSync(outDir, {recursive: true});

  const mainClips = [];
  const shortsClips = [];
  if (props.scenes?.opener?.audioFile) {
    const openerClip = {
      id: 'opener',
      speaker: 'opener',
      text: `${props.scenes.opener.ngQuestion ?? ''} / ${props.scenes.opener.interruptText ?? ''} ${props.scenes.opener.okConclusion ?? ''}`.trim(),
      ttsText: props.scenes.opener.ttsText ?? '',
      audioPath: resolveAudio(props.scenes.opener.audioFile),
    };
    mainClips.push(openerClip);
    shortsClips.push(openerClip);
  }
  const sceneKeys = ['intro', 'hook', 'problem', 'features', 'quickstart', 'evaluation', 'closing'];
  for (const sk of sceneKeys) {
    const dialogue = props.scenes?.[sk]?.dialogue;
    if (!Array.isArray(dialogue)) continue;
    dialogue.forEach((line, idx) => {
      if (line?.audioFile) {
        mainClips.push({
          id: `${sk}[${idx}]`,
          speaker: line.speaker ?? 'unknown',
          text: line.text ?? '',
          ttsText: line.ttsText ?? '',
          audioPath: resolveAudio(line.audioFile),
        });
      }
      if (sk !== 'intro' && !line?.shortsExclude) {
        const sAudio = line?.shortsAudioFile || line?.audioFile;
        if (sAudio) {
          shortsClips.push({
            id: `${sk}[${idx}]${line?.shortsAudioFile ? '.shorts' : ''}`,
            speaker: line.speaker ?? 'unknown',
            text: line.shortsText ?? line.text ?? '',
            ttsText: line.shortsTtsText ?? line.ttsText ?? '',
            audioPath: resolveAudio(sAudio),
          });
        }
      }
    });
  }

  const gapPath = path.join(outDir, '_gap.wav');
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-v',
      'error',
      '-f',
      'lavfi',
      '-i',
      `anullsrc=r=24000:cl=mono:d=${gapSec}`,
      '-c:a',
      'pcm_s16le',
      gapPath,
    ],
    {stdio: 'pipe'},
  );

  const concatGroup = (name, clips) => {
    const valid = clips.filter((c) => fs.existsSync(c.audioPath));
    if (valid.length === 0) return null;
    const listPath = path.join(outDir, `${name}.concat.txt`);
    const lines = [];
    const entries = [];
    let cursor = 0;
    valid.forEach((c, i) => {
      const dur = probeDuration(c.audioPath);
      entries.push({
        startSec: cursor,
        endSec: cursor + dur,
        id: c.id,
        speaker: c.speaker,
        text: c.text,
        ttsText: c.ttsText,
      });
      lines.push(`file '${c.audioPath.replace(/'/g, "'''")}'`);
      cursor += dur;
      if (i < valid.length - 1) {
        lines.push(`file '${gapPath.replace(/'/g, "'''")}'`);
        cursor += gapSec;
      }
    });
    fs.writeFileSync(listPath, `${lines.join('\n')}\n`, 'utf8');
    const outWav = path.join(outDir, `${name}.wav`);
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-v',
        'error',
        '-f',
        'concat',
        '-safe',
        '0',
        '-i',
        listPath,
        '-ar',
        '24000',
        '-ac',
        '1',
        '-c:a',
        'pcm_s16le',
        outWav,
      ],
      {stdio: 'pipe'},
    );
    fs.unlinkSync(listPath);
    return {name, outWav, durationSec: cursor, entries};
  };

  const outputs = [];
  for (let i = 0; i < mainClips.length; i += maxClipsPerPart) {
    const partIdx = Math.floor(i / maxClipsPerPart) + 1;
    const built = concatGroup(`main_part${partIdx}`, mainClips.slice(i, i + maxClipsPerPart));
    if (built) outputs.push(built);
  }
  const shortsBuilt = concatGroup('shorts_all', shortsClips);
  if (shortsBuilt) outputs.push(shortsBuilt);
  if (fs.existsSync(gapPath)) fs.unlinkSync(gapPath);

  const manifestLines = [];
  for (const out of outputs) {
    manifestLines.push(`=== ${out.name}.wav (${formatTimestamp(out.durationSec)}) ===`);
    for (const e of out.entries) {
      manifestLines.push(
        `  [${formatTimestamp(e.startSec)}-${formatTimestamp(e.endSec)}] ${e.id} (${e.speaker}): ${e.text}`,
      );
      if (e.ttsText && e.ttsText !== e.text) {
        manifestLines.push(`      tts: ${e.ttsText}`);
      }
    }
    manifestLines.push('');
  }
  const manifestPath = path.join(outDir, 'audit-manifest.txt');
  fs.writeFileSync(manifestPath, manifestLines.join('\n'), 'utf8');
  return {outDir, manifestPath, outputs};
};

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const getArg = (name) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const bgmArg = getArg('bgm');
  const voiceArg = getArg('voice');
  const propsArg = getArg('props');
  const emitAuditWavsArg = getArg('emit-audit-wavs');
  const videoArg = getArg('video');
  const noiseDbArg = getArg('noise-db');
  const minSilenceArg = getArg('min-silence-sec');

  if (!bgmArg && !voiceArg && !propsArg && !videoArg) {
    console.error(
      'Usage:\n' +
        '  node scripts/review-audio.mjs --bgm <path/to/bgm.mp3> [--noise-db -45] [--min-silence-sec 0.35]\n' +
        '  node scripts/review-audio.mjs --voice <path/to/clip.wav | dir>\n' +
        '  node scripts/review-audio.mjs --props <path/to/props.json> [--emit-audit-wavs /tmp/audit]\n' +
        '  node scripts/review-audio.mjs --video <path/to/video.mp4> [--noise-db -35] [--min-silence-sec 0.35]',
    );
    process.exit(1);
  }

  let failed = false;

  if (bgmArg) {
    const bgmAbs = path.resolve(bgmArg);
    const res = reviewBgmAsset(bgmAbs, {
      ...(noiseDbArg ? {noiseDb: Number(noiseDbArg)} : {}),
      ...(minSilenceArg ? {minSilenceSec: Number(minSilenceArg)} : {}),
    });
    if (res.ok) {
      console.log(
        `[audio-review PASS] BGM ${path.basename(bgmAbs)} (${res.durationSec.toFixed(1)}s, mean=${res.volume.meanDb?.toFixed(1) ?? '?'} dB, 0 silence gaps)`,
      );
    } else {
      failed = true;
      console.error(`[audio-review FAIL] BGM ${path.basename(bgmAbs)}:`);
      for (const e of res.errors) console.error(`  - ${e}`);
    }
  }

  if (voiceArg) {
    const voiceAbs = path.resolve(voiceArg);
    const files =
      fs.existsSync(voiceAbs) && fs.statSync(voiceAbs).isDirectory()
        ? fs
            .readdirSync(voiceAbs)
            .filter((f) => VOICE_EXTENSIONS.has(path.extname(f).toLowerCase()))
            .sort()
            .map((f) => path.join(voiceAbs, f))
        : [voiceAbs];
    if (files.length === 0) {
      failed = true;
      console.error(`[audio-review FAIL] No voice files found in ${voiceAbs}`);
    }
    let passedCount = 0;
    for (const file of files) {
      const res = reviewVoiceAsset(file);
      if (res.ok) {
        passedCount++;
      } else {
        failed = true;
        console.error(`[audio-review FAIL] Voice ${path.basename(file)}:`);
        for (const e of res.errors) console.error(`  - ${e}`);
      }
    }
    if (passedCount > 0 && passedCount === files.length) {
      console.log(
        `[audio-review PASS] Voice ${files.length === 1 ? path.basename(files[0]) : `${files.length} clips`} (0 clipping / DC / digital click defects)`,
      );
    }
  }

  if (propsArg) {
    const propsAbs = path.resolve(propsArg);
    const res = reviewPropsVoices(propsAbs);
    console.log(
      `\n[audio-review] Voice Consistency Matrix for ${path.basename(propsAbs)} (${res.rows.length} clips):`,
    );
    console.log(
      '  Clip                 Speaker  Dur     Pace      Mean dB   Peak dB   F0 Hz    Status',
    );
    for (const r of res.rows) {
      const pace = r.charsPerSec != null ? `${r.charsPerSec.toFixed(1)} c/s` : '   -    ';
      const mean = r.meanDb != null ? `${r.meanDb.toFixed(1)} dB` : '   ?   ';
      const peak = r.peakDb != null ? `${r.peakDb.toFixed(1)} dB` : '   ?   ';
      const f0 = r.medianF0Hz != null ? `${r.medianF0Hz.toFixed(0)} Hz` : '   -   ';
      const status = r.errors.length > 0 ? 'FAIL' : r.warnings.length > 0 ? 'WARN' : 'OK';
      console.log(
        `  ${r.id.padEnd(20)} ${r.speaker.padEnd(8)} ${`${r.durationSec.toFixed(2)}s`.padEnd(7)} ${pace.padEnd(9)} ${mean.padEnd(9)} ${peak.padEnd(9)} ${f0.padEnd(8)} ${status}`,
      );
    }
    if (res.speakerMedians.lead != null || res.speakerMedians.junior != null) {
      const pitchInfo =
        res.speakerPitchMedians?.lead != null || res.speakerPitchMedians?.junior != null
          ? ` | F0: lead=${res.speakerPitchMedians?.lead?.toFixed(0) ?? '?'} Hz, junior=${res.speakerPitchMedians?.junior?.toFixed(0) ?? '?'} Hz`
          : '';
      const paceInfo =
        res.speakerPaceMedians?.lead != null || res.speakerPaceMedians?.junior != null
          ? ` | Pace: lead=${res.speakerPaceMedians?.lead?.toFixed(1) ?? '?'} c/s, junior=${res.speakerPaceMedians?.junior?.toFixed(1) ?? '?'} c/s`
          : '';
      console.log(
        `  Speaker medians: lead=${res.speakerMedians.lead?.toFixed(1) ?? '?'} dB | junior=${res.speakerMedians.junior?.toFixed(1) ?? '?'} dB${pitchInfo}${paceInfo}`,
      );
    }
    for (const w of res.warnings) {
      console.warn(`[audio-review WARN] ${w}`);
    }
    if (res.ok) {
      console.log(
        `[audio-review PASS] Props ${path.basename(propsAbs)} (${res.rows.length} clips passed loudness, pace, duration, and signal checks)`,
      );
    } else {
      failed = true;
      console.error(`[audio-review FAIL] Props ${path.basename(propsAbs)}:`);
      for (const e of res.errors) console.error(`  - ${e}`);
    }
    if (emitAuditWavsArg) {
      const auditRes = emitAudioAuditWavs(propsAbs, path.resolve(emitAuditWavsArg));
      console.log(
        `[audio-audit] Generated ${auditRes.outputs.length} audit WAV(s) + manifest in ${auditRes.outDir}:`,
      );
      for (const o of auditRes.outputs) {
        console.log(
          `  - ${o.outWav} (${formatTimestamp(o.durationSec)}, ${o.entries.length} clips)`,
        );
      }
      console.log(`  - ${auditRes.manifestPath}`);
    }
  }

  if (videoArg) {
    const vidAbs = path.resolve(videoArg);
    const res = reviewRenderedVideo(vidAbs, {
      ...(noiseDbArg ? {noiseDb: Number(noiseDbArg)} : {}),
      ...(minSilenceArg ? {minSilenceSec: Number(minSilenceArg)} : {}),
    });
    for (const w of res.warnings) {
      console.warn(`[audio-review WARN] ${w}`);
    }
    if (res.ok) {
      console.log(
        `[audio-review PASS] Video ${path.basename(vidAbs)} (${formatTimestamp(res.durationSec)}, mean=${res.volume.meanDb?.toFixed(1) ?? '?'} dB, peak=${res.stats.peakDb?.toFixed(1) ?? '?'} dB, 0 BGM dropouts / clipping / clicks)`,
      );
    } else {
      failed = true;
      console.error(`[audio-review FAIL] Video ${path.basename(vidAbs)}:`);
      for (const e of res.errors) console.error(`  - ${e}`);
    }
  }

  process.exit(failed ? 1 : 0);
}
