#!/usr/bin/env node
/**
 * Normalize TTS voice clips to a uniform loudness target (-14 LUFS / -1.5 dBTP)
 * with gentle leading/trailing silence trimming so speaker volume stays consistent
 * across all scenes and between lead (Leda) and junior (Puck).
 *
 * Usage:
 *   node scripts/normalize-voice.mjs --props ../props-hyperframes.json --update-props
 *   node scripts/normalize-voice.mjs --dir ../hyperframes_audio
 */
import {execFileSync, spawnSync} from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const resolveAudioPath = (p, propsDir) => {
  if (path.isAbsolute(p)) return p;
  const relToProps = path.resolve(propsDir, p);
  if (fs.existsSync(relToProps)) return relToProps;
  const relToPublic = path.resolve(REPO_ROOT, 'public', p);
  if (fs.existsSync(relToPublic)) return relToPublic;
  return relToProps;
};

const TARGET_LUFS = -14.0;
const TARGET_TP = -2.5;
const TARGET_LRA = 7.0;
const VOICE_EXTENSIONS = new Set(['.wav', '.mp3', '.m4a', '.flac', '.ogg']);

const probeDuration = (mediaPath) => {
  const out = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mediaPath],
    {encoding: 'utf8'},
  );
  return Math.round(parseFloat(out.trim()) * 100) / 100;
};

const detectOpenerSwitchRatio = (wavPath, durSec) => {
  const res = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-i', wavPath, '-af', 'silencedetect=noise=-34dB:d=0.18', '-f', 'null', '-'],
    {encoding: 'utf8'},
  );
  const stderr = res.stderr ?? '';
  const gaps = [];
  let curStart = null;
  for (const line of stderr.split('\n')) {
    const sm = line.match(/silence_start:\s*([0-9.]+)/);
    if (sm) curStart = parseFloat(sm[1]);
    const em = line.match(/silence_end:\s*([0-9.]+)\s*\|\s*silence_duration:\s*([0-9.]+)/);
    if (em && curStart != null) {
      const end = parseFloat(em[1]);
      const gdur = parseFloat(em[2]);
      if (curStart >= 1.8 && end <= Math.min(7.8, durSec * 0.62)) {
        gaps.push({start: curStart, end, gdur});
      }
      curStart = null;
    }
  }
  if (gaps.length === 0) return null;
  gaps.sort((a, b) => b.gdur - a.gdur);
  const best = gaps[0];
  // Place dropFrame right at the end of the speaker pause so the 9-frame (0.30s) interrupt starts right AFTER line 1 finishes
  const ratio = Math.max(0.22, Math.min(0.58, best.end / durSec));
  return Math.round(ratio * 1000) / 1000;
};

const SHORT_CLIP_THRESHOLD_SEC = 3.2;

const buildTrimFilters = (trimSilence) =>
  trimSilence
    ? [
        'silenceremove=start_periods=1:start_duration=0.05:start_threshold=-45dB:detection=peak',
        'areverse',
        'silenceremove=start_periods=1:start_duration=0.05:start_threshold=-45dB:detection=peak',
        'areverse',
        'apad=pad_dur=0.04',
      ]
    : [];

const measureMeanVolume = (inputPath, {trimSilence = false} = {}) => {
  const af = [...buildTrimFilters(trimSilence), 'volumedetect'];
  const res = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-i', inputPath, '-af', af.join(','), '-f', 'null', '-'],
    {encoding: 'utf8'},
  );
  const stderr = res.stderr ?? '';
  const meanMatch = stderr.match(/mean_volume:\s*(-?\d+(?:\.\d+)?)\s*dB/);
  return meanMatch ? parseFloat(meanMatch[1]) : null;
};

