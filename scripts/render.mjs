#!/usr/bin/env node
/**
 * Render helper for tool-survey-video (16:9 YouTube explainer & thumbnail).
 *
 * Usage:
 *   node scripts/render.mjs --comp ToolOverviewVideo --props sample/props-imozuru.json --out out/imozuru.mp4 [--preview]
 *   node scripts/render.mjs --comp ToolThumbnail     --props sample/props-imozuru.json --out out/imozuru-thumb.png
 */
import {execFileSync, spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {validateProps} from './validate-props.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(root, 'public');
const stagedDir = path.join(publicDir, 'staged');

const args = process.argv.slice(2);
const getArg = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const hasFlag = (name) => args.includes(`--${name}`);

const comp = getArg('comp');
const propsPath = getArg('props');
const outPath = getArg('out');
const previewMode = hasFlag('preview');

if (!comp || !propsPath || !outPath) {
  console.error(
    'Usage: node scripts/render.mjs --comp ToolOverviewVideo|ToolShortsVideo|ToolThumbnail --props <props.json> --out <out.mp4|out.png> [--preview]',
  );
  process.exit(1);
}

const propsAbs = path.resolve(propsPath);
const props = JSON.parse(fs.readFileSync(propsAbs, 'utf8'));
const validation = validateProps(props);
for (const w of validation.warnings) console.warn(`[props-warn] ${w}`);
if (validation.errors.length > 0) {
  for (const e of validation.errors) console.error(`[props-error] ${e}`);
  process.exit(1);
}
fs.mkdirSync(stagedDir, {recursive: true});

const resolveExistingFile = (value) => {
  if (typeof value !== 'string' || value.trim().length === 0) return null;
  const candidates = [
    value,
    path.resolve(path.dirname(propsAbs), value),
    path.resolve(process.cwd(), value),
    path.resolve(publicDir, value),
  ];
  return (
    candidates.find((c) => path.isAbsolute(c) && fs.existsSync(c) && fs.statSync(c).isFile()) ??
    null
  );
};

const stage = (value) => {
  if (typeof value !== 'string' || value.trim().length === 0) return value;
  const found = resolveExistingFile(value);
  if (!found) return value;
  const hash = createHash('sha1').update(found).digest('hex').slice(0, 8);
  const name = `${hash}-${path.basename(found)}`;
  fs.copyFileSync(found, path.join(stagedDir, name));
  return `staged/${name}`;
};

const detectVolume = (audioFile) => {
  try {
    const res = spawnSync(
      'ffmpeg',
      ['-i', audioFile, '-af', 'volumedetect', '-f', 'null', '-'],
      {encoding: 'utf8'},
    );
    const stderr = res.stderr ?? '';
    const meanMatch = stderr.match(/mean_volume:\s*(-?\d+(?:\.\d+)?)\s*dB/);
    const maxMatch = stderr.match(/max_volume:\s*(-?\d+(?:\.\d+)?)\s*dB/);
    return {
      meanDb: meanMatch ? parseFloat(meanMatch[1]) : null,
      maxDb: maxMatch ? parseFloat(maxMatch[1]) : null,
    };
  } catch {
    return {meanDb: null, maxDb: null};
  }
};

// Normalize speech clips using linear RMS gain + gentle peak limiter (safe for short <3s clips where
// single-pass ffmpeg loudnorm can collapse volume by 30+ dB). Includes a post-normalization sanity gate.
const TARGET_SPEECH_MEAN_DB = -16.0;
const MIN_SAFE_MEAN_DB = -26.0;
const stageNormalizedSpeech = (value) => {
  if (typeof value !== 'string' || value.trim().length === 0) return value;
  const found = resolveExistingFile(value);
  if (!found) return value;
  const hash = createHash('sha1').update(found).digest('hex').slice(0, 8);
  const base = path.basename(found, path.extname(found));
  const name = `${hash}-${base}-norm.wav`;
  const dest = path.join(stagedDir, name);

  const before = detectVolume(found);
  if (before.meanDb == null || before.meanDb < -55) {
    throw new Error(`Input speech audio appears silent or unreadable: ${found} (mean=${before.meanDb} dB)`);
  }

  const gainDb = Math.max(-12, Math.min(12, TARGET_SPEECH_MEAN_DB - before.meanDb));
  const af = `volume=${gainDb.toFixed(2)}dB,alimiter=limit=0.89:attack=5:release=50`;
  const res = spawnSync(
    'ffmpeg',
    ['-y', '-i', found, '-af', af, '-ar', '24000', '-ac', '1', '-c:a', 'pcm_s16le', dest],
    {encoding: 'utf8'},
  );
  if (res.status !== 0 || !fs.existsSync(dest)) {
    throw new Error(`Failed to normalize speech audio: ${found}`);
  }

  // Post-normalization audio sanity gate: abort immediately if any clip is unexpectedly quiet/crushed
  const after = detectVolume(dest);
  if (after.meanDb == null || after.meanDb < MIN_SAFE_MEAN_DB) {
    throw new Error(
      `Audio sanity check failed after normalization for ${path.basename(found)}: ` +
        `mean=${after.meanDb} dB (min allowed ${MIN_SAFE_MEAN_DB} dB).`,
    );
  }
  console.log(
    `[audio-ok] ${path.basename(found)}: ${before.meanDb.toFixed(1)} dB -> ${after.meanDb.toFixed(1)} dB (peak ${after.maxDb?.toFixed(1) ?? '?'} dB)`,
  );
  return `staged/${name}`;
};

const probeSeconds = (stagedName) => {
  try {
    const file = path.join(publicDir, stagedName);
    const out = execFileSync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file],
      {encoding: 'utf8'},
    );
    const sec = parseFloat(out.trim());
    return Number.isFinite(sec) ? sec : null;
  } catch {
    return null;
  }
};

