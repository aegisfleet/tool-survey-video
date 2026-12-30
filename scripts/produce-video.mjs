#!/usr/bin/env node
/**
 * One-shot production runner for aegisfleet/tool-survey-video.
 * Chains:
 *   1. Voice loudness normalization (-14 LUFS) + props duration sync
 *   2. Static props validation + pre-render audio QA
 *   3. Single-runtime Google Colab L4 batch render (16:9 Overview + 9:16 Shorts)
 *   4. Automated QA contact sheet extraction (16:9 & 9:16)
 *   5. Thumbnail conversion (1920x1080 & 1080x1920 JPEG < 2 MB)
 *   6. Optional private YouTube upload pair (--upload) with both 16:9 & 9:16 thumbnails
 */
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const opts = {
    slug: '',
    props: '',
    outDir: '/tmp/tool-survey-out',
    title: '',
    shortsTitle: '',
    overviewThumb: '',
    shortsThumb: '',
    accelerator: 'L4',
    privacy: 'private',
    upload: false,
    forceUpload: false,
    leadTempo: '1.12',
    juniorTempo: '1.12',
    skipNormalize: false,
    skipAudioReview: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      const v = argv[++i];
      if (!v) throw new Error(`Missing value for ${a}`);
      return v;
    };
    switch (a) {
      case '--slug':
        opts.slug = next();
        break;
      case '--props':
        opts.props = next();
        break;
      case '--out-dir':
        opts.outDir = next();
        break;
      case '--title':
        opts.title = next();
        break;
      case '--shorts-title':
        opts.shortsTitle = next();
        break;
      case '--overview-thumb':
      case '--overview-thumbnail':
        opts.overviewThumb = next();
        break;
      case '--shorts-thumb':
      case '--shorts-thumbnail':
        opts.shortsThumb = next();
        break;
      case '--accelerator':
        opts.accelerator = next();
        break;
      case '--privacy':
        opts.privacy = next();
        break;
      case '--upload':
        opts.upload = true;
        break;
      case '--force-upload':
        opts.forceUpload = true;
        break;
      case '--lead-tempo':
        opts.leadTempo = next();
        break;
      case '--junior-tempo':
        opts.juniorTempo = next();
        break;
      case '--skip-normalize':
        opts.skipNormalize = true;
        break;
      case '--skip-audio-review':
        opts.skipAudioReview = true;
        break;
      case '-h':
      case '--help':
        console.log(`Usage:
  npm run produce -- --slug <slug> --props <props.json> \\
    [--out-dir /tmp/tool-survey-out] [--accelerator L4] \\
    [--overview-thumb <img16x9>] [--shorts-thumb <img9x16>] \\
    [--title "<16:9 title>"] [--shorts-title "<9:16 title>"] \\
    [--lead-tempo 1.12] [--junior-tempo 1.12] [--upload] [--force-upload] [--privacy private] [--skip-normalize] [--skip-audio-review]`);
        process.exit(0);
        break;
      default:
        throw new Error(`Unknown argument: ${a}`);
    }
  }
  if (!opts.slug || !opts.props) {
    throw new Error('--slug and --props are required.');
  }
  return opts;
}

function run(cmd, args, label) {
  console.log(`\n[produce] >>> ${label}`);
  const res = spawnSync(cmd, args, {cwd: REPO_ROOT, stdio: 'inherit'});
  if (res.status !== 0) {
    throw new Error(`Step failed (${label}): exit ${res.status}`);
  }
}

function convertThumb(srcPath, dstPath, width, height) {
  run(
    'ffmpeg',
    ['-y', '-i', srcPath, '-vf', `scale=${width}:${height}:flags=lanczos`, '-q:v', '2', dstPath],
    `Convert thumbnail (${width}x${height} JPEG): ${path.basename(dstPath)}`,
  );
}

function extractQaSheets(overviewMp4, shortsMp4, qaDir) {
  fs.mkdirSync(qaDir, {recursive: true});
  const ovTimes = [1.5, 4.7, 7.8, 36.0, 84.0, 108.0];
  const ovFrames = ovTimes.map((t, idx) => {
    const out = path.join(qaDir, `ov_${idx}.png`);
    spawnSync('ffmpeg', ['-y', '-ss', String(t), '-i', overviewMp4, '-frames:v', '1', out], {
      stdio: 'ignore',
    });
    return out;
  });
  if (ovFrames.every((f) => fs.existsSync(f))) {
    spawnSync(
      'ffmpeg',
      [
        '-y',
        ...ovFrames.flatMap((f) => ['-i', f]),
        '-filter_complex',
        'xstack=inputs=6:layout=0_0|w0_0|w0+w1_0|0_h0|w0_h0|w0+w1_h0,scale=1920:-1',
        path.join(qaDir, 'qa_overview.jpg'),
      ],
      {stdio: 'ignore'},
    );
  }
  const shTimes = [1.5, 7.8, 60.0, 130.0];
  const shFrames = shTimes.map((t, idx) => {
    const out = path.join(qaDir, `sh_${idx}.png`);
    spawnSync('ffmpeg', ['-y', '-ss', String(t), '-i', shortsMp4, '-frames:v', '1', out], {
      stdio: 'ignore',
    });
    return out;
  });
  if (shFrames.every((f) => fs.existsSync(f))) {
    spawnSync(
      'ffmpeg',
      [
        '-y',
        ...shFrames.flatMap((f) => ['-i', f]),
        '-filter_complex',
        'hstack=inputs=4,scale=1920:-1',
        path.join(qaDir, 'qa_shorts.jpg'),
      ],
      {stdio: 'ignore'},
    );
  }
  console.log(`[produce] QA contact sheets written to ${qaDir}`);
}

