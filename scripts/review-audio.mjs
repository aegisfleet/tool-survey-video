#!/usr/bin/env node
/**
 * Automated audio / BGM review gate for tool-survey-video.
 *
 * Detects:
 *   1. BGM asset silence gaps (leading / internal / trailing silence that causes
 *      loop dropouts when Remotion loops `<Audio loop />`).
 *   2. Rendered video BGM dropouts / unexpected silent windows inside the body
 *      (ignoring intentional fade-in / fade-out margins at start & end), plus
 *      overall loudness sanity.
 *
 * Usage:
 *   node scripts/review-audio.mjs --bgm public/media/bgm-theme.mp3
 *   node scripts/review-audio.mjs --video out/aws_emulator.mp4
 *   node scripts/review-audio.mjs --video out/aws_emulator.mp4 --noise-db -35 --min-silence-sec 0.35
 */
import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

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
  const res = spawnSync(
    'ffmpeg',
    ['-i', mediaPath, '-af', 'volumedetect', '-f', 'null', '-'],
    {encoding: 'utf8'},
  );
  const stderr = res.stderr ?? '';
  const meanMatch = stderr.match(/mean_volume:\s*(-?\d+(?:\.\d+)?)\s*dB/);
  const maxMatch = stderr.match(/max_volume:\s*(-?\d+(?:\.\d+)?)\s*dB/);
  return {
    meanDb: meanMatch ? parseFloat(meanMatch[1]) : null,
    maxDb: maxMatch ? parseFloat(maxMatch[1]) : null,
  };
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

/**
 * Review a BGM source asset for loop-breaking silence (leading, internal, or trailing).
 */
export const reviewBgmAsset = (
  bgmPath,
  {noiseDb = -45, minSilenceSec = 0.35} = {},
) => {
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
    const where =
      g.start < 0.2 ? 'leading' : g.end > durationSec - 0.2 ? 'trailing' : 'internal';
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
 * Review a rendered MP4 video for BGM dropouts / unexpected silent windows
 * and overall audio loudness sanity.
 */
export const reviewRenderedVideo = (
  videoPath,
  {
    noiseDb = -35,
    minSilenceSec = 0.35,
    startMarginSec = 1.5,
    endMarginSec = 2.0,
    minMeanDb = -30,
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
    };
  }
  const {durationSec, gaps} = detectSilences(videoPath, {noiseDb, minSilenceSec});
  const volume = detectVolume(videoPath);
  const errors = [];
  const warnings = [];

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

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    gaps: unexpectedGaps,
    allGaps: gaps,
    durationSec,
    volume,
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
  const videoArg = getArg('video');
  const noiseDbArg = getArg('noise-db');
  const minSilenceArg = getArg('min-silence-sec');

  if (!bgmArg && !videoArg) {
    console.error(
      'Usage:\n' +
        '  node scripts/review-audio.mjs --bgm <path/to/bgm.mp3> [--noise-db -45] [--min-silence-sec 0.35]\n' +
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

  if (videoArg) {
    const vidAbs = path.resolve(videoArg);
    const res = reviewRenderedVideo(vidAbs, {
      ...(noiseDbArg ? {noiseDb: Number(noiseDbArg)} : {}),
      ...(minSilenceArg ? {minSilenceSec: Number(minSilenceArg)} : {}),
    });
    if (res.ok) {
      console.log(
        `[audio-review PASS] Video ${path.basename(vidAbs)} (${formatTimestamp(res.durationSec)}, mean=${res.volume.meanDb?.toFixed(1) ?? '?'} dB, max=${res.volume.maxDb?.toFixed(1) ?? '?'} dB, 0 unexpected BGM dropouts)`,
      );
    } else {
      failed = true;
      console.error(`[audio-review FAIL] Video ${path.basename(vidAbs)}:`);
      for (const e of res.errors) console.error(`  - ${e}`);
    }
  }

  process.exit(failed ? 1 : 0);
}
