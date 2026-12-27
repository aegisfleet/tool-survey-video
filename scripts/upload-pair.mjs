#!/usr/bin/env node
/**
 * One-shot YouTube pair uploader, playlist sync, and post-publish report PR runner
 * for tool-survey-video.
 *
 * Collapses thumbnail JPEG compression (< 2 MB), 16:9 overview upload,
 * 9:16 Shorts upload, post-publish playlist sync, and tool-survey-report PR
 * creation + CI-gated auto-merge into single commands to minimize approvals.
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
 *   # 2) Post-publish playlist sync only
 *   node scripts/upload-pair.mjs \
 *     --sync-playlists \
 *     --overview-id X4a0T3JpnAA \
 *     --shorts-id G-V3nNZgJq4
 *
 *   # 3) Full post-publish: playlist sync + tool-survey-report PR + CI-gated auto-merge
 *   node scripts/upload-pair.mjs \
 *     --post-publish \
 *     --slug wslc-compose-go \
 *     --overview-id X4a0T3JpnAA \
 *     --shorts-id G-V3nNZgJq4
 */

import {spawn, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const UPLOAD_SCRIPT = path.join(__dirname, 'upload-youtube.mjs');
const PR_AUTO_MERGE_SCRIPT = path.join(__dirname, 'pr-auto-merge.mjs');
const MAX_THUMB_BYTES = 1950 * 1024; // Safety margin below YouTube's 2 MB cap
const DEFAULT_REPORT_REPO = 'aegisfleet/tool-survey-report';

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
    extra: false,
    postPublish: false,
    reportRepo: DEFAULT_REPORT_REPO,
    reportRepoDir: '',
    noMerge: false,
    overviewId: '',
    shortsId: '',
    manifest: '',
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
      case '--overview-thumb':
        args.overviewThumbnail = next();
        break;
      case '--shorts-thumbnail':
      case '--shorts-thumb':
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
      case '--extra':
        args.extra = true;
        break;
      case '--post-publish':
        args.postPublish = true;
        break;
      case '--report-repo':
        args.reportRepo = next();
        break;
      case '--report-repo-dir':
        args.reportRepoDir = next();
        break;
      case '--no-merge':
        args.noMerge = true;
        break;
      case '--overview-id':
        args.overviewId = next();
        break;
      case '--shorts-id':
        args.shortsId = next();
        break;
      case '--manifest':
        args.manifest = next();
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
    --sync-playlists [--extra] [--manifest <upload-result.json>] [--overview-id <videoId>] [--shorts-id <videoId>] [--channel-id <id>]

  # Full post-publish: playlist sync + tool-survey-report PR + CI-gated auto-merge
  node scripts/upload-pair.mjs \\
    --post-publish [--manifest <upload-result.json>] [--slug <slug>] [--overview-id <videoId>] [--shorts-id <videoId>] \\
    [--report-repo aegisfleet/tool-survey-report] [--report-repo-dir <dir>] [--no-merge] [--channel-id <id>] [--dry-run]`);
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

function runNodeScript(scriptPath, cliArgs, cwd = ROOT) {
  return new Promise((resolve, reject) => {
    const proc = spawn(process.execPath, [scriptPath, ...cliArgs], {
      cwd,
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

function runCmd(cmd, cliArgs, cwd) {
  const res = spawnSync(cmd, cliArgs, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (res.status !== 0) {
    throw new Error(
      `${cmd} ${cliArgs.join(' ')} failed (exit ${res.status}): ${(res.stderr || res.stdout || '').trim()}`,
    );
  }
  return (res.stdout || '').trim();
}

function extractResultMeta(output) {
  const videoId = output.match(/Video ID:\s+(\S+)/)?.[1] || '';
  const watchUrl = output.match(/Watch URL:\s+(\S+)/)?.[1] || '';
  const studioUrl = output.match(/Studio URL:\s+(\S+)/)?.[1] || '';
  return {videoId, watchUrl, studioUrl};
}

async function runSyncPlaylists(args) {
  if (!args.overviewId && !args.shortsId) {
    throw new Error('Playlist sync requires at least one of --overview-id or --shorts-id.');
  }
  const tasks = [];
  if (args.overviewId) {
    const cli = ['--add-to-playlist', args.overviewId];
    if (args.extra) cli.push('--extra');
    if (args.channelId) cli.push('--channel-id', args.channelId);
    tasks.push({label: args.extra ? '16:9 Overview (番外編)' : '16:9 Overview', cli});
  }
  if (args.shortsId) {
    const cli = ['--add-to-playlist', args.shortsId, '--shorts'];
    if (args.extra) cli.push('--extra');
    if (args.channelId) cli.push('--channel-id', args.channelId);
    tasks.push({label: args.extra ? '9:16 Shorts (番外編)' : '9:16 Shorts', cli});
  }
  // Always enforce newest-first publish order by default after syncing
  const sortCli = ['--sort-playlists'];
  if (args.channelId) sortCli.push('--channel-id', args.channelId);
  tasks.push({label: 'Sort playlists (newest first)', cli: sortCli});

  console.log(`[upload-pair] Syncing ${tasks.length} video(s) to official playlists...`);
  if (args.dryRun) {
    for (const task of tasks) {
      console.log(`[upload-pair] (dry-run) Would run upload-youtube.mjs ${task.cli.join(' ')}`);
    }
    return;
  }
  for (const task of tasks) {
    console.log(`\n--- Playlist sync: ${task.label} ---`);
    const {code} = await runNodeScript(UPLOAD_SCRIPT, task.cli);
    if (code !== 0) {
      throw new Error(`Playlist sync failed for ${task.label} (exit ${code}).`);
    }
  }
  console.log('\n[upload-pair] Playlist sync complete!');
}

function injectVideosFrontmatter(markdown, {overviewId, shortsId}) {
  const match = markdown.match(/^---\n([\s\S]*?)\n---\n/);
  if (!match) {
    throw new Error('Report file is missing YAML frontmatter.');
  }
  let fm = match[1];
  const rest = markdown.slice(match[0].length);

  const lines = [];
  lines.push('videos:');
  if (overviewId) {
    lines.push(`  youtube: https://youtu.be/${overviewId}`);
  }
  if (shortsId) {
    lines.push(`  youtube_shorts: https://youtu.be/${shortsId}`);
  }
  const videosBlock = `${lines.join('\n')}\n`;

  if (/^videos:\n(?:[ \t]+.*\n)*/m.test(fm)) {
    fm = fm.replace(/^videos:\n(?:[ \t]+.*\n)*/m, videosBlock);
  } else if (/^relationships:/m.test(fm)) {
    fm = fm.replace(/^relationships:/m, `${videosBlock}relationships:`);
  } else {
    fm = `${fm.trimEnd()}\n${videosBlock.trimEnd()}`;
  }

  return `---\n${fm.trimEnd()}\n---\n${rest}`;
}

