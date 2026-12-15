#!/usr/bin/env node
/**
 * One-shot YouTube pair uploader & playlist sync runner for tool-survey-video.
 *
 * Collapses thumbnail JPEG compression (< 2 MB), 16:9 overview upload,
 * 9:16 Shorts upload, and post-publish playlist sync into a single command
 * so manual tool approvals are minimized.
 *
 * Usage:
 *   # 1) Upload both 16:9 overview & 9:16 Shorts as private (default)
 *   node scripts/upload-pair.mjs \
 *     --slug wslc-compose-go \
 *     --props ../props-wslc-compose-go.json \
 *     --out-dir ../../output \
 *     --title "Docker Desktop不要！compose.yamlがそのまま動く｜wslc-compose-go解説" \
 *     --shorts-title "Docker不要でcompose.yamlが動く！｜wslc-compose-go #Shorts"
 *
 *   # 2) Post-publish playlist sync for both videos in one command
 *   node scripts/upload-pair.mjs \
 *     --sync-playlists \
 *     --overview-id X4a0T3JpnAA \
 *     --shorts-id G-V3nNZgJq4
 */

import {spawn, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const UPLOAD_SCRIPT = path.join(__dirname, 'upload-youtube.mjs');
const MAX_THUMB_BYTES = 1950 * 1024; // Safety margin below YouTube's 2 MB cap

function parseArgs(argv) {
  const args = {
    slug: '',
    props: '',
    outDir: '',
    overviewVideo: '',
    shortsVideo: '',
    chapters: '',
    overviewThumbnail: '',
    shortsThumbnail: '',
    title: '',
    shortsTitle: '',
    privacy: 'private',
    channelId: '',
    overviewOnly: false,
    shortsOnly: false,
    noThumbnail: false,
    skipAudioReview: false,
    dryRun: false,
    syncPlaylists: false,
    overviewId: '',
    shortsId: '',
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) {
        throw new Error(`Missing value for ${a}`);
      }
      return argv[++i];
    };
    switch (a) {
      case '--slug':
        args.slug = next();
        break;
      case '--props':
        args.props = next();
        break;
      case '--out-dir':
        args.outDir = next();
        break;
      case '--overview-video':
        args.overviewVideo = next();
        break;
      case '--shorts-video':
        args.shortsVideo = next();
        break;
      case '--chapters':
        args.chapters = next();
        break;
      case '--overview-thumbnail':
        args.overviewThumbnail = next();
        break;
      case '--shorts-thumbnail':
        args.shortsThumbnail = next();
        break;
      case '--title':
        args.title = next();
        break;
      case '--shorts-title':
        args.shortsTitle = next();
        break;
      case '--privacy':
        args.privacy = next();
        break;
      case '--channel-id':
        args.channelId = next();
        break;
      case '--overview-only':
        args.overviewOnly = true;
        break;
      case '--shorts-only':
        args.shortsOnly = true;
        break;
      case '--no-thumbnail':
        args.noThumbnail = true;
        break;
      case '--skip-audio-review':
        args.skipAudioReview = true;
        break;
      case '--dry-run':
        args.dryRun = true;
        break;
      case '--sync-playlists':
        args.syncPlaylists = true;
        break;
      case '--overview-id':
        args.overviewId = next();
        break;
      case '--shorts-id':
        args.shortsId = next();
        break;
      case '--help':
      case '-h':
        args.help = true;
        break;
      default:
        throw new Error(`Unknown argument: ${a}`);
    }
  }
  return args;
}

function printUsage() {
  console.log(`Usage:
  # Upload 16:9 overview + 9:16 Shorts in one invocation
  node scripts/upload-pair.mjs \\
    --slug <slug> --props <props.json> --out-dir <dir> \\
    [--title <16:9 title>] [--shorts-title <9:16 title>] \\
    [--overview-video <mp4>] [--shorts-video <mp4>] \\
    [--overview-thumbnail <img.jpg|png>] [--shorts-thumbnail <img.jpg|png>] \\
    [--chapters <file.chapters.txt>] [--privacy private|unlisted|public] \\
    [--overview-only | --shorts-only] [--no-thumbnail] \\
    [--skip-audio-review] [--channel-id <id>] [--dry-run]

  # Sync both published videos to their official playlists in one invocation
  node scripts/upload-pair.mjs \\
    --sync-playlists [--overview-id <videoId>] [--shorts-id <videoId>] [--channel-id <id>]`);
}

function firstExisting(candidates) {
  for (const p of candidates) {
    if (p && fs.existsSync(p)) {
      return p;
    }
  }
  return '';
}