const measureLoudnorm = (inputPath, {trimSilence = true} = {}) => {
  const af = [
    ...buildTrimFilters(trimSilence),
    `loudnorm=I=${TARGET_LUFS}:TP=${TARGET_TP}:LRA=${TARGET_LRA}:print_format=json`,
  ];
  const res = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-i', inputPath, '-af', af.join(','), '-f', 'null', '-'],
    {
      encoding: 'utf8',
    },
  );
  const stderr = res.stderr ?? '';
  const match = stderr.match(/\{[\s\S]*"input_i"[\s\S]*?\}/);
  if (!match) {
    throw new Error(`loudnorm analysis failed for ${path.basename(inputPath)}`);
  }
  return JSON.parse(match[0]);
};

const runFfmpegNormalize = (inputPath, af, tmpPath) => {
  const res = spawnSync(
    'ffmpeg',
    [
      '-y',
      '-v',
      'error',
      '-i',
      inputPath,
      '-af',
      af.join(','),
      '-ar',
      '24000',
      '-ac',
      '1',
      tmpPath,
    ],
    {encoding: 'utf8'},
  );
  if (res.status !== 0) {
    if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    throw new Error(`ffmpeg normalize failed for ${path.basename(inputPath)}: ${res.stderr}`);
  }
};

export const normalizeVoiceFile = (
  inputPath,
  {targetLufs = TARGET_LUFS, targetTp = TARGET_TP, targetLra = TARGET_LRA, trimSilence = true} = {},
) => {
  const origDurationSec = probeDuration(inputPath);
  const measured = measureLoudnorm(inputPath, {trimSilence});
  const inputI = parseFloat(measured.input_i);
  const inputTp = parseFloat(measured.input_tp);
  const inputLra = parseFloat(measured.input_lra);
  const inputThresh = parseFloat(measured.input_thresh);
  const offset = parseFloat(measured.target_offset);

  const trimFilters = buildTrimFilters(trimSilence);
  const ext = path.extname(inputPath);
  const tmpPath = `${inputPath}.norm_tmp${ext}`;

  // EBU R128 2-pass loudnorm (linear=true) collapses short (< ~3.2s) clips where LRA == 0.
  // Use mean-volume gain + soft limiter for short clips and as a safety fallback if loudnorm misfires.
  const isShortOrZeroLra =
    origDurationSec < SHORT_CLIP_THRESHOLD_SEC || !Number.isFinite(inputLra) || inputLra <= 0.1;

  const normalizeWithGainLimiter = () => {
    const preMeanDb = measureMeanVolume(inputPath, {trimSilence});
    const rawGainDb = preMeanDb != null ? targetLufs - preMeanDb : 0;
    const clampedGainDb = Math.max(-12, Math.min(12, Math.round(rawGainDb * 10) / 10));
    const af = [
      ...trimFilters,
      `volume=${clampedGainDb}dB`,
      'alimiter=limit=0.84:attack=5:release=50',
    ];
    runFfmpegNormalize(inputPath, af, tmpPath);
    return preMeanDb;
  };

  let beforeLufs = Number.isFinite(inputI) ? inputI : null;
  let method = 'loudnorm';

  if (isShortOrZeroLra) {
    const preMean = normalizeWithGainLimiter();
    if (beforeLufs == null && preMean != null) beforeLufs = preMean;
    method = 'short-gain-limiter';
  } else {
    const useTwoPass =
      Number.isFinite(inputI) &&
      Number.isFinite(inputTp) &&
      Number.isFinite(inputLra) &&
      Number.isFinite(inputThresh) &&
      Number.isFinite(offset) &&
      inputI > -60;

    const af = [...trimFilters];
    if (useTwoPass) {
      af.push(
        `loudnorm=I=${targetLufs}:TP=${targetTp}:LRA=${targetLra}:measured_I=${inputI}:measured_TP=${inputTp}:measured_LRA=${inputLra}:measured_thresh=${inputThresh}:offset=${offset}:linear=true`,
      );
    } else {
      af.push(`loudnorm=I=${targetLufs}:TP=${targetTp}:LRA=${targetLra}`);
    }
    runFfmpegNormalize(inputPath, af, tmpPath);

    // Post-check: if loudnorm unexpectedly dropped mean volume far below target, fall back safely
    const postMeanDb = measureMeanVolume(tmpPath, {trimSilence: false});
    if (postMeanDb != null && postMeanDb < targetLufs - 3.5) {
      normalizeWithGainLimiter();
      method = 'fallback-gain-limiter';
    }
  }

  fs.renameSync(tmpPath, inputPath);
  const newDurationSec = probeDuration(inputPath);
  return {
    beforeLufs,
    targetLufs,
    durationSec: newDurationSec,
    method,
  };
};