async function runPostPublish(args) {
  if (!args.slug) {
    throw new Error('--post-publish requires --slug <tool-slug>.');
  }
  if (!args.overviewId && !args.shortsId) {
    throw new Error('--post-publish requires at least one of --overview-id or --shorts-id.');
  }

  // 1. Official playlist sync
  await runSyncPlaylists(args);

  // 2. Update tool-survey-report _reports/<slug>.md and open PR
  console.log(`\n[upload-pair] Updating ${args.reportRepo} (_reports/${args.slug}.md)...`);
  let tempDir = '';
  const repoDir = args.reportRepoDir
    ? path.resolve(args.reportRepoDir)
    : (() => {
        tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tool-survey-report-'));
        return path.join(tempDir, 'repo');
      })();

  try {
    if (!fs.existsSync(repoDir)) {
      runCmd('gh', ['repo', 'clone', args.reportRepo, repoDir, '--', '--depth=1'], ROOT);
    } else {
      runCmd('git', ['checkout', 'main'], repoDir);
      runCmd('git', ['pull', '--ff-only'], repoDir);
    }

    const reportPath = path.join(repoDir, '_reports', `${args.slug}.md`);
    if (!fs.existsSync(reportPath)) {
      throw new Error(`Report not found: ${reportPath}`);
    }

    const original = fs.readFileSync(reportPath, 'utf8');
    const updated = injectVideosFrontmatter(original, {
      overviewId: args.overviewId,
      shortsId: args.shortsId,
    });

    if (original === updated) {
      console.log(
        `[upload-pair] _reports/${args.slug}.md already contains these video URLs; skipping PR.`,
      );
      return;
    }

    if (args.dryRun) {
      console.log(
        `[upload-pair] (dry-run) Would update _reports/${args.slug}.md and open PR on ${args.reportRepo}.`,
      );
      return;
    }

    const branch = `docs/${args.slug}-youtube-videos`;
    runCmd('git', ['checkout', '-B', branch], repoDir);
    fs.writeFileSync(reportPath, updated, 'utf8');
    // Only stage _reports/<slug>.md so tool-survey-report's report-only auto-merge
    // triggers cleanly; _data/youtube_videos.json is refreshed server-side in jekyll.yml.
    runCmd('git', ['add', `_reports/${args.slug}.md`], repoDir);

    const prTitle = `docs(${args.slug}): add YouTube explainer and Shorts video links`;
    const bodyLines = [
      '## Summary',
      `- \`_reports/${args.slug}.md\` のフロントマターに公開済みの YouTube 動画リンクを追加しました。`,
    ];
    if (args.overviewId) {
      bodyLines.push(`  - 解説動画 (16:9): https://youtu.be/${args.overviewId}`);
    }
    if (args.shortsId) {
      bodyLines.push(`  - Shorts (9:16): https://youtu.be/${args.shortsId}`);
    }
    const prBody = bodyLines.join('\n');

    runCmd('git', ['commit', '-m', prTitle], repoDir);
    runCmd('git', ['push', '-u', 'origin', branch, '--force-with-lease'], repoDir);

    if (args.noMerge) {
      const prUrl = runCmd(
        'gh',
        [
          'pr',
          'create',
          '--repo',
          args.reportRepo,
          '--base',
          'main',
          '--head',
          branch,
          '--title',
          prTitle,
          '--body',
          prBody,
        ],
        repoDir,
      );
      console.log(`[upload-pair] Created report PR (--no-merge): ${prUrl}`);
      return;
    }

    const {code} = await runNodeScript(
      PR_AUTO_MERGE_SCRIPT,
      [
        '--create',
        '--repo',
        args.reportRepo,
        '--base',
        'main',
        '--head',
        branch,
        '--title',
        prTitle,
        '--body',
        prBody,
      ],
      repoDir,
    );
    if (code !== 0) {
      throw new Error(`Report PR auto-merge failed (exit ${code}).`);
    }
  } finally {
    if (tempDir && fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, {recursive: true, force: true});
    }
  }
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
        ? firstExisting([
            path.join(outDir, `${args.slug}-overview.mp4`),
            path.join(outDir, `${args.slug}.mp4`),
          ]) || path.join(outDir, `${args.slug}-overview.mp4`)
        : '';
    if (!video || !fs.existsSync(video)) {
      throw new Error(`16:9 overview video not found: ${video || '(unset)'}`);
    }
    const chapters = args.chapters
      ? path.resolve(args.chapters)
      : firstExisting(
          outDir && args.slug
            ? [
                path.join(outDir, `${args.slug}-overview.chapters.txt`),
                path.join(outDir, `${args.slug}.chapters.txt`),
              ]
            : [],
        );
    const rawThumb = args.noThumbnail
      ? ''
      : args.overviewThumbnail
        ? path.resolve(args.overviewThumbnail)
        : firstExisting(
            outDir && args.slug
              ? [
                  path.join(outDir, `${args.slug}-thumb-16x9.jpg`),
                  path.join(outDir, `${args.slug}-thumb-16x9.jpeg`),
                  path.join(outDir, `${args.slug}-thumb-16x9.png`),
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
        ? firstExisting([
            path.join(outDir, `${args.slug}-shorts.mp4`),
            path.join(outDir, `${args.slug}_shorts.mp4`),
          ]) || path.join(outDir, `${args.slug}-shorts.mp4`)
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
                  path.join(outDir, `${args.slug}-thumb-9x16.jpg`),
                  path.join(outDir, `${args.slug}-thumb-9x16.jpeg`),
                  path.join(outDir, `${args.slug}-thumb-9x16.png`),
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

  // Shift-left preflight: validate all job titles upfront before uploading video 1/2
  const titleErrors = [];
  for (const job of jobs) {
    if (!job.title) continue;
    if (job.isShorts) {
      if (job.title.length > 50) {
        titleErrors.push(
          `Shorts title is too long (${job.title.length} chars; max 50 chars): ${job.title}`,
        );
      }
      if (!/#shorts\b/i.test(job.title)) {
        titleErrors.push(`Shorts title must include #Shorts: ${job.title}`);
      }
    } else {
      if (job.title.length > 60) {
        titleErrors.push(
          `16:9 title is too long (${job.title.length} chars; max 60 chars): ${job.title}`,
        );
      }
      if (!job.title.includes('｜') && !job.title.includes('|')) {
        titleErrors.push(`16:9 title must include a separator (｜): ${job.title}`);
      }
    }
  }
  if (titleErrors.length > 0) {
    throw new Error(
      `Upload preflight failed (shift-left title check):\n  - ${titleErrors.join('\n  - ')}`,
    );
  }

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

    const {code, output} = await runNodeScript(UPLOAD_SCRIPT, cli);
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

  if (!args.dryRun && results.length > 0) {
    const manifestDir = outDir || (jobs[0]?.video ? path.dirname(jobs[0].video) : '');
    if (manifestDir) {
      const manifestName = args.slug ? `${args.slug}-upload-result.json` : 'upload-result.json';
      const manifestPath = path.join(manifestDir, manifestName);
      const overviewRes = results.find((r) => r.kind === '16:9 Overview') || null;
      const shortsRes = results.find((r) => r.kind === '9:16 Shorts') || null;
      const payload = {
        slug: args.slug || null,
        privacy: args.privacy,
        uploadedAt: new Date().toISOString(),
        overview: overviewRes,
        shorts: shortsRes,
        results,
      };
      fs.writeFileSync(manifestPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
      console.log(`[upload-pair] Saved upload manifest: ${manifestPath}`);
    }
  }
}

function hydrateFromManifest(args) {
  if (!args.manifest) {
    return;
  }
  const manifestPath = path.resolve(args.manifest);
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Upload manifest not found: ${manifestPath}`);
  }
  const data = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  if (!args.slug && data.slug) {
    args.slug = data.slug;
  }
  if (!args.overviewId && data.overview?.videoId) {
    args.overviewId = data.overview.videoId;
  }
  if (!args.shortsId && data.shorts?.videoId) {
    args.shortsId = data.shorts.videoId;
  }
  console.log(
    `[upload-pair] Loaded manifest ${path.basename(manifestPath)} (slug=${args.slug || '-'}, overviewId=${args.overviewId || '-'}, shortsId=${args.shortsId || '-'})`,
  );
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printUsage();
    return;
  }
  if (args.postPublish || args.syncPlaylists) {
    hydrateFromManifest(args);
  }
  if (args.postPublish) {
    await runPostPublish(args);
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