function verifyQaGate(qaDir) {
  const checks = [
    {label: '16:9 Overview', file: path.join(qaDir, 'quality-overview.json')},
    {label: '9:16 Shorts', file: path.join(qaDir, 'quality-shorts.json')},
  ];
  const failures = [];
  const summary = [];
  for (const {label, file} of checks) {
    if (!fs.existsSync(file)) {
      failures.push(`${label}: missing QA report (${path.basename(file)})`);
      continue;
    }
    let report;
    try {
      report = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (err) {
      failures.push(`${label}: unreadable QA report (${err.message})`);
      continue;
    }
    const status = report?.status || 'UNKNOWN';
    const glitches = report?.cadence?.cadenceGlitches ?? '?';
    const color = report?.meta?.color_space ?? 'unknown';
    summary.push(`${label}=${status} (color=${color}, glitches=${glitches})`);
    if (status !== 'PASS') {
      const errs = Array.isArray(report?.errors) ? report.errors.join('; ') : 'status != PASS';
      failures.push(`${label}: ${status} (${errs})`);
    }
  }
  if (failures.length > 0) {
    throw new Error(
      `QA gate blocked upload:\n  - ${failures.join('\n  - ')}\nPass --force-upload to override.`,
    );
  }
  console.log(`[produce] QA gate PASSED (${summary.join(', ')})`);
}

function preflight(opts) {
  const errors = [];
  const propsAbs = path.resolve(REPO_ROOT, opts.props);
  if (!fs.existsSync(propsAbs)) {
    errors.push(`Props file not found: ${opts.props}`);
  } else {
    try {
      const props = JSON.parse(fs.readFileSync(propsAbs, 'utf8'));
      const propsDir = path.dirname(propsAbs);
      const checkAudio = (relPath, label) => {
        if (!relPath) return;
        const candidates = path.isAbsolute(relPath)
          ? [relPath]
          : [path.resolve(propsDir, relPath), path.resolve(REPO_ROOT, 'public', relPath)];
        if (!candidates.some((p) => fs.existsSync(p))) {
          errors.push(`Missing audio file (${label}): ${relPath}`);
        }
      };
      checkAudio(props.scenes?.opener?.audioFile, 'opener');
      for (const sk of [
        'intro',
        'hook',
        'problem',
        'features',
        'quickstart',
        'evaluation',
        'closing',
      ]) {
        const dialogue = props.scenes?.[sk]?.dialogue;
        if (!Array.isArray(dialogue)) continue;
        dialogue.forEach((line, idx) => {
          checkAudio(line?.audioFile, `${sk}[${idx}]`);
          checkAudio(line?.shortsAudioFile, `${sk}[${idx}].shorts`);
        });
      }
    } catch (e) {
      errors.push(`Invalid JSON in props file ${opts.props}: ${e.message}`);
    }
  }

  const checkThumbQa = (thumbPath, isShorts) => {
    const absPath = path.resolve(REPO_ROOT, thumbPath);
    if (!fs.existsSync(absPath)) {
      errors.push(`${isShorts ? '9:16' : '16:9'} thumbnail file not found: ${thumbPath}`);
      return;
    }
    const qaArgs = ['scripts/review-thumbnail.py', '--image', absPath];
    if (isShorts) qaArgs.push('--shorts');
    const qaRes = spawnSync('python3', qaArgs, {cwd: REPO_ROOT, encoding: 'utf8'});
    if (qaRes.stdout?.trim()) console.log(qaRes.stdout.trim());
    if (qaRes.status !== 0) {
      errors.push(
        `${isShorts ? '9:16' : '16:9'} thumbnail QA failed: ${(qaRes.stdout || qaRes.stderr || '').trim()}`,
      );
    }
  };
  if (opts.overviewThumb) checkThumbQa(opts.overviewThumb, false);
  if (opts.shortsThumb) checkThumbQa(opts.shortsThumb, true);
  if (opts.title) {
    if (opts.title.length > 60) {
      errors.push(`--title is ${opts.title.length} chars (max 60 chars).`);
    }
    if (!opts.title.includes('｜')) {
      errors.push(
        "--title must use full-width pipe '｜' (not half-width '|') to match upload-youtube.mjs title check.",
      );
    }
  }
  if (opts.shortsTitle) {
    if (opts.shortsTitle.length > 50) {
      errors.push(`--shorts-title is ${opts.shortsTitle.length} chars (max 50 chars).`);
    }
    if (!opts.shortsTitle.includes('#Shorts')) {
      errors.push("--shorts-title must include exact '#Shorts' tag (capital S).");
    }
    if (!opts.shortsTitle.includes('｜')) {
      errors.push(
        "--shorts-title must use full-width pipe '｜' (format: '<一言フック>｜<ツール名> #Shorts').",
      );
    }
  }

  if (errors.length > 0) {
    throw new Error(`Preflight failed (shift-left check):\n  - ${errors.join('\n  - ')}`);
  }
  console.log('[produce] 0/5 Preflight check passed (props, audio files, thumbnails, titles OK).');
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  preflight(opts);
  fs.mkdirSync(opts.outDir, {recursive: true});

  const overviewMp4 = path.join(opts.outDir, `${opts.slug}-overview.mp4`);
  const shortsMp4 = path.join(opts.outDir, `${opts.slug}-shorts.mp4`);
  const qaDir = path.join(opts.outDir, `${opts.slug}-qa`);

  if (!opts.skipNormalize) {
    run(
      'node',
      [
        'scripts/normalize-voice.mjs',
        '--props',
        opts.props,
        '--update-props',
        '--auto-fit-opener',
        '--lead-tempo',
        opts.leadTempo,
        '--junior-tempo',
        opts.juniorTempo,
      ],
      `1/5 Voice loudness normalization (-14 LUFS, lead ${opts.leadTempo}x / junior ${opts.juniorTempo}x) + opener pace fit`,
    );
  }
  run('node', ['scripts/validate-props.mjs', opts.props], '2/5 Static props validation');
  run(
    'node',
    ['scripts/review-audio.mjs', '--props', opts.props],
    '2b/5 Pre-render audio quality review',
  );

  const colabArgs = [
    'scripts/render-colab.py',
    '--props',
    opts.props,
    '--variant',
    'gpu',
    '--accelerator',
    opts.accelerator,
    '--job',
    `ToolOverviewVideo:${overviewMp4}`,
    '--job',
    `ToolShortsVideo:${shortsMp4}`,
  ];
  if (opts.skipAudioReview) colabArgs.push('--skip-audio-review');
  run('python3', colabArgs, `3/5 Colab ${opts.accelerator} batch render (16:9 + 9:16)`);

  extractQaSheets(overviewMp4, shortsMp4, qaDir);
  run(
    'python3',
    [
      'scripts/review-video-quality.py',
      '--video',
      overviewMp4,
      '--out',
      path.join(qaDir, 'quality-overview.json'),
    ],
    '4b/5 Post-render video QA (Rec.709, PTS cadence, visual tempo lulls — 16:9)',
  );
  run(
    'python3',
    [
      'scripts/review-video-quality.py',
      '--video',
      shortsMp4,
      '--out',
      path.join(qaDir, 'quality-shorts.json'),
    ],
    '4c/5 Post-render video QA (Rec.709, PTS cadence, visual tempo lulls — 9:16)',
  );

  let ovThumbJpg = '';
  if (opts.overviewThumb) {
    ovThumbJpg = path.join(opts.outDir, `${opts.slug}-thumb-16x9.jpg`);
    convertThumb(opts.overviewThumb, ovThumbJpg, 1920, 1080);
  }
  let shThumbJpg = '';
  if (opts.shortsThumb) {
    shThumbJpg = path.join(opts.outDir, `${opts.slug}-thumb-9x16.jpg`);
    convertThumb(opts.shortsThumb, shThumbJpg, 1080, 1920);
  }

  if (opts.upload) {
    if (!opts.forceUpload) {
      verifyQaGate(qaDir);
    } else {
      console.log('[produce] --force-upload specified; skipping QA gate.');
    }
    const uploadArgs = [
      'scripts/upload-pair.mjs',
      '--slug',
      opts.slug,
      '--props',
      opts.props,
      '--overview-video',
      overviewMp4,
      '--shorts-video',
      shortsMp4,
      '--privacy',
      opts.privacy,
    ];
    if (opts.title) uploadArgs.push('--title', opts.title);
    if (opts.shortsTitle) uploadArgs.push('--shorts-title', opts.shortsTitle);
    if (ovThumbJpg) uploadArgs.push('--overview-thumbnail', ovThumbJpg);
    if (shThumbJpg) uploadArgs.push('--shorts-thumbnail', shThumbJpg);
    if (opts.skipAudioReview) uploadArgs.push('--skip-audio-review');
    run('node', uploadArgs, '5/5 Upload 16:9 + 9:16 pair to YouTube');
  } else {
    console.log('\n[produce] Render & QA sheets complete (pass --upload to upload private pair).');
  }
  console.log(
    `[produce] ALL_DONE slug=${opts.slug} outDir=${opts.outDir} qaDir=${qaDir} uploaded=${opts.upload}`,
  );
}

try {
  main();
} catch (err) {
  console.error(`[produce ERROR] ${err.message}`);
  process.exit(1);
}