function ensureYoutubeJpeg(srcPath, {targetWidth, targetHeight, dryRun}) {
  if (!srcPath || !fs.existsSync(srcPath)) {
    return srcPath;
  }
  const ext = path.extname(srcPath).toLowerCase();
  const stat = fs.statSync(srcPath);
  const isJpeg = ext === '.jpg' || ext === '.jpeg';

  // Probe dimensions when a target size is requested (e.g. 1920x1080 for 16:9)
  let needsResize = false;
  if (targetWidth && targetHeight) {
    const probe = spawnSync(
      'ffprobe',
      [
        '-v',
        'error',
        '-select_streams',
        'v:0',
        '-show_entries',
        'stream=width,height',
        '-of',
        'csv=p=0:s=x',
        srcPath,
      ],
      {encoding: 'utf8'},
    );
    const dims = (probe.stdout || '').trim();
    if (dims && dims !== `${targetWidth}x${targetHeight}`) {
      needsResize = true;
    }
  }

  if (isJpeg && stat.size <= MAX_THUMB_BYTES && !needsResize) {
    return srcPath;
  }

  const base = srcPath.replace(/\.[^.]+$/, '');
  const outPath = isJpeg ? `${base}_yt.jpg` : `${base}.jpg`;
  if (dryRun) {
    console.log(
      `[upload-pair] (dry-run) Would optimize thumbnail ${path.basename(srcPath)} -> ${path.basename(outPath)}`,
    );
    return srcPath;
  }

  const scaleFilter =
    targetWidth && targetHeight
      ? `scale=${targetWidth}:${targetHeight}:force_original_aspect_ratio=increase,crop=${targetWidth}:${targetHeight}`
      : null;

  for (const q of ['2', '4', '6', '8']) {
    const ffArgs = ['-y', '-v', 'error', '-i', srcPath];
    if (scaleFilter) {
      ffArgs.push('-vf', scaleFilter);
    }
    ffArgs.push('-q:v', q, outPath);
    const res = spawnSync('ffmpeg', ffArgs, {encoding: 'utf8'});
    if (res.status !== 0) {
      throw new Error(
        `ffmpeg thumbnail conversion failed for ${srcPath}: ${res.stderr || res.stdout}`,
      );
    }
    const outStat = fs.statSync(outPath);
    if (outStat.size <= MAX_THUMB_BYTES) {
      const kb = (outStat.size / 1024).toFixed(1);
      console.log(
        `[upload-pair] Optimized thumbnail: ${path.basename(srcPath)} -> ${path.basename(outPath)} (${kb} KB, q=${q})`,
      );
      return outPath;
    }
  }

  throw new Error(`Could not compress thumbnail below 2 MB: ${srcPath}`);
}

function runUploadScript(cliArgs) {
  return new Promise((resolve, reject) => {
    const proc = spawn(process.execPath, [UPLOAD_SCRIPT, ...cliArgs], {
      cwd: ROOT,
      stdio: ['inherit', 'pipe', 'pipe'],
    });
    let combined = '';
    proc.stdout.on('data', (chunk) => {
      const text = chunk.toString();
      combined += text;
      process.stdout.write(text);
    });
    proc.stderr.on('data', (chunk) => {
      const text = chunk.toString();
      combined += text;
      process.stderr.write(text);
    });
    proc.on('error', reject);
    proc.on('close', (code) => {
      resolve({code: code ?? 1, output: combined});
    });
  });
}

function extractResultMeta(output) {
  const videoId = output.match(/Video ID:\s+(\S+)/)?.[1] || '';
  const watchUrl = output.match(/Watch URL:\s+(\S+)/)?.[1] || '';
  const studioUrl = output.match(/Studio URL:\s+(\S+)/)?.[1] || '';
  return {videoId, watchUrl, studioUrl};
}

async function runSyncPlaylists(args) {
  if (!args.overviewId && !args.shortsId) {
    throw new Error('--sync-playlists requires at least one of --overview-id or --shorts-id.');
  }
  const tasks = [];
  if (args.overviewId) {
    const cli = ['--add-to-playlist', args.overviewId];
    if (args.channelId) cli.push('--channel-id', args.channelId);
    tasks.push({label: '16:9 Overview', cli});
  }
  if (args.shortsId) {
    const cli = ['--add-to-playlist', args.shortsId, '--shorts'];
    if (args.channelId) cli.push('--channel-id', args.channelId);
    tasks.push({label: '9:16 Shorts', cli});
  }

  console.log(`[upload-pair] Syncing ${tasks.length} video(s) to official playlists...`);
  for (const task of tasks) {
    console.log(`\n--- Playlist sync: ${task.label} ---`);
    const {code} = await runUploadScript(task.cli);
    if (code !== 0) {
      throw new Error(`Playlist sync failed for ${task.label} (exit ${code}).`);
    }
  }
  console.log('\n[upload-pair] Playlist sync complete!');
}