// Stage media assets
for (const role of ['lead', 'junior']) {
  const ch = props.characters?.[role];
  if (!ch) continue;
  if (ch.avatar) ch.avatar = stage(ch.avatar);
  if (ch.avatars && typeof ch.avatars === 'object') {
    for (const [emo, file] of Object.entries(ch.avatars)) {
      if (typeof file === 'string' && file.trim()) {
        ch.avatars[emo] = stage(file);
      }
    }
  }
}
if (props.scenes?.opener?.omniVideo) props.scenes.opener.omniVideo = stage(props.scenes.opener.omniVideo);
if (props.scenes?.intro?.omniVideo) props.scenes.intro.omniVideo = stage(props.scenes.intro.omniVideo);
if (props.scenes?.hook?.omniVideo) props.scenes.hook.omniVideo = stage(props.scenes.hook.omniVideo);
if (props.scenes?.closing?.omniVideo) props.scenes.closing.omniVideo = stage(props.scenes.closing.omniVideo);
if (props.scenes?.ending?.omniVideo) props.scenes.ending.omniVideo = stage(props.scenes.ending.omniVideo);
if (props.audio?.bgm) props.audio.bgm = stage(props.audio.bgm);
if (props.audio?.se && typeof props.audio.se === 'object') {
  for (const key of ['whoosh', 'chime', 'impact', 'outro', 'pop', 'sparkle', 'alert']) {
    if (typeof props.audio.se[key] === 'string' && props.audio.se[key].trim()) {
      props.audio.se[key] = stage(props.audio.se[key]);
    }
  }
}

const isStill = comp === 'ToolThumbnail';
const isShorts = comp === 'ToolShortsVideo';
const FPS = 30;
const DEFAULT_LINE_PAUSE_SEC = 0.28;
const DEFAULT_OPENER_SEC = 2.8;
const DEFAULT_ENDING_SEC = 4.5;
const CHAPTER_DEFS = [
  {id: 'intro', label: 'オープニング・キャラ紹介', defaultSeconds: 15, minSeconds: 8, offset: 12, pad: 0.8},
  {id: 'hook', label: '概要・結論', defaultSeconds: 18, minSeconds: 8, offset: 10, pad: 0.8},
  {id: 'problem', label: '課題と流れ', defaultSeconds: 22, minSeconds: 10, offset: 10, pad: 0.8},
  {id: 'features', label: '主要機能と仕組み', defaultSeconds: 26, minSeconds: 12, offset: 10, pad: 0.9},
  {id: 'quickstart', label: 'クイックスタート', defaultSeconds: 20, minSeconds: 10, offset: 10, pad: 0.8},
  {id: 'evaluation', label: '強みと注意点（Pros/Cons）', defaultSeconds: 22, minSeconds: 10, offset: 10, pad: 0.8},
  {id: 'closing', label: 'まとめ・レポート案内', defaultSeconds: 16, minSeconds: 8, offset: 10, pad: 1.2},
];

const formatStamp = (frames) => {
  const totalSec = Math.floor(frames / FPS);
  const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const ss = String(totalSec % 60).padStart(2, '0');
  return `${mm}:${ss}`;
};

