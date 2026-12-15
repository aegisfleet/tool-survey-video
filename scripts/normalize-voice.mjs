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
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const TARGET_LUFS = -14.0;
const TARGET_TP = -1.5;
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

const measureLoudnorm = (inputPath, {trimSilence = true} = {}) => {
  const af = [];
  if (trimSilence) {
    af.push(
      'silenceremove=start_periods=1:start_duration=0.05:start_threshold=-45dB:detection=peak',
      'areverse',
      'silenceremove=start_periods=1:start_duration=0.05:start_threshold=-45dB:detection=peak',
      'areverse',
      'apad=pad_dur=0.04',
    );
  }
  af.push(`loudnorm=I=${TARGET_LUFS}:TP=${TARGET_TP}:LRA=${TARGET_LRA}:print_format=json`);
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

export const normalizeVoiceFile = (
  inputPath,
  {targetLufs = TARGET_LUFS, targetTp = TARGET_TP, targetLra = TARGET_LRA, trimSilence = true} = {},
) => {
  const measured = measureLoudnorm(inputPath, {trimSilence});
  const inputI = parseFloat(measured.input_i);
  const inputTp = parseFloat(measured.input_tp);
  const inputLra = parseFloat(measured.input_lra);
  const inputThresh = parseFloat(measured.input_thresh);
  const offset = parseFloat(measured.target_offset);

  const af = [];
  if (trimSilence) {
    af.push(
      'silenceremove=start_periods=1:start_duration=0.05:start_threshold=-45dB:detection=peak',
      'areverse',
      'silenceremove=start_periods=1:start_duration=0.05:start_threshold=-45dB:detection=peak',
      'areverse',
      'apad=pad_dur=0.04',
    );
  }

  const useTwoPass =
    Number.isFinite(inputI) &&
    Number.isFinite(inputTp) &&
    Number.isFinite(inputLra) &&
    Number.isFinite(inputThresh) &&
    Number.isFinite(offset) &&
    inputI > -60;

  if (useTwoPass) {
    af.push(
      `loudnorm=I=${targetLufs}:TP=${targetTp}:LRA=${targetLra}:measured_I=${inputI}:measured_TP=${inputTp}:measured_LRA=${inputLra}:measured_thresh=${inputThresh}:offset=${offset}:linear=true`,
    );
  } else {
    af.push(`loudnorm=I=${targetLufs}:TP=${targetTp}:LRA=${targetLra}`);
  }

  const ext = path.extname(inputPath);
  const tmpPath = `${inputPath}.norm_tmp${ext}`;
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
  fs.renameSync(tmpPath, inputPath);
  const newDurationSec = probeDuration(inputPath);
  return {
    beforeLufs: Number.isFinite(inputI) ? inputI : null,
    targetLufs,
    durationSec: newDurationSec,
  };
};

const collectPropsVoiceTargets = (props, propsDir) => {
  const targets = [];
  const resolveAudio = (p) => (path.isAbsolute(p) ? p : path.resolve(propsDir, p));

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
          path: resolveAudio(line.audioFile),
          updateDuration: (dur) => {
            line.durationSec = dur;
          },
        });
      }
      if (line?.shortsAudioFile) {
        targets.push({
          label: `${sk}[${idx}].shorts`,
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
  const noTrim = args.includes('--no-trim');
  const targetLufs = getArg('target-lufs') ? Number(getArg('target-lufs')) : TARGET_LUFS;

  if (!propsArg && !dirArg) {
    console.error(
      'Usage:\n' +
        '  node scripts/normalize-voice.mjs --props <props.json> [--update-props] [--no-trim] [--target-lufs -14]\n' +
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
        result = normalizeVoiceFile(t.path, {targetLufs, trimSilence: !noTrim});
        seen.set(t.path, result);
        console.log(
          `  ${t.label.padEnd(18)} ${path.basename(t.path).padEnd(36)} ${result.beforeLufs != null ? `${result.beforeLufs.toFixed(1)} -> ${targetLufs.toFixed(1)} LUFS` : 'normalized'} (${result.durationSec.toFixed(2)}s)`,
        );
      }
      if (updateProps) {
        t.updateDuration(result.durationSec);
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
