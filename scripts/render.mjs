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
    'Usage: node scripts/render.mjs --comp ToolOverviewVideo|ToolThumbnail --props <props.json> --out <out.mp4|out.png> [--preview]',
  );
  process.exit(1);
}

const propsAbs = path.resolve(propsPath);
const props = JSON.parse(fs.readFileSync(propsAbs, 'utf8'));
fs.mkdirSync(stagedDir, {recursive: true});

const stage = (value) => {
  if (typeof value !== 'string' || value.trim().length === 0) return value;
  const candidates = [
    value,
    path.resolve(path.dirname(propsAbs), value),
    path.resolve(process.cwd(), value),
  ];
  const found = candidates.find(
    (c) => path.isAbsolute(c) && fs.existsSync(c) && fs.statSync(c).isFile(),
  );
  if (!found) return value; // already relative to public/
  const hash = createHash('sha1').update(found).digest('hex').slice(0, 8);
  const name = `${hash}-${path.basename(found)}`;
  fs.copyFileSync(found, path.join(stagedDir, name));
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

const measureLufs = (videoFile) => {
  try {
    const res = spawnSync(
      'ffmpeg',
      ['-i', videoFile, '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'],
      {encoding: 'utf8'},
    );
    const match = (res.stderr ?? '').match(/Integrated loudness:[\s\S]*?I:\s*(-?\d+(?:\.\d+)?)\s*LUFS/);
    return match ? parseFloat(match[1]) : null;
  } catch {
    return null;
  }
};

// Stage media assets
if (props.characters?.lead?.avatar) props.characters.lead.avatar = stage(props.characters.lead.avatar);
if (props.characters?.junior?.avatar) props.characters.junior.avatar = stage(props.characters.junior.avatar);
if (props.scenes?.intro?.omniVideo) props.scenes.intro.omniVideo = stage(props.scenes.intro.omniVideo);
if (props.scenes?.hook?.omniVideo) props.scenes.hook.omniVideo = stage(props.scenes.hook.omniVideo);
if (props.scenes?.closing?.omniVideo) props.scenes.closing.omniVideo = stage(props.scenes.closing.omniVideo);
if (props.audio?.bgm) props.audio.bgm = stage(props.audio.bgm);

const isStill = comp === 'ToolThumbnail';
const FPS = 30;
const CHAPTER_DEFS = [
  {label: 'オープニング・キャラ紹介', defaultSeconds: 15, minSeconds: 8, offset: 12, pad: 0.8},
  {label: '概要・結論', defaultSeconds: 18, minSeconds: 8, offset: 10, pad: 0.8},
  {label: '課題と流れ', defaultSeconds: 22, minSeconds: 10, offset: 10, pad: 0.8},
  {label: '主要機能と仕組み', defaultSeconds: 26, minSeconds: 12, offset: 10, pad: 0.9},
  {label: 'クイックスタート', defaultSeconds: 20, minSeconds: 10, offset: 10, pad: 0.8},
  {label: '強みと注意点（Pros/Cons）', defaultSeconds: 22, minSeconds: 10, offset: 10, pad: 0.8},
  {label: 'まとめ・レポート案内', defaultSeconds: 16, minSeconds: 8, offset: 10, pad: 1.2},
];

let chaptersTxt = '';
if (!isStill) {
  if (Array.isArray(props.audio?.narrationSegments)) {
    props.audio.narrationSegments = props.audio.narrationSegments.map((s) => (s ? stage(s) : null));
    props.audio.segmentDurations = props.audio.narrationSegments.map((s) =>
      s ? probeSeconds(s) : null,
    );
  }
  const durs = props.audio?.segmentDurations ?? [];
  let cursor = 0;
  const lines = [];
  for (let i = 0; i < CHAPTER_DEFS.length; i++) {
    const def = CHAPTER_DEFS[i];
    const sec = durs[i];
    const frames =
      typeof sec === 'number' && sec > 0
        ? Math.max(Math.round(def.minSeconds * FPS), def.offset + Math.ceil(sec * FPS) + Math.round(def.pad * FPS))
        : Math.round(def.defaultSeconds * FPS);
    const totalSec = Math.floor(cursor / FPS);
    const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const ss = String(totalSec % 60).padStart(2, '0');
    lines.push(`${mm}:${ss} ${def.label}`);
    cursor += frames;
  }
  props.durationInFrames = cursor;
  chaptersTxt = lines.join('\n') + '\n';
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
  const chaptersPath = outAbs.replace(/\.[^.]+$/, '.chapters.txt');
  fs.writeFileSync(chaptersPath, chaptersTxt, 'utf8');
  console.log(`Chapters written: ${chaptersPath}`);
  const lufs = measureLufs(outAbs);
  if (lufs != null) {
    console.log(`Integrated loudness: ${lufs.toFixed(1)} LUFS`);
  }
}

console.log(outAbs);
