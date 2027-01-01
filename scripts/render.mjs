#!/usr/bin/env node
/**
 * Render helper for tool-survey-video (16:9 YouTube explainer & thumbnail).
 *
 * Usage:
 *   node scripts/render.mjs --comp ToolOverviewVideo --props public/<slug>-props.json --out out/<slug>.mp4 [--preview]
 *   node scripts/render.mjs --comp ToolThumbnail     --props public/<slug>-props.json --out out/<slug>-thumb.png
 */
import {execFileSync, spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {reviewBgmAsset, reviewRenderedVideo, reviewVoiceAsset} from './review-audio.mjs';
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
const compsArg = getArg('comps');
const propsPath = getArg('props');
const outPath = getArg('out');
const previewMode = hasFlag('preview');
const skipAudioReview = hasFlag('skip-audio-review');
const prepareBundleDir = getArg('prepare-bundle');
const concurrencyArg = getArg('concurrency');
const frameArg = getArg('frame');
const shortsTempoRaw = getArg('shorts-tempo');
const shortsTempo =
  shortsTempoRaw != null ? Math.max(0.5, Math.min(2.0, Number(shortsTempoRaw) || 1.1)) : 1.1;

const targetComps = compsArg
  ? compsArg
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  : comp
    ? [comp]
    : [];

if (targetComps.length === 0 || !propsPath || (!outPath && !prepareBundleDir)) {
  console.error(
    'Usage: node scripts/render.mjs --comp ToolOverviewVideo|ToolShortsVideo|SafeZoneShorts|ToolThumbnail|ToolShortsThumbnail --props <props.json> --out <out.mp4|out.png> [--preview] [--shorts-tempo 1.10] [--frame <n>] [--concurrency <n>] [--prepare-bundle <dir>] [--comps A,B]',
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

const usedStagedNames = new Set();

const stage = (value) => {
  if (typeof value !== 'string' || value.trim().length === 0) return value;
  const found = resolveExistingFile(value);
  if (!found) return value;
  const hash = createHash('sha1').update(found).digest('hex').slice(0, 8);
  const name = `${hash}-${path.basename(found)}`;
  fs.copyFileSync(found, path.join(stagedDir, name));
  usedStagedNames.add(name);
  return `staged/${name}`;
};

const detectVolume = (audioFile) => {
  try {
    const res = spawnSync('ffmpeg', ['-i', audioFile, '-af', 'volumedetect', '-f', 'null', '-'], {
      encoding: 'utf8',
    });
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
const stageNormalizedSpeech = (value, tempo = 1.0) => {
  if (typeof value !== 'string' || value.trim().length === 0) return value;
  const found = resolveExistingFile(value);
  if (!found) return value;
  const hasTempo = Math.abs(tempo - 1.0) >= 0.005;
  const hash = createHash('sha1').update(found).digest('hex').slice(0, 8);
  const base = path.basename(found, path.extname(found));
  const tempoSuffix = hasTempo ? `-t${Math.round(tempo * 100)}` : '';
  const name = `${hash}-${base}-norm${tempoSuffix}.wav`;
  const dest = path.join(stagedDir, name);

  if (!skipAudioReview) {
    const voiceCheck = reviewVoiceAsset(found);
    if (!voiceCheck.ok) {
      throw new Error(
        `Input voice audio QA failed for ${path.basename(found)}:\n` +
          voiceCheck.errors.map((e) => `  - ${e}`).join('\n'),
      );
    }
  }

  const before = detectVolume(found);
  if (before.meanDb == null || before.meanDb < -55) {
    throw new Error(
      `Input speech audio appears silent or unreadable: ${found} (mean=${before.meanDb} dB)`,
    );
  }

  const gainDb = Math.max(-12, Math.min(12, TARGET_SPEECH_MEAN_DB - before.meanDb));
  const filters = [`volume=${gainDb.toFixed(2)}dB`, 'alimiter=limit=0.89:attack=5:release=50'];
  if (hasTempo) filters.push(`atempo=${tempo.toFixed(3)}`);
  const af = filters.join(',');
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
    `[audio-ok${hasTempo ? ` ${tempo.toFixed(2)}x` : ''}] ${path.basename(found)}: ${before.meanDb.toFixed(1)} dB -> ${after.meanDb.toFixed(1)} dB (peak ${after.maxDb?.toFixed(1) ?? '?'} dB)`,
  );
  usedStagedNames.add(name);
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
for (const omniKey of ['opener', 'intro', 'hook', 'closing', 'ending']) {
  const sc = props.scenes?.[omniKey];
  if (sc?.omniVideo) {
    sc.omniVideo = stage(sc.omniVideo);
    const dur = probeSeconds(sc.omniVideo);
    if (dur && dur > 0.5) {
      sc.omniVideoDurationSec = Number(dur.toFixed(2));
    }
  }
}
for (const sceneKey of ['hook', 'problem', 'features', 'quickstart', 'closing']) {
  if (props.scenes?.[sceneKey]?.illustration) {
    props.scenes[sceneKey].illustration = stage(props.scenes[sceneKey].illustration);
  }
  if (props.scenes?.[sceneKey]?.uiSpotlight?.src) {
    props.scenes[sceneKey].uiSpotlight.src = stage(props.scenes[sceneKey].uiSpotlight.src);
  }
}
if (props.thumbnail?.artwork) {
  props.thumbnail.artwork = stage(props.thumbnail.artwork);
}
if (props.audio?.bgm) {
  props.audio.bgm = stage(props.audio.bgm);
  if (!skipAudioReview) {
    const bgmStagedPath = path.join(publicDir, props.audio.bgm);
    if (fs.existsSync(bgmStagedPath)) {
      const bgmCheck = reviewBgmAsset(bgmStagedPath);
      if (!bgmCheck.ok) {
        for (const e of bgmCheck.errors) console.error(`[audio-review FAIL] ${e}`);
        process.exit(1);
      }
      console.log(
        `[audio-review PASS] BGM ${path.basename(bgmStagedPath)} (${bgmCheck.durationSec.toFixed(1)}s, 0 silence gaps)`,
      );
    }
  }
}
if (props.audio?.se && typeof props.audio.se === 'object') {
  for (const key of [
    'whoosh',
    'swoosh',
    'riser',
    'chime',
    'shimmer',
    'impact',
    'outro',
    'resolve',
    'pop',
    'tick',
    'type',
    'sparkle',
    'alert',
  ]) {
    if (typeof props.audio.se[key] === 'string' && props.audio.se[key].trim()) {
      props.audio.se[key] = stage(props.audio.se[key]);
    }
  }
}

const hasOverview = targetComps.includes('ToolOverviewVideo');
const hasShorts = targetComps.includes('ToolShortsVideo') || targetComps.includes('SafeZoneShorts');
const hasThumbnail =
  targetComps.includes('ToolThumbnail') || targetComps.includes('ToolShortsThumbnail');
const isSafeZoneStill = targetComps.length === 1 && targetComps[0] === 'SafeZoneShorts';
const isStill = targetComps.length === 1 && (hasThumbnail || isSafeZoneStill);
const isShorts = targetComps.length === 1 && targetComps[0] === 'ToolShortsVideo';
const FPS = 30;
const DEFAULT_LINE_PAUSE_SEC = 0.28;
const DEFAULT_OPENER_SEC = 2.8;
const DEFAULT_ENDING_SEC = 4.5;
const CHAPTER_DEFS = [
  {
    id: 'intro',
    label: 'オープニング・キャラ紹介',
    defaultSeconds: 15,
    minSeconds: 8,
    offset: 12,
    pad: 0.8,
  },
  {id: 'hook', label: '概要・結論', defaultSeconds: 18, minSeconds: 8, offset: 10, pad: 0.8},
  {id: 'problem', label: '課題と流れ', defaultSeconds: 22, minSeconds: 10, offset: 10, pad: 0.8},
  {
    id: 'features',
    label: '主要機能と仕組み',
    defaultSeconds: 26,
    minSeconds: 12,
    offset: 10,
    pad: 0.9,
  },
  {
    id: 'quickstart',
    label: 'クイックスタート',
    defaultSeconds: 20,
    minSeconds: 10,
    offset: 10,
    pad: 0.8,
  },
  {
    id: 'evaluation',
    label: '強みと注意点（Pros/Cons）',
    defaultSeconds: 22,
    minSeconds: 10,
    offset: 10,
    pad: 0.8,
  },
  {
    id: 'closing',
    label: 'まとめ・レポート案内',
    defaultSeconds: 16,
    minSeconds: 8,
    offset: 10,
    pad: 1.2,
  },
];

const formatStamp = (frames) => {
  const totalSec = Math.floor(frames / FPS);
  const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const ss = String(totalSec % 60).padStart(2, '0');
  return `${mm}:${ss}`;
};

let chaptersTxt = '';
let shortsProps = null;
if (!isStill || isSafeZoneStill) {
  // Keep original body dialogue audio paths before 1.0x staging so Shorts can build pitch-preserved tempo clips
  const originalBodyAudio = new Map();
  if (hasShorts) {
    for (const def of CHAPTER_DEFS) {
      if (def.id === 'intro') continue;
      const dialogue = props.scenes?.[def.id]?.dialogue;
      if (!Array.isArray(dialogue)) continue;
      originalBodyAudio.set(
        def.id,
        dialogue.map((l) => ({
          audioFile: l.audioFile ?? null,
          shortsAudioFile: l.shortsAudioFile ?? null,
        })),
      );
    }
  }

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
    lines.push(
      `${formatStamp(cursor)} ${props.meta?.chapterLabels?.opener?.trim() || '冒頭フック'}`,
    );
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

    lines.push(
      `${formatStamp(cursor)} ${props.meta?.chapterLabels?.[def.id]?.trim() || def.label}`,
    );
    cursor += frames;
  }

  if (props.scenes?.ending) {
    const endingSec = props.scenes.ending.durationSec ?? DEFAULT_ENDING_SEC;
    lines.push(
      `${formatStamp(cursor)} ${props.meta?.chapterLabels?.ending?.trim() || 'エンディング'}`,
    );
    cursor += Math.round(endingSec * FPS);
  }

  const computedOverviewFrames = cursor;
  chaptersTxt = `${lines.join('\n')}\n`;
  if (!isShorts && !isSafeZoneStill) {
    props.durationInFrames = computedOverviewFrames;
  } else {
    delete props.durationInFrames;
  }

  if (hasShorts) {
    shortsProps = structuredClone(props);
    delete shortsProps.durationInFrames;
    if (shortsProps.scenes?.opener?.audioFile) {
      const openerProbed = probeSeconds(shortsProps.scenes.opener.audioFile);
      if (openerProbed != null) {
        shortsProps.scenes.opener.durationSec = Number((openerProbed + 0.08).toFixed(2));
      }
    }
    const useTempo = Math.abs(shortsTempo - 1.0) >= 0.005;
    if (useTempo) {
      console.log(
        `[shorts-tempo] Preparing ${shortsTempo.toFixed(2)}x pitch-preserved body audio for ToolShortsVideo...`,
      );
    }
    for (const [sceneId, origEntries] of originalBodyAudio.entries()) {
      const rawDialogue = shortsProps.scenes?.[sceneId]?.dialogue;
      if (!Array.isArray(rawDialogue)) continue;
      const kept = [];
      const keptIndices = [];
      for (let i = 0; i < rawDialogue.length; i++) {
        const line = rawDialogue[i];
        if (!line || line.shortsExclude) continue;
        if (line.shortsText) line.text = line.shortsText;
        const orig = origEntries[i] ?? {audioFile: null, shortsAudioFile: null};
        const sourceAudio = orig.shortsAudioFile ?? orig.audioFile;
        if (sourceAudio && (useTempo || orig.shortsAudioFile)) {
          line.audioFile = stageNormalizedSpeech(sourceAudio, shortsTempo);
          const probed = probeSeconds(line.audioFile);
          if (probed != null) line.durationSec = probed;
        }
        delete line.shortsText;
        delete line.shortsAudioFile;
        delete line.shortsDurationSec;
        kept.push(line);
        keptIndices.push(i);
      }
      const sceneObj = shortsProps.scenes[sceneId];
      sceneObj.dialogue = kept;
      // Keep line-indexed visual specs synchronized when shortsExclude drops lines
      if (keptIndices.length > 0 && keptIndices.length < rawDialogue.length) {
        const remapArr = (arr) =>
          Array.isArray(arr) && arr.length > 0
            ? keptIndices.map((oldIdx) => arr[Math.min(oldIdx, arr.length - 1)])
            : arr;
        if (sceneObj.layeredArchitecture?.stepsByLine) {
          sceneObj.layeredArchitecture.stepsByLine = remapArr(
            sceneObj.layeredArchitecture.stepsByLine,
          );
        }
        if (sceneObj.comparisonStage3D?.axisByLine) {
          sceneObj.comparisonStage3D.axisByLine = remapArr(sceneObj.comparisonStage3D.axisByLine);
        }
        if (sceneObj.architectureStack3D?.layerByLine) {
          sceneObj.architectureStack3D.layerByLine = remapArr(
            sceneObj.architectureStack3D.layerByLine,
          );
        }
        if (sceneObj.audioWave3D?.stageByLine) {
          sceneObj.audioWave3D.stageByLine = remapArr(sceneObj.audioWave3D.stageByLine);
        }
        if (sceneObj.audioWave3D?.transcriptDemo?.activeOnLineIndex !== undefined) {
          const oldToNew = new Map(keptIndices.map((oldIdx, newIdx) => [oldIdx, newIdx]));
          const raw = sceneObj.audioWave3D.transcriptDemo.activeOnLineIndex;
          const mapped = (Array.isArray(raw) ? raw : [raw])
            .map((oldIdx) => oldToNew.get(oldIdx))
            .filter((newIdx) => newIdx !== undefined);
          sceneObj.audioWave3D.transcriptDemo.activeOnLineIndex = mapped;
        }
        if (sceneObj.meshPipeline3D?.stageByLine) {
          sceneObj.meshPipeline3D.stageByLine = remapArr(sceneObj.meshPipeline3D.stageByLine);
        }
        if (sceneObj.flowDiagram?.highlightByLine) {
          sceneObj.flowDiagram.highlightByLine = remapArr(sceneObj.flowDiagram.highlightByLine);
        }
        if (sceneObj.comparisonTable?.highlightByLine) {
          sceneObj.comparisonTable.highlightByLine = remapArr(
            sceneObj.comparisonTable.highlightByLine,
          );
        }
        if (Array.isArray(sceneObj.uiSpotlight?.spotlights)) {
          const oldToNew = new Map(keptIndices.map((oldIdx, newIdx) => [oldIdx, newIdx]));
          for (const sp of sceneObj.uiSpotlight.spotlights) {
            if (Array.isArray(sp?.lineIndices)) {
              sp.lineIndices = sp.lineIndices
                .map((oldIdx) => oldToNew.get(oldIdx))
                .filter((newIdx) => newIdx !== undefined);
            }
          }
        }
        if (Array.isArray(sceneObj.videoShowcase?.clips)) {
          const oldToNew = new Map(keptIndices.map((oldIdx, newIdx) => [oldIdx, newIdx]));
          for (const clip of sceneObj.videoShowcase.clips) {
            if (Array.isArray(clip?.lineIndices)) {
              clip.lineIndices = clip.lineIndices
                .map((oldIdx) => oldToNew.get(oldIdx))
                .filter((newIdx) => newIdx !== undefined);
            }
          }
        }
      }
    }
  }
}

const env = {
  ...process.env,
  NODE_OPTIONS: [process.env.NODE_OPTIONS, '--dns-result-order=ipv4first']
    .filter(Boolean)
    .join(' '),
};

if (prepareBundleDir) {
  const prepAbs = path.resolve(prepareBundleDir);
  const bundleDir = path.join(prepAbs, 'bundle');
  fs.rmSync(prepAbs, {recursive: true, force: true});
  fs.mkdirSync(prepAbs, {recursive: true});

  const bundleRes = spawnSync(
    'npx',
    ['remotion', 'bundle', 'src/index.ts', `--out-dir=${bundleDir}`],
    {cwd: root, stdio: 'inherit', env},
  );
  if (bundleRes.status !== 0) {
    console.error(`Bundle failed (exit ${bundleRes.status})`);
    process.exit(bundleRes.status ?? 1);
  }

  // Prune stale staged files and unused static assets so remote upload stays lean
  for (const rel of [path.join('public', 'staged'), 'staged']) {
    const dir = path.join(bundleDir, rel);
    if (fs.existsSync(dir)) {
      for (const entry of fs.readdirSync(dir)) {
        if (!usedStagedNames.has(entry)) {
          fs.rmSync(path.join(dir, entry), {recursive: true, force: true});
        }
      }
    }
  }
  if (!hasThumbnail) {
    for (const rel of [path.join('public', 'thumbnails'), 'thumbnails']) {
      fs.rmSync(path.join(bundleDir, rel), {recursive: true, force: true});
    }
  }
  if (!hasOverview) {
    for (const f of ['op-omni-bg.mp4', 'ed-omni-bg.mp4']) {
      for (const rel of [path.join('public', 'media', f), path.join('media', f)]) {
        fs.rmSync(path.join(bundleDir, rel), {force: true});
      }
    }
  }

  const propsByComp = {};
  for (const c of targetComps) {
    const sourceProps =
      (c === 'ToolShortsVideo' || c === 'SafeZoneShorts') && shortsProps ? shortsProps : props;
    const cloned = structuredClone(sourceProps);
    if (c === 'ToolShortsVideo' || c === 'SafeZoneShorts') {
      delete cloned.durationInFrames;
    }
    const fname = `props-${c}.json`;
    fs.writeFileSync(path.join(prepAbs, fname), JSON.stringify(cloned));
    propsByComp[c] = fname;
  }
  fs.writeFileSync(path.join(prepAbs, 'props.json'), JSON.stringify(props));
  fs.writeFileSync(
    path.join(prepAbs, 'meta.json'),
    JSON.stringify(
      {
        comp: targetComps[0],
        comps: targetComps,
        propsByComp,
        isStill,
        isShorts,
        previewMode,
        chaptersTxt: hasOverview ? chaptersTxt : '',
      },
      null,
      2,
    ),
  );
  console.log(`Prepared bundle (${targetComps.join(', ')}): ${prepAbs}`);
  process.exit(0);
}

const tmpProps = path.join(stagedDir, `props-${Date.now()}.json`);
const activeProps =
  (comp === 'ToolShortsVideo' || comp === 'SafeZoneShorts') && shortsProps ? shortsProps : props;
fs.writeFileSync(tmpProps, JSON.stringify(activeProps));
const outAbs = path.resolve(outPath);
fs.mkdirSync(path.dirname(outAbs), {recursive: true});

const stillFrame = frameArg ?? (isSafeZoneStill ? '150' : undefined);
const remotionArgs = isStill
  ? [
      'remotion',
      'still',
      'src/index.ts',
      comp,
      outAbs,
      `--props=${tmpProps}`,
      ...(stillFrame != null ? [`--frame=${stillFrame}`] : []),
    ]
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
      ...(concurrencyArg ? [`--concurrency=${concurrencyArg}`] : []),
    ];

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
  if (!skipAudioReview) {
    const audioReview = reviewRenderedVideo(outAbs);
    if (audioReview.volume.meanDb != null) {
      console.log(
        `Final video audio: mean=${audioReview.volume.meanDb.toFixed(1)} dB, max=${audioReview.volume.maxDb?.toFixed(1) ?? '?'} dB`,
      );
    }
    if (!audioReview.ok) {
      console.error(`[audio-review FAIL] ${path.basename(outAbs)} has BGM/audio issues:`);
      for (const e of audioReview.errors) console.error(`  - ${e}`);
      process.exit(1);
    }
    console.log(`[audio-review PASS] ${path.basename(outAbs)}: 0 unexpected BGM dropouts`);
  } else {
    const vol = detectVolume(outAbs);
    if (vol.meanDb != null) {
      console.log(
        `Final video audio: mean=${vol.meanDb.toFixed(1)} dB, max=${vol.maxDb?.toFixed(1) ?? '?'} dB`,
      );
    }
  }
}

console.log(outAbs);
