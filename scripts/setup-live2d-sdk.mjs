#!/usr/bin/env node
/**
 * Stage local Live2D Cubism SDK for Web runtime + character .moc3 models
 * into public/live2d/ (gitignored) for Remotion WebGL rendering.
 *
 * Usage:
 *   node scripts/setup-live2d-sdk.mjs \
 *     --sdk-dir /home/spark/.image-to-live2d/web/CubismSdkForWeb-5-r.5 \
 *     --shiraishi /path/to/Shiraishi_v4-model.zip \
 *     --takahashi /path/to/Takahashi-model.zip \
 *     --meguru /path/to/Meguru-model.zip \
 *     --trebo /path/to/Trebo-model.zip
 *
 * Models are tracked in the repository (public/live2d/models/); the ZIP
 * flags are only needed to replace a model. The generated manifest maps
 * lead/junior (Shiraishi/Takahashi, used by Live2DAvatar) plus
 * meguru/trebo (trending-daily characters) to their .model3.json paths.
 */

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');
const LIVE2D_DIR = path.join(REPO_ROOT, 'public', 'live2d');
const SDK_OUT = path.join(LIVE2D_DIR, 'sdk');
const MODELS_OUT = path.join(LIVE2D_DIR, 'models');

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const val = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : 'true';
      args[key] = val;
      if (val !== 'true') i += 1;
    }
  }
  return args;
}

function findModel3Json(dir) {
  const entries = fs.readdirSync(dir, {withFileTypes: true});
  for (const entry of entries) {
    if (entry.isFile() && entry.name.endsWith('.model3.json')) {
      return entry.name;
    }
  }
  return null;
}

function stageModel(name, zipPath) {
  if (!zipPath) return null;
  if (!fs.existsSync(zipPath)) {
    throw new Error(`Model zip not found for ${name}: ${zipPath}`);
  }
  const dest = path.join(MODELS_OUT, name);
  fs.rmSync(dest, {recursive: true, force: true});
  fs.mkdirSync(dest, {recursive: true});
  execFileSync('unzip', ['-qo', '-DD', zipPath, '-d', dest], {stdio: 'inherit'});
  // Normalize permissions & mtime to now (ZIP entries from Cubism/Python often carry 1980 epoch)
  const now = new Date();
  const touchRecursive = (dir) => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        fs.chmodSync(full, 0o755);
        touchRecursive(full);
      } else {
        fs.chmodSync(full, 0o644);
        fs.utimesSync(full, now, now);
      }
    }
  };
  touchRecursive(dest);
  const model3 = findModel3Json(dest);
  if (!model3) {
    throw new Error(`No .model3.json found inside ${zipPath}`);
  }
  return `live2d/models/${name}/${model3}`;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const sdkDir =
    args['sdk-dir'] ||
    process.env.LIVE2D_WEB_SDK_DIR ||
    '/home/spark/.image-to-live2d/web/CubismSdkForWeb-5-r.5';

  const coreSrc = path.join(sdkDir, 'Core', 'live2dcubismcore.min.js');
  const fwSrc = path.join(sdkDir, 'framework.js');

  if (!fs.existsSync(coreSrc)) {
    throw new Error(`Cubism Core not found: ${coreSrc}`);
  }
  if (!fs.existsSync(fwSrc)) {
    throw new Error(`Cubism Web Framework bundle not found: ${fwSrc}`);
  }

  fs.mkdirSync(SDK_OUT, {recursive: true});
  fs.copyFileSync(coreSrc, path.join(SDK_OUT, 'live2dcubismcore.min.js'));
  fs.copyFileSync(fwSrc, path.join(SDK_OUT, 'framework.js'));

  const models = {};
  const shiraishiPath = stageModel('shiraishi', args.shiraishi);
  if (shiraishiPath) models.lead = shiraishiPath;

  const takahashiPath = stageModel('takahashi', args.takahashi);
  if (takahashiPath) models.junior = takahashiPath;

  const meguruPath = stageModel('meguru', args.meguru);
  if (meguruPath) models.meguru = meguruPath;

  const treboPath = stageModel('trebo', args.trebo);
  if (treboPath) models.trebo = treboPath;

  // Auto-discover repository-tracked models when ZIP flags are omitted
  const discoverModel = (name) => {
    const dir = path.join(MODELS_OUT, name);
    if (!fs.existsSync(dir)) return null;
    const model3 = findModel3Json(dir);
    return model3 ? `live2d/models/${name}/${model3}` : null;
  };
  if (!models.lead) {
    const existing = discoverModel('shiraishi');
    if (existing) models.lead = existing;
  }
  if (!models.junior) {
    const existing = discoverModel('takahashi');
    if (existing) models.junior = existing;
  }
  if (!models.meguru) {
    const existing = discoverModel('meguru');
    if (existing) models.meguru = existing;
  }
  if (!models.trebo) {
    const existing = discoverModel('trebo');
    if (existing) models.trebo = existing;
  }

  // Keep any previously staged models if only one was passed
  const manifestPath = path.join(LIVE2D_DIR, 'manifest.json');
  if (fs.existsSync(manifestPath)) {
    try {
      const prev = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      if (!models.lead && prev.models?.lead) models.lead = prev.models.lead;
      if (!models.junior && prev.models?.junior) models.junior = prev.models.junior;
      if (!models.meguru && prev.models?.meguru) models.meguru = prev.models.meguru;
      if (!models.trebo && prev.models?.trebo) models.trebo = prev.models.trebo;
    } catch {
      // Ignore malformed previous manifest
    }
  }

  const manifest = {
    sdkReady: true,
    core: 'live2d/sdk/live2dcubismcore.min.js',
    framework: 'live2d/sdk/framework.js',
    models,
  };
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

  // Motion generation / atlas polish below only target shiraishi/takahashi
  // (hardcoded in those scripts); replacing meguru/trebo must not rewrite them.
  const shouldReprocess = Boolean(args.shiraishi || args.takahashi || args['reprocess-models']);
  if (shouldReprocess) {
    const motionGenScript = path.join(SCRIPT_DIR, 'generate-live2d-motions.py');
    if (fs.existsSync(motionGenScript) && fs.existsSync(MODELS_OUT)) {
      execFileSync('python3', [motionGenScript], {stdio: 'inherit'});
    }

    const atlasPolishScript = path.join(SCRIPT_DIR, 'polish-live2d-atlas.py');
    if (fs.existsSync(atlasPolishScript) && fs.existsSync(MODELS_OUT)) {
      execFileSync('python3', [atlasPolishScript], {stdio: 'inherit'});
    }
  }

  console.log('Staged Live2D runtime & models:', manifest);
}

main();
