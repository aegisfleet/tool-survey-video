#!/usr/bin/env node
/**
 * Generate bespoke sound effects (SE) on CPU via earshot (MIT, no GPU/model required).
 *
 * Usage:
 *   # Regenerate the 7 standard procedural-replacement SEs in public/media/se/
 *   npm run se:generate -- --preset default
 *
 *   # Generate a single custom SE from an English prompt or earshot sound ID
 *   npm run se:generate -- --prompt "a crisp camera shutter" --out public/media/se/shutter.mp3
 *   npm run se:generate -- --sound tick/key --out public/media/se/tick.mp3 --seed 0
 */

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_PRESET = [
  {file: 'tick.mp3', sound: 'tick/key', seed: 0, extra: []},
  {file: 'type.mp3', sound: 'keyboard/mechanical', seed: 0, extra: []},
  {file: 'swoosh.mp3', sound: 'whoosh/sweep', seed: 0, extra: []},
  {file: 'riser.mp3', sound: 'rise/breath', seed: 0, extra: ['--dur', '0.4']},
  {file: 'shimmer.mp3', sound: 'shine/blade', seed: 0, extra: []},
  {file: 'pageFlip.mp3', sound: 'next/page', seed: 0, extra: []},
  {file: 'resolve.mp3', sound: 'success/shutter', seed: 0, extra: []},
];

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--preset') args.preset = argv[++i];
    else if (token === '--prompt') args.prompt = argv[++i];
    else if (token === '--sound') args.sound = argv[++i];
    else if (token === '--out') args.out = argv[++i];
    else if (token === '--out-dir') args.outDir = argv[++i];
    else if (token === '--seed') args.seed = argv[++i];
    else if (token === '--dur') args.dur = argv[++i];
    else if (token === '--lufs') args.lufs = argv[++i];
    else if (token === '--python') args.python = argv[++i];
  }
  return args;
}

function ensureEarshot(pythonBin) {
  const probe = spawnSync(pythonBin, ['-m', 'earshot', '--help'], {encoding: 'utf8'});
  if (probe.status !== 0) {
    console.error(
      `[se:generate] earshot is not installed for ${pythonBin}.\n` +
        'Install (CPU-only, no model): pip install "earshot @ git+https://github.com/Leonxlnx/earshot"',
    );
    process.exit(1);
  }
}

function runMake(pythonBin, {prompt, sound, out, seed, dur, lufs, extra = []}) {
  fs.mkdirSync(path.dirname(path.resolve(out)), {recursive: true});
  const cmd = ['-m', 'earshot', 'make'];
  if (prompt) cmd.push(prompt);
  if (sound) cmd.push('--sound', sound);
  cmd.push('-o', out);
  if (seed !== undefined) cmd.push('--seed', String(seed));
  if (dur !== undefined) cmd.push('--dur', String(dur));
  if (lufs !== undefined) cmd.push('--lufs', String(lufs));
  cmd.push(...extra);

  const res = spawnSync(pythonBin, cmd, {encoding: 'utf8'});
  if (res.status !== 0) {
    console.error(`[se:generate] Failed for ${out}:\n${res.stderr || res.stdout}`);
    process.exit(res.status ?? 1);
  }
  console.log(`[se:generate] ${res.stdout.trim().split('\n')[0]}`);
}

const args = parseArgs(process.argv.slice(2));
const pythonBin = args.python ?? 'python3';
ensureEarshot(pythonBin);

if (args.preset === 'default') {
  const outDir = args.outDir ?? 'public/media/se';
  for (const item of DEFAULT_PRESET) {
    runMake(pythonBin, {
      sound: item.sound,
      out: path.join(outDir, item.file),
      seed: item.seed,
      extra: item.extra,
    });
  }
} else if ((args.prompt || args.sound) && args.out) {
  runMake(pythonBin, {
    prompt: args.prompt,
    sound: args.sound,
    out: args.out,
    seed: args.seed,
    dur: args.dur,
    lufs: args.lufs,
  });
} else {
  console.error(
    'Usage:\n' +
      '  node scripts/generate-se-earshot.mjs --preset default [--out-dir public/media/se]\n' +
      '  node scripts/generate-se-earshot.mjs --prompt "a soft click" --out public/media/se/custom.mp3 [--seed 0] [--dur 0.4] [--lufs -16]\n' +
      '  node scripts/generate-se-earshot.mjs --sound tick/key --out public/media/se/tick.mp3',
  );
  process.exit(1);
}