const collectPropsVoiceTargets = (props, propsDir) => {
  const targets = [];
  const resolveAudio = (p) => resolveAudioPath(p, propsDir);

  if (props.scenes?.opener?.audioFile) {
    targets.push({
      label: 'opener',
      path: resolveAudio(props.scenes.opener.audioFile),
      updateDuration: (dur) => {
        props.scenes.opener.durationSec = dur;
      },
    });
  }
  const sceneKeys = ['intro', 'hook', 'problem', 'features', 'quickstart', 'evaluation', 'closing'];
  for (const sk of sceneKeys) {
    const dialogue = props.scenes?.[sk]?.dialogue;
    if (!Array.isArray(dialogue)) continue;
    dialogue.forEach((line, idx) => {
      if (line?.audioFile) {
        targets.push({
          label: `${sk}[${idx}]`,
          speaker: line.speaker,
          isBody: true,
          path: resolveAudio(line.audioFile),
          updateDuration: (dur) => {
            line.durationSec = dur;
          },
        });
      }
      if (line?.shortsAudioFile) {
        targets.push({
          label: `${sk}[${idx}].shorts`,
          speaker: line.speaker,
          isBody: true,
          path: resolveAudio(line.shortsAudioFile),
          updateDuration: (dur) => {
            line.shortsDurationSec = dur;
          },
        });
      }
    });
  }
  return targets;
};

const sha256File = (filePath) =>
  crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');

const rawMetaPathFor = (filePath) =>
  path.join(path.dirname(filePath), '.raw', '.normalized-hashes.json');

const loadRawHashes = (filePath) => {
  const metaPath = rawMetaPathFor(filePath);
  if (!fs.existsSync(metaPath)) return {};
  try {
    return JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  } catch {
    return {};
  }
};

const saveRawHash = (filePath) => {
  const rawDir = path.join(path.dirname(filePath), '.raw');
  fs.mkdirSync(rawDir, {recursive: true});
  const hashes = loadRawHashes(filePath);
  hashes[path.basename(filePath)] = sha256File(filePath);
  fs.writeFileSync(rawMetaPathFor(filePath), `${JSON.stringify(hashes, null, 2)}\n`, 'utf8');
};

/**
 * Make normalize-voice idempotent across re-runs by backing up pristine source WAVs
 * into `<audio-dir>/.raw/`. If a clip's current hash matches our last normalized output,
 * restore the pristine `.raw/` copy before re-applying loudness + `atempo` so tempo is
 * never double-applied. If the clip was replaced with a newly regenerated WAV, refresh `.raw/`.
 */