async function runPairUpload(args) {
  if (args.overviewOnly && args.shortsOnly) {
    throw new Error('Cannot specify both --overview-only and --shorts-only.');
  }
  const outDir = args.outDir ? path.resolve(args.outDir) : '';
  const propsPath = args.props ? path.resolve(args.props) : '';

  if (propsPath && !fs.existsSync(propsPath)) {
    throw new Error(`Props file not found: ${propsPath}`);
  }

  const jobs = [];

  if (!args.shortsOnly) {
    const video = args.overviewVideo
      ? path.resolve(args.overviewVideo)
      : outDir && args.slug
        ? path.join(outDir, `${args.slug}.mp4`)
        : '';
    if (!video || !fs.existsSync(video)) {
      throw new Error(`16:9 overview video not found: ${video || '(unset)'}`);
    }
    const chapters = args.chapters
      ? path.resolve(args.chapters)
      : firstExisting([outDir && args.slug ? path.join(outDir, `${args.slug}.chapters.txt`) : '']);
    const rawThumb = args.noThumbnail
      ? ''
      : args.overviewThumbnail
        ? path.resolve(args.overviewThumbnail)
        : firstExisting(
            outDir && args.slug
              ? [
                  path.join(outDir, `${args.slug}_thumbnail.jpg`),
                  path.join(outDir, `${args.slug}_thumbnail.jpeg`),
                  path.join(outDir, `${args.slug}_thumbnail.png`),
                ]
              : [],
          );
    jobs.push({
      kind: '16:9 Overview',
      isShorts: false,
      video,
      chapters,
      rawThumb,
      title: args.title,
      targetWidth: 1920,
      targetHeight: 1080,
    });
  }

  if (!args.overviewOnly) {
    const video = args.shortsVideo
      ? path.resolve(args.shortsVideo)
      : outDir && args.slug
        ? path.join(outDir, `${args.slug}_shorts.mp4`)
        : '';
    if (!video || !fs.existsSync(video)) {
      throw new Error(`9:16 Shorts video not found: ${video || '(unset)'}`);
    }
    const rawThumb = args.noThumbnail
      ? ''
      : args.shortsThumbnail
        ? path.resolve(args.shortsThumbnail)
        : firstExisting(
            outDir && args.slug
              ? [
                  path.join(outDir, `${args.slug}_shorts_thumbnail.jpg`),
                  path.join(outDir, `${args.slug}_shorts_thumbnail.jpeg`),
                  path.join(outDir, `${args.slug}_shorts_thumbnail.png`),
                ]
              : [],
          );
    jobs.push({
      kind: '9:16 Shorts',
      isShorts: true,
      video,
      chapters: '',
      rawThumb,
      title: args.shortsTitle,
      targetWidth: 0,
      targetHeight: 0,
    });
  }

  // Pre-flight thumbnail optimization before starting any upload
  for (const job of jobs) {
    if (job.rawThumb) {
      job.thumbnail = ensureYoutubeJpeg(job.rawThumb, {
        targetWidth: job.targetWidth,
        targetHeight: job.targetHeight,
        dryRun: args.dryRun,
      });
    } else {
      job.thumbnail = '';
    }
  }

  const results = [];
  for (let i = 0; i < jobs.length; i++) {
    const job = jobs[i];
    console.log(
      `\n[upload-pair ${i + 1}/${jobs.length}] Uploading ${job.kind}: ${path.basename(job.video)}`,
    );
    const cli = ['--video', job.video, '--privacy', args.privacy];
    if (propsPath) cli.push('--props', propsPath);
    if (job.chapters) cli.push('--chapters', job.chapters);
    if (args.noThumbnail) {
      cli.push('--no-thumbnail');
    } else if (job.thumbnail) {
      cli.push('--thumbnail', job.thumbnail);
    }
    if (job.title) cli.push('--title', job.title);
    if (job.isShorts) cli.push('--shorts');
    if (args.skipAudioReview) cli.push('--skip-audio-review');
    if (args.channelId) cli.push('--channel-id', args.channelId);
    if (args.dryRun) cli.push('--dry-run');

    const {code, output} = await runUploadScript(cli);
    if (code !== 0) {
      throw new Error(`Upload failed for ${job.kind} (exit ${code}).`);
    }
    results.push({kind: job.kind, ...extractResultMeta(output)});
  }

  console.log('\n=== Upload Pair Summary ===');
  for (const r of results) {
    if (args.dryRun) {
      console.log(`  - ${r.kind}: dry-run OK`);
    } else {
      console.log(`  - ${r.kind}: ${r.videoId} | Watch: ${r.watchUrl} | Studio: ${r.studioUrl}`);
    }
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printUsage();
    return;
  }
  if (args.syncPlaylists) {
    await runSyncPlaylists(args);
    return;
  }
  await runPairUpload(args);
}

main().catch((err) => {
  console.error(`\n[upload-pair ERROR] ${err.message}`);
  process.exit(1);
});
