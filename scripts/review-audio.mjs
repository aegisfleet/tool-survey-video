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

export const detectVolume = (mediaPath) => {
  const res = spawnSync('ffmpeg', ['-i', mediaPath, '-af', 'volumedetect', '-f', 'null', '-'], {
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
  const volume = detectVolume(videoPath);
  const stats = detectAudioStats(videoPath);
  const clicks = detectDigitalClicks(videoPath);
  const errors = [];
  const warnings = [];
  errors.push(...checkMediaContainerIntegrity(videoPath));

  const unexpectedGaps = [];
  for (const g of gaps) {
    const inStartFade = g.end <= startMarginSec;
    const inEndFade = g.start >= Math.max(0, durationSec - endMarginSec);
    if (inStartFade || inEndFade) continue;
    unexpectedGaps.push(g);
    errors.push(
      `BGM dropout / silence at ${formatTimestamp(g.start)}-${formatTimestamp(g.end)} (${g.duration.toFixed(2)}s <= ${noiseDb}dB)`,
    );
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

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const getArg = (name) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const bgmArg = getArg('bgm');
  const voiceArg = getArg('voice');
  const videoArg = getArg('video');
  const noiseDbArg = getArg('noise-db');
  const minSilenceArg = getArg('min-silence-sec');

  if (!bgmArg && !voiceArg && !videoArg) {
    console.error(
      'Usage:\n' +
        '  node scripts/review-audio.mjs --bgm <path/to/bgm.mp3> [--noise-db -45] [--min-silence-sec 0.35]\n' +
        '  node scripts/review-audio.mjs --voice <path/to/clip.wav | dir>\n' +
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

  if (videoArg) {
    const vidAbs = path.resolve(videoArg);
    const res = reviewRenderedVideo(vidAbs, {
      ...(noiseDbArg ? {noiseDb: Number(noiseDbArg)} : {}),
      ...(minSilenceArg ? {minSilenceSec: Number(minSilenceArg)} : {}),
    });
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