let chaptersTxt = '';
if (!isStill) {
  // Stage & loudness-normalize opener voice hook if present
  if (props.scenes?.opener?.audioFile) {
    props.scenes.opener.audioFile = stageNormalizedSpeech(props.scenes.opener.audioFile);
    const probed = probeSeconds(props.scenes.opener.audioFile);
    if (probed != null) {
      props.scenes.opener.durationSec = Math.max(
        props.scenes.opener.durationSec ?? DEFAULT_OPENER_SEC,
        Number((probed + 0.3).toFixed(2)),
      );
    }
  }

  // Stage & loudness-normalize per-line dialogue audio if present
  for (const def of CHAPTER_DEFS) {
    const dialogue = props.scenes?.[def.id]?.dialogue;
    if (!Array.isArray(dialogue)) continue;
    for (const line of dialogue) {
      if (line.audioFile) {
        line.audioFile = stageNormalizedSpeech(line.audioFile);
        const probed = probeSeconds(line.audioFile);
        if (probed != null) line.durationSec = probed;
      }
    }
  }

  // Fallback chapter-level narration segments
  if (Array.isArray(props.audio?.narrationSegments)) {
    props.audio.narrationSegments = props.audio.narrationSegments.map((s) =>
      s ? stageNormalizedSpeech(s) : null,
    );
    props.audio.segmentDurations = props.audio.narrationSegments.map((s) =>
      s ? probeSeconds(s) : null,
    );
  }

  const durs = props.audio?.segmentDurations ?? [];
  let cursor = 0;
  const lines = [];

  if (props.scenes?.opener) {
    const openerSec = props.scenes.opener.durationSec ?? DEFAULT_OPENER_SEC;
    lines.push(`${formatStamp(cursor)} 冒頭フック`);
    cursor += Math.round(openerSec * FPS);
  }

  for (let i = 0; i < CHAPTER_DEFS.length; i++) {
    const def = CHAPTER_DEFS[i];
    const dialogue = props.scenes?.[def.id]?.dialogue;
    const hasPerLine =
      Array.isArray(dialogue) &&
      dialogue.length > 0 &&
      dialogue.some((l) => typeof l.durationSec === 'number' && l.durationSec > 0);

    let frames;
    if (hasPerLine) {
      let narrationFrames = 0;
      for (let j = 0; j < dialogue.length; j++) {
        const l = dialogue[j];
        const sec =
          typeof l.durationSec === 'number' && l.durationSec > 0
            ? l.durationSec
            : Math.max(1.8, l.text.length * 0.14);
        const pauseSec = j < dialogue.length - 1 ? (l.pauseAfterSec ?? DEFAULT_LINE_PAUSE_SEC) : 0;
        narrationFrames += Math.ceil(sec * FPS) + Math.round(pauseSec * FPS);
      }
      frames = Math.max(
        Math.round(def.minSeconds * FPS),
        def.offset + narrationFrames + Math.round(def.pad * FPS),
      );
    } else {
      const sec = durs[i];
      frames =
        typeof sec === 'number' && sec > 0
          ? Math.max(
              Math.round(def.minSeconds * FPS),
              def.offset + Math.ceil(sec * FPS) + Math.round(def.pad * FPS),
            )
          : Math.round(def.defaultSeconds * FPS);
    }

    lines.push(`${formatStamp(cursor)} ${def.label}`);
    cursor += frames;
  }

  if (props.scenes?.ending) {
    const endingSec = props.scenes.ending.durationSec ?? DEFAULT_ENDING_SEC;
    lines.push(`${formatStamp(cursor)} エンディング`);
    cursor += Math.round(endingSec * FPS);
  }

  if (!isShorts) {
    props.durationInFrames = cursor;
    chaptersTxt = lines.join('\n') + '\n';
  } else {
    delete props.durationInFrames;
  }
}

const tmpProps = path.join(stagedDir, `props-${Date.now()}.json`);
fs.writeFileSync(tmpProps, JSON.stringify(props));
const outAbs = path.resolve(outPath);
fs.mkdirSync(path.dirname(outAbs), {recursive: true});

const remotionArgs = isStill
  ? ['remotion', 'still', 'src/index.ts', comp, outAbs, `--props=${tmpProps}`]
  : [
      'remotion',
      'render',
      'src/index.ts',
      comp,
      outAbs,
      `--props=${tmpProps}`,
      '--codec=h264',
      '--crf=18',
      ...(previewMode ? ['--scale=0.5'] : []),
    ];

const env = {
  ...process.env,
  NODE_OPTIONS: [process.env.NODE_OPTIONS, '--dns-result-order=ipv4first'].filter(Boolean).join(' '),
};

const result = spawnSync('npx', remotionArgs, {cwd: root, stdio: 'inherit', env});
fs.rmSync(tmpProps, {force: true});
if (result.status !== 0) {
  console.error(`Render failed (exit ${result.status})`);
  process.exit(result.status ?? 1);
}

if (!isStill) {
  if (!isShorts && chaptersTxt) {
    const chaptersPath = outAbs.replace(/\.[^.]+$/, '.chapters.txt');
    fs.writeFileSync(chaptersPath, chaptersTxt, 'utf8');
    console.log(`Chapters written: ${chaptersPath}`);
  }
  const vol = detectVolume(outAbs);
  if (vol.meanDb != null) {
    console.log(`Final video audio: mean=${vol.meanDb.toFixed(1)} dB, max=${vol.maxDb?.toFixed(1) ?? '?'} dB`);
  }
}

console.log(outAbs);