const prepareIdempotentRawSource = (filePath) => {
  const rawDir = path.join(path.dirname(filePath), '.raw');
  const rawPath = path.join(rawDir, path.basename(filePath));
  const hashes = loadRawHashes(filePath);
  const curHash = sha256File(filePath);
  const lastOutHash = hashes[path.basename(filePath)];
  if (fs.existsSync(rawPath) && lastOutHash && curHash === lastOutHash) {
    fs.copyFileSync(rawPath, filePath);
    return 'restored';
  }
  fs.mkdirSync(rawDir, {recursive: true});
  fs.copyFileSync(filePath, rawPath);
  return 'backed-up';
};

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const getArg = (name) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const propsArg = getArg('props');
  const dirArg = getArg('dir');
  const updateProps = args.includes('--update-props');
  const autoFitOpener = args.includes('--auto-fit-opener');
  const noTrim = args.includes('--no-trim');
  const targetLufs = getArg('target-lufs') ? Number(getArg('target-lufs')) : TARGET_LUFS;
  const bodyTempoArg = getArg('body-tempo');
  const leadTempoArg = getArg('lead-tempo');
  const juniorTempoArg = getArg('junior-tempo');
  const openerTempoArg = getArg('opener-tempo');
  const bodyTempo = bodyTempoArg ? Math.max(1.0, Math.min(1.25, Number(bodyTempoArg) || 1.0)) : 1.0;
  const leadTempo = leadTempoArg ? Math.max(1.0, Math.min(1.25, Number(leadTempoArg) || 1.0)) : 1.0;
  const juniorTempo = juniorTempoArg
    ? Math.max(1.0, Math.min(1.25, Number(juniorTempoArg) || 1.0))
    : 1.0;
  const defaultOpenerTempo =
    leadTempo > 1.005 && juniorTempo > 1.005
      ? Math.min(leadTempo, juniorTempo)
      : bodyTempo > 1.005
        ? bodyTempo
        : 1.0;
  const openerTempo = openerTempoArg
    ? Math.max(1.0, Math.min(1.25, Number(openerTempoArg) || 1.0))
    : defaultOpenerTempo;

  if (!propsArg && !dirArg) {
    console.error(
      'Usage:\n' +
        '  node scripts/normalize-voice.mjs --props <props.json> [--update-props] [--auto-fit-opener] [--lead-tempo 1.12] [--junior-tempo 1.12] [--no-trim] [--target-lufs -14]\n' +
        '  node scripts/normalize-voice.mjs --dir <wav-dir> [--no-trim] [--target-lufs -14]',
    );
    process.exit(1);
  }

  if (propsArg) {
    const propsAbs = path.resolve(propsArg);
    const props = JSON.parse(fs.readFileSync(propsAbs, 'utf8'));
    const targets = collectPropsVoiceTargets(props, path.dirname(propsAbs));
    const seen = new Map();

    console.log(
      `[normalize-voice] Processing ${targets.length} clip(s) from ${path.basename(propsAbs)} (target=${targetLufs} LUFS, trim=${!noTrim})...`,
    );
    for (const t of targets) {
      if (!fs.existsSync(t.path)) {
        console.error(`[normalize-voice ERROR] Missing file: ${t.path} (${t.label})`);
        process.exit(1);
      }
      let result = seen.get(t.path);
      if (!result) {
        prepareIdempotentRawSource(t.path);
        result = normalizeVoiceFile(t.path, {targetLufs, trimSilence: !noTrim});
        // Avoid applying opener tempo twice when --auto-fit-opener handles it below.
        const clipTempo =
          t.label === 'opener' && !autoFitOpener && openerTempo > 1.005
            ? openerTempo
            : t.isBody && t.speaker === 'lead' && leadTempo > 1.005
              ? leadTempo
              : t.isBody && t.speaker === 'junior' && juniorTempo > 1.005
                ? juniorTempo
                : t.isBody && bodyTempo > 1.005
                  ? bodyTempo
                  : 1.0;
        if (clipTempo > 1.005) {
          const ext = path.extname(t.path);
          const tmpPath = `${t.path}.body_tempo_tmp${ext}`;
          runFfmpegNormalize(t.path, [`atempo=${clipTempo.toFixed(3)}`], tmpPath);
          fs.renameSync(tmpPath, t.path);
          result.durationSec = probeDuration(t.path);
        }
        saveRawHash(t.path);
        seen.set(t.path, result);
        console.log(
          `  ${t.label.padEnd(18)} ${path.basename(t.path).padEnd(36)} ${result.beforeLufs != null ? `${result.beforeLufs.toFixed(1)} -> ${targetLufs.toFixed(1)} LUFS` : 'normalized'} (${result.durationSec.toFixed(2)}s${clipTempo > 1.005 ? ` @${clipTempo.toFixed(2)}x` : ''})`,
        );
      }
      if (updateProps) {
        t.updateDuration(result.durationSec);
      }
    }

    if (autoFitOpener && props.scenes?.opener?.audioFile) {
      const opener = props.scenes.opener;
      const openerPath = resolveAudioPath(opener.audioFile, path.dirname(propsAbs));
      const curDur =
        typeof opener.durationSec === 'number' && Number.isFinite(opener.durationSec)
          ? opener.durationSec
          : probeDuration(openerPath);
      const detectedRatio = detectOpenerSwitchRatio(openerPath, curDur);
      if (detectedRatio != null) {
        opener.audioSwitchRatio = detectedRatio;
        console.log(
          `[normalize-voice] Detected opener speaker-switch silence gap -> audioSwitchRatio=${detectedRatio.toFixed(3)} (${(curDur * detectedRatio).toFixed(2)}s)`,
        );
      }
      const switchRatio =
        typeof opener.audioSwitchRatio === 'number' && Number.isFinite(opener.audioSwitchRatio)
          ? opener.audioSwitchRatio
          : 0.46;
      const switchSec = curDur * switchRatio;
      const openerTempoArg = getArg('opener-tempo');
      const baseOpenerTempo =
        openerTempoArg != null
          ? Math.max(1.0, Math.min(1.18, Number(openerTempoArg) || 1.08))
          : 1.08;
      const neededFactor =
        switchSec > 6.4 || curDur > 15.8 ? Math.max(switchSec / 6.2, curDur / 15.5) : 1.0;
      const targetFactor = Math.max(baseOpenerTempo, neededFactor);
      if (targetFactor > 1.005) {
        const factor = Math.min(1.18, Math.max(1.02, Math.ceil(targetFactor * 1000) / 1000));
        const ext = path.extname(openerPath);
        const tmpPath = `${openerPath}.tempo_tmp${ext}`;
        runFfmpegNormalize(openerPath, [`atempo=${factor.toFixed(3)}`], tmpPath);
        fs.renameSync(tmpPath, openerPath);
        saveRawHash(openerPath);
        const fittedDur = probeDuration(openerPath);
        opener.durationSec = fittedDur;
        console.log(
          `[normalize-voice] Auto-fitted opener pace (${factor.toFixed(3)}x): ${curDur.toFixed(2)}s -> ${fittedDur.toFixed(2)}s (switch ${(fittedDur * switchRatio).toFixed(2)}s)`,
        );
      }
    }

    if (updateProps) {
      fs.writeFileSync(propsAbs, `${JSON.stringify(props, null, 2)}\n`, 'utf8');
      console.log(`[normalize-voice] Updated durationSec values in ${path.basename(propsAbs)}.`);
    }
  } else if (dirArg) {
    const dirAbs = path.resolve(dirArg);
    const files = fs
      .readdirSync(dirAbs)
      .filter((f) => VOICE_EXTENSIONS.has(path.extname(f).toLowerCase()))
      .sort()
      .map((f) => path.join(dirAbs, f));
    console.log(
      `[normalize-voice] Processing ${files.length} clip(s) in ${dirAbs} (target=${targetLufs} LUFS, trim=${!noTrim})...`,
    );
    for (const f of files) {
      const result = normalizeVoiceFile(f, {targetLufs, trimSilence: !noTrim});
      console.log(
        `  ${path.basename(f).padEnd(36)} ${result.beforeLufs != null ? `${result.beforeLufs.toFixed(1)} -> ${targetLufs.toFixed(1)} LUFS` : 'normalized'} (${result.durationSec.toFixed(2)}s)`,
      );
    }
  }
}
