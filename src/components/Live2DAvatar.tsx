import type React from 'react';
import {useEffect, useRef, useState} from 'react';
import {
  continueRender,
  delayRender,
  Img,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type {CharacterEmotion, SpeakerRole} from '../types';
import {type MangaEmoteKind, MangaEmoteOverlay} from './MangaEmoteOverlay';

const SHADER_SCHEME = 'l2v-shaders:/';

export type Live2DGesture =
  | 'auto'
  | 'none'
  | 'nod'
  | 'emphasize'
  | 'excited'
  | 'head_tilt'
  | 'shake_head'
  | 'wave'
  | 'deep_nod'
  | 'curious_lean'
  | 'look_slide'
  | 'slight_shrug'
  | 'confident_turn'
  | 'listen_react';

export type Live2DModelKey = SpeakerRole | 'meguru' | 'trebo';

type Live2DManifest = {
  sdkReady: boolean;
  core: string;
  framework: string;
  models: Partial<Record<Live2DModelKey, string>>;
};

type ExpressionParam = {
  Id: string;
  Value: number;
  Blend?: 'Add' | 'Multiply' | 'Overwrite';
};

type ExpressionData = {
  Parameters?: ExpressionParam[];
};

type MotionCurve = {
  Target: string;
  Id: string;
  Segments: number[];
};

type MotionData = {
  Meta?: {
    Duration?: number;
    Loop?: boolean;
    FadeInTime?: number;
    FadeOutTime?: number;
  };
  Curves?: MotionCurve[];
};

type Model3Json = {
  FileReferences?: {
    Moc?: string;
    Textures?: string[];
    Physics?: string;
    Pose?: string;
    Expressions?: Array<{Name: string; File: string}>;
    Motions?: Record<string, Array<{File: string}>>;
  };
};

interface CubismIdHandle {
  getString(): string;
}

interface CubismModelLike {
  loadParameters(): void;
  saveParameters(): void;
  update(): void;
  getParameterCount(): number;
  getParameterId(index: number): CubismIdHandle;
  getParameterIndex(id: CubismIdHandle): number;
  getParameterDefaultValue(index: number): number;
  getParameterMinimumValue(index: number): number;
  getParameterMaximumValue(index: number): number;
  getParameterValueById(id: CubismIdHandle): number;
  setParameterValueById(id: CubismIdHandle, value: number, weight?: number): void;
  addParameterValueById(id: CubismIdHandle, value: number, weight?: number): void;
  multiplyParameterValueById(id: CubismIdHandle, value: number, weight?: number): void;
  getDrawableCount(): number;
  getDrawableId(index: number): CubismIdHandle;
  getRenderOrders(): Int32Array;
  getModel(): {
    canvasinfo: {
      CanvasOriginX: number;
      CanvasOriginY: number;
      CanvasWidth: number;
      CanvasHeight: number;
      PixelsPerUnit: number;
    };
  };
}

interface CubismPhysicsLike {
  initialize(): void;
  evaluate(model: CubismModelLike, deltaTimeSeconds: number): void;
}

interface CubismPoseLike {
  updateParameters(model: CubismModelLike, deltaTimeSeconds: number): void;
}

interface CubismRendererLike {
  startUp(gl: WebGLRenderingContext | WebGL2RenderingContext): void;
  setIsPremultipliedAlpha(enable: boolean): void;
  setIsCulling(enable: boolean): void;
  useHighPrecisionMask(enable: boolean): void;
  bindTexture(index: number, texture: WebGLTexture | null): void;
  loadShaders(basePath: string): void;
  setMvpMatrix(matrix: unknown): void;
  setRenderState(fbo: WebGLFramebuffer | null, viewport: [number, number, number, number]): void;
  drawModel(basePath: string): void;
}

interface CubismUserModelInstance {
  loadModel(buffer: ArrayBuffer, shouldCheckMocConsistency?: boolean): void;
  getModel(): CubismModelLike | null;
  loadPhysics(buffer: ArrayBuffer, size: number): void;
  loadPose(buffer: ArrayBuffer, size: number): void;
  createRenderer(width: number, height: number): void;
  getRenderer(): CubismRendererLike | null;
  setRenderTargetSize(width: number, height: number): void;
  release?(): void;
  _physics?: CubismPhysicsLike | null;
  _pose?: CubismPoseLike | null;
}

interface CubismFrameworkGlobal {
  CubismFramework: {
    isStarted(): boolean;
    isInitialized(): boolean;
    startUp(option: {logFunction: (m: string) => void; loggingLevel: number}): void;
    initialize(memorySize?: number): void;
    getIdManager(): {getId(name: string): CubismIdHandle};
  };
  Option: new () => {logFunction: (m: string) => void; loggingLevel: number};
  LogLevel: {LogLevel_Warning: number};
  CubismUserModel: new () => CubismUserModelInstance;
  CubismMatrix44: new () => {setMatrix(values: Float32Array): void};
  shaders?: Record<string, string>;
}

declare global {
  interface Window {
    Live2DCubismCore?: unknown;
    L2VFramework?: CubismFrameworkGlobal;
  }
}

type CachedModelBundle = {
  mocBuffer: ArrayBuffer;
  physicsBuffer: ArrayBuffer | null;
  poseBuffer: ArrayBuffer | null;
  textures: HTMLImageElement[];
  expressions: Record<string, ExpressionData>;
  motions: Record<string, MotionData>;
};

let manifestPromise: Promise<Live2DManifest | null> | null = null;
let runtimePromise: Promise<CubismFrameworkGlobal | null> | null = null;
const modelBundleCache = new Map<string, Promise<CachedModelBundle | null>>();
let pendingShaderRequests: Promise<Response>[] = [];
let shaderLoadQueue: Promise<void> = Promise.resolve();

function installShaderFetchShim(shaderTable: Record<string, string>) {
  const win = window as Window & {fetch: typeof fetch & {__l2vShaderShim?: boolean}};
  if (win.fetch?.__l2vShaderShim) return;
  const originalFetch = win.fetch.bind(win);
  const shimmed = ((input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url?.startsWith(SHADER_SCHEME)) {
      const name = url.slice(SHADER_SCHEME.length);
      const response =
        name in shaderTable ? new Response(shaderTable[name]) : new Response('', {status: 404});
      const promise = Promise.resolve(response);
      pendingShaderRequests.push(promise);
      return promise;
    }
    return originalFetch(input, init);
  }) as typeof fetch & {__l2vShaderShim?: boolean};
  shimmed.__l2vShaderShim = true;
  win.fetch = shimmed;
}

function loadScriptOnce(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[data-l2d-src="${src}"]`);
    if (existing) {
      if (existing.dataset.l2dLoaded === '1') {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), {once: true});
      existing.addEventListener('error', () => reject(new Error(`Failed to load ${src}`)), {
        once: true,
      });
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = false;
    script.dataset.l2dSrc = src;
    script.onload = () => {
      script.dataset.l2dLoaded = '1';
      resolve();
    };
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(script);
  });
}

function loadManifest(): Promise<Live2DManifest | null> {
  if (!manifestPromise) {
    manifestPromise = fetch(staticFile('live2d/manifest.json'))
      .then((res) => (res.ok ? (res.json() as Promise<Live2DManifest>) : null))
      .catch(() => null);
  }
  return manifestPromise;
}

function loadCubismRuntime(): Promise<CubismFrameworkGlobal | null> {
  if (!runtimePromise) {
    runtimePromise = (async () => {
      const manifest = await loadManifest();
      if (!manifest?.sdkReady) return null;
      await loadScriptOnce(staticFile(manifest.core));
      await loadScriptOnce(staticFile(manifest.framework));
      const F = window.L2VFramework;
      if (!F || !window.Live2DCubismCore) return null;

      if (!F.CubismFramework.isStarted()) {
        const option = new F.Option();
        option.logFunction = () => {};
        option.loggingLevel = F.LogLevel.LogLevel_Warning;
        F.CubismFramework.startUp(option);
      }
      if (!F.CubismFramework.isInitialized()) {
        // 256 MB heap so both lead + junior .moc3 models coexist safely
        F.CubismFramework.initialize(256 * 1024 * 1024);
      }
      installShaderFetchShim(F.shaders ?? {});
      return F;
    })().catch(() => null);
  }
  return runtimePromise;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load texture ${url}`));
    img.src = url;
  });
}

function motionKeyFromFile(filePath: string): string {
  const base = filePath.split('/').pop() ?? filePath;
  return base.replace(/\.motion3\.json$/i, '').toLowerCase();
}

function loadModelBundle(model3RelPath: string): Promise<CachedModelBundle | null> {
  const cached = modelBundleCache.get(model3RelPath);
  if (cached) return cached;

  const promise = (async () => {
    const baseDir = model3RelPath.includes('/') ? model3RelPath.replace(/[^/]*$/, '') : '';
    const resolveAsset = (rel: string) => staticFile(`${baseDir}${rel.replace(/^\.\//, '')}`);

    const modelRes = await fetch(staticFile(model3RelPath));
    if (!modelRes.ok) return null;
    const settings = (await modelRes.json()) as Model3Json;
    const refs = settings.FileReferences;
    if (!refs?.Moc) return null;

    const motionFiles: string[] = [];
    for (const list of Object.values(refs.Motions ?? {})) {
      for (const item of list) {
        if (item.File) motionFiles.push(item.File);
      }
    }

    const [mocBuffer, physicsBuffer, poseBuffer, textures, expEntries, motionEntries] =
      await Promise.all([
        fetch(resolveAsset(refs.Moc)).then((r) => r.arrayBuffer()),
        refs.Physics
          ? fetch(resolveAsset(refs.Physics))
              .then((r) => (r.ok ? r.arrayBuffer() : null))
              .catch(() => null)
          : Promise.resolve(null),
        refs.Pose
          ? fetch(resolveAsset(refs.Pose))
              .then((r) => (r.ok ? r.arrayBuffer() : null))
              .catch(() => null)
          : Promise.resolve(null),
        Promise.all((refs.Textures ?? []).map((t) => loadImage(resolveAsset(t)))),
        Promise.all(
          (refs.Expressions ?? []).map(async (e) => {
            const r = await fetch(resolveAsset(e.File));
            if (!r.ok) return null;
            const data = (await r.json()) as ExpressionData;
            return [e.Name.toLowerCase(), data] as const;
          }),
        ),
        Promise.all(
          motionFiles.map(async (file) => {
            const r = await fetch(resolveAsset(file));
            if (!r.ok) return null;
            const data = (await r.json()) as MotionData;
            return [motionKeyFromFile(file), data] as const;
          }),
        ),
      ]);

    const expressions: Record<string, ExpressionData> = {};
    for (const entry of expEntries) {
      if (entry) expressions[entry[0]] = entry[1];
    }
    const motions: Record<string, MotionData> = {};
    for (const entry of motionEntries) {
      if (entry) motions[entry[0]] = entry[1];
    }

    return {mocBuffer, physicsBuffer, poseBuffer, textures, expressions, motions};
  })().catch(() => null);

  modelBundleCache.set(model3RelPath, promise);
  return promise;
}

/** Deterministic Cubism 3/4/5 .motion3.json curve evaluator (supports Linear, Restricted Bezier, Stepped, InverseStepped). */
function evaluateMotionCurve(segments: number[], timeSec: number): number | null {
  if (segments.length < 2) return null;
  let t0 = segments[0];
  let v0 = segments[1];
  if (timeSec <= t0) return v0;

  let i = 2;
  while (i < segments.length) {
    const segType = segments[i];
    if (segType === 0) {
      // Linear: [0, t1, v1]
      const t1 = segments[i + 1];
      const v1 = segments[i + 2];
      if (timeSec <= t1) {
        const u = t1 > t0 ? (timeSec - t0) / (t1 - t0) : 1;
        return v0 + (v1 - v0) * u;
      }
      t0 = t1;
      v0 = v1;
      i += 3;
    } else if (segType === 1) {
      // Restricted cubic Bezier: [1, c1t, c1v, c2t, c2v, t1, v1]
      const c1v = segments[i + 2];
      const c2v = segments[i + 4];
      const t1 = segments[i + 5];
      const v1 = segments[i + 6];
      if (timeSec <= t1) {
        const u = t1 > t0 ? (timeSec - t0) / (t1 - t0) : 1;
        const inv = 1 - u;
        return (
          inv * inv * inv * v0 + 3 * inv * inv * u * c1v + 3 * inv * u * u * c2v + u * u * u * v1
        );
      }
      t0 = t1;
      v0 = v1;
      i += 7;
    } else if (segType === 2) {
      // Stepped: [2, t1, v1]
      const t1 = segments[i + 1];
      const v1 = segments[i + 2];
      if (timeSec < t1) return v0;
      t0 = t1;
      v0 = v1;
      i += 3;
    } else if (segType === 3) {
      // InverseStepped: [3, t1, v1]
      const t1 = segments[i + 1];
      const v1 = segments[i + 2];
      if (timeSec <= t1) return v1;
      t0 = t1;
      v0 = v1;
      i += 3;
    } else {
      break;
    }
  }
  return v0;
}

const MOTION_SKIP_PARAMS = new Set(['ParamMouthOpenY', 'ParamEyeLOpen', 'ParamEyeROpen']);
function isDiscreteHandSignParam(paramId: string): boolean {
  return paramId === 'ParamSignL' || paramId === 'ParamSignR';
}

function applyMotionAtTime(
  model: CubismModelLike,
  idOf: (name: string) => CubismIdHandle,
  motion: MotionData | undefined,
  timeSec: number,
  weight: number,
) {
  if (!motion?.Curves || weight <= 0.001) return;
  for (const curve of motion.Curves) {
    if (curve.Target !== 'Parameter') continue;
    if (MOTION_SKIP_PARAMS.has(curve.Id)) continue;
    let val = evaluateMotionCurve(curve.Segments, timeSec);
    if (val !== null) {
      // Remap single-finger pointing sign (4) in emphasize.motion3.json to open palm (3)
      // so the presenter gesture reads as a polite open-hand guide rather than an awkward single finger.
      const isSign = isDiscreteHandSignParam(curve.Id);
      if (isSign && Math.round(val) === 4) {
        val = 3;
      }
      // Apply only discrete integer hand-sign switches at full weight (1.0) so partial weights
      // never cross-blend a ghost hand underneath while continuous finger curls stay smooth.
      const effectiveWeight = isSign && weight >= 0.35 ? 1 : weight;
      model.setParameterValueById(idOf(curve.Id), val, effectiveWeight);
    }
  }
}

const EMOTION_TO_EXPRESSION: Record<string, string | null> = {
  normal: null,
  explain: 'gentle',
  confident: 'gentle',
  gentle: 'gentle',
  playful: 'happy',
  happy: 'happy',
  sparkle: 'happy',
  thinking: 'thinking',
  surprised: 'surprise',
  surprise: 'surprise',
  caution: 'serious',
  serious: 'serious',
  embarrassed: 'embarrassed',
  angry: 'angry',
  sad: 'sad',
};

const EMOTION_TO_GESTURE: Record<string, string | null> = {
  explain: 'emphasize',
  confident: 'confident_turn',
  sparkle: 'emphasize',
  happy: 'deep_nod',
  playful: 'wave',
  thinking: 'head_tilt',
  sad: 'slight_shrug',
  caution: 'shake_head',
  serious: 'deep_nod',
  surprised: 'curious_lean',
  normal: 'nod',
};

const EMOTION_GESTURE_POOLS: Record<string, string[]> = {
  explain: ['emphasize', 'present', 'look_slide', 'confident_turn', 'deep_nod', 'curious_lean'],
  confident: ['confident_turn', 'emphasize', 'thumbs_up', 'deep_nod', 'look_slide'],
  gentle: ['deep_nod', 'curious_lean', 'nod', 'custom_head_sway'],
  sparkle: [
    'emphasize',
    'excited_gesture',
    'custom_star_bounce',
    'curious_lean',
    'confident_turn',
    'deep_nod',
  ],
  happy: ['emphasize', 'fist_pump', 'custom_laugh_sway', 'deep_nod', 'curious_lean', 'nod'],
  playful: [
    'wave',
    'wave_gesture',
    'custom_wink',
    'custom_head_sway',
    'curious_lean',
    'confident_turn',
    'emphasize',
  ],
  thinking: ['head_tilt', 'think', 'slight_shrug', 'look_slide', 'curious_lean'],
  sad: ['slight_shrug', 'head_tilt', 'deep_nod'],
  caution: ['shake_head', 'slight_shrug', 'emphasize', 'present', 'deep_nod'],
  serious: ['deep_nod', 'emphasize', 'present', 'shake_head', 'confident_turn'],
  angry: ['shake_head', 'emphasize', 'deep_nod'],
  surprised: ['curious_lean', 'custom_double_take', 'slight_shrug', 'listen_react'],
  surprise: ['curious_lean', 'custom_double_take', 'slight_shrug', 'listen_react'],
  embarrassed: ['head_tilt', 'custom_head_sway', 'slight_shrug', 'nod'],
  normal: ['nod', 'look_slide', 'deep_nod', 'listen_react'],
};

const HOME_GAP_SEC = 0.26;
const HAND_GESTURES = new Set([
  'emphasize',
  'wave',
  'wave_gesture',
  'present',
  'thumbs_up',
  'fist_pump',
  'excited_gesture',
]);

export type HomeToHomeSample = {
  gestureName: string | null;
  sampleT: number;
  weight: number;
  atHome: boolean;
};

/**
 * Deterministic Home-to-Home motion sequencer.
 * Chains non-repeating gestures that all begin and end at the exact neutral base frame (0),
 * scaling slightly (0.82x-1.18x) so the final gesture always returns cleanly to Home before
 * the dialogue line ends — eliminating both mid-motion snaps and crossfade overlap artifacts.
 */
export function resolveHomeToHomeGestureSample(
  motions: Record<string, MotionData>,
  emotionKey: string,
  requestedGesture: Live2DGesture,
  isSpeaking: boolean,
  localT: number,
  audioSec: number,
  speakerRole: SpeakerRole,
  expressiveBoost: number,
): HomeToHomeSample {
  if (requestedGesture === 'none') {
    return {gestureName: null, sampleT: 0, weight: 0, atHome: true};
  }

  // Explicit single gesture (e.g. OpenerHookSlide / EndingOutroSlide)
  if (requestedGesture !== 'auto') {
    const resolvedName = motions[requestedGesture]
      ? requestedGesture
      : requestedGesture === 'wave' && motions.wave_gesture
        ? 'wave_gesture'
        : requestedGesture;
    const m = motions[resolvedName];
    if (!m) return {gestureName: null, sampleT: 0, weight: 0, atHome: true};
    const dur = Math.max(0.4, m.Meta?.Duration ?? 2.0);
    const cycleDur = requestedGesture === 'wave' ? dur : isSpeaking ? dur + 0.45 : dur + 0.35;
    const cycleT = localT % cycleDur;
    if (cycleT >= dur) {
      return {gestureName: null, sampleT: 0, weight: 0, atHome: true};
    }
    const w = requestedGesture === 'wave' ? 0.95 : Math.min(0.92, 0.8 * expressiveBoost);
    return {gestureName: resolvedName, sampleT: cycleT, weight: w, atHome: false};
  }

  // Listening state: gentle occasional Home-to-Home agreement nod so listener stays alive
  if (!isSpeaking) {
    const listenName = motions.listen_react ? 'listen_react' : motions.nod ? 'nod' : null;
    if (!listenName) return {gestureName: null, sampleT: 0, weight: 0, atHome: true};
    const m = motions[listenName];
    const dur = Math.max(0.5, m.Meta?.Duration ?? 1.7);
    const win = audioSec > 0 ? audioSec : 6.0;
    const startOffset = speakerRole === 'lead' ? 1.1 : 1.4;
    if (win < startOffset + dur + 0.25) {
      return {gestureName: null, sampleT: 0, weight: 0, atHome: true};
    }
    const period = dur + 2.8;
    const rel = localT - startOffset;
    if (rel < 0) return {gestureName: null, sampleT: 0, weight: 0, atHome: true};
    const idx = Math.floor(rel / period);
    const slotStart = startOffset + idx * period;
    // Never start a listening nod that would be cut off before returning to Home
    if (slotStart + dur > win - 0.15) {
      return {gestureName: null, sampleT: 0, weight: 0, atHome: true};
    }
    const tIn = rel - idx * period;
    if (tIn >= dur) return {gestureName: null, sampleT: 0, weight: 0, atHome: true};
    return {gestureName: listenName, sampleT: tIn, weight: 0.65, atHome: false};
  }

  // Speaking state: pack non-repeating Home-to-Home motions cleanly into the dialogue duration
  const rawPool = EMOTION_GESTURE_POOLS[emotionKey] ?? EMOTION_GESTURE_POOLS.explain;
  const pool = rawPool.filter((name) => Boolean(motions[name]));
  if (pool.length === 0) {
    const fallback = EMOTION_TO_GESTURE[emotionKey];
    if (fallback && motions[fallback]) pool.push(fallback);
    else return {gestureName: null, sampleT: 0, weight: 0, atHome: true};
  }

  const lineSec = audioSec > 0.4 ? audioSec : 3.2;
  const usableSec = Math.max(0.5, lineSec - 0.12);
  // Deterministic start offset so consecutive lines with the same emotion start with different gestures
  const startOffset =
    (Math.round(lineSec * 13) + (speakerRole === 'lead' ? 0 : 2) + emotionKey.length) % pool.length;

  const chosen: Array<{name: string; dur: number}> = [];
  let sumDur = 0;
  // Allow gentle time compression (down to 0.76x) so 3.5-4.5s lines pack 2 distinct motions
  // instead of idling at Home for ~1.8s, while still returning cleanly to Home before line end.
  const maxPackSec = usableSec * 1.28;
  for (let step = 0; step < pool.length; step++) {
    const name = pool[(startOffset + step) % pool.length];
    const dur = Math.max(0.5, motions[name]?.Meta?.Duration ?? 2.0);
    const gap = chosen.length > 0 ? HOME_GAP_SEC : 0;
    const nextTotal = sumDur + gap + dur;
    if (chosen.length === 0) {
      chosen.push({name, dur});
      sumDur = dur;
    } else if (nextTotal <= maxPackSec) {
      chosen.push({name, dur});
      sumDur = nextTotal;
    } else {
      break;
    }
  }

  // When a line packs 2+ motions and the emotion pool has a native depth-foreshortened hand gesture
  // (emphasize / excited / wave), ensure at least one hand gesture is included so upper-body and
  // hand choreography stay balanced instead of accidentally skipping hand motions.
  if (chosen.length >= 2 && !chosen.some((c) => HAND_GESTURES.has(c.name))) {
    const handCandidate = pool.find((name) => HAND_GESTURES.has(name));
    if (handCandidate) {
      const handDur = Math.max(0.5, motions[handCandidate]?.Meta?.Duration ?? 2.0);
      const replaceIdx = Math.min(1, chosen.length - 1);
      const replacedDur = chosen[replaceIdx].dur;
      const adjustedSum = sumDur - replacedDur + handDur;
      if (adjustedSum <= usableSec * 1.32) {
        chosen[replaceIdx] = {name: handCandidate, dur: handDur};
        sumDur = adjustedSum;
      }
    }
  }

  // Compute gentle time scale so the entire sequence finishes cleanly at Home inside usableSec
  const scale = sumDur > usableSec ? Math.max(0.76, usableSec / sumDur) : 1.0;
  let cursor = 0.06; // Tiny clean Home anchor at line start
  for (let i = 0; i < chosen.length; i++) {
    const item = chosen[i];
    const scaledDur = item.dur * scale;
    if (localT >= cursor && localT < cursor + scaledDur) {
      const sampleT = Math.min(item.dur, (localT - cursor) / scale);
      const w = Math.min(0.92, 0.8 * expressiveBoost);
      return {gestureName: item.name, sampleT, weight: w, atHome: false};
    }
    cursor += scaledDur + HOME_GAP_SEC * scale;
  }
  return {gestureName: null, sampleT: 0, weight: 0, atHome: true};
}

const POSITIVE_OR_NEUTRAL_EMOTIONS = new Set([
  'normal',
  'explain',
  'confident',
  'gentle',
  'playful',
  'happy',
  'sparkle',
]);

function computeDeterministicBlink(frame: number, fps: number, phaseFrames: number): number {
  const period = Math.round(fps * 3.4);
  const f = (frame + phaseFrames) % period;
  if (f < 3) return 1 - (f + 1) / 3;
  if (f === 3) return 0;
  if (f < 7) return (f - 3) / 4;
  return 1;
}

function computeDeterministicMouthOpen(
  frame: number,
  fps: number,
  isSpeaking: boolean,
  elapsedInLine: number,
  audioFrames: number,
): number {
  if (!isSpeaking) return 0;
  if (audioFrames > 0 && (elapsedInLine < 0 || elapsedInLine >= audioFrames)) return 0;
  const t = Math.max(0, elapsedInLine >= 0 ? elapsedInLine : frame) / Math.max(1, fps);
  // Multi-harmonic Japanese syllable cadence with brief natural pauses
  const raw =
    0.42 + 0.34 * Math.sin(t * 17.5) + 0.22 * Math.sin(t * 29.3 + 0.9) + 0.16 * Math.cos(t * 7.8);
  const pauseGate = Math.sin(t * 3.1) > -0.78 ? 1 : 0.12;
  return Math.max(0, Math.min(0.88, raw * pauseGate));
}

const wavEnvelopeCache = new Map<string, Promise<Float32Array | null>>();

/**
 * Pure-JS RIFF/WAVE PCM RMS envelope extractor (30fps-aligned).
 * Computes exact per-frame speech amplitude directly from the actual WAV file so lip-sync
 * opens on every real syllable and closes cleanly on every real pause with zero lag.
 */
function parseWavToFrameEnvelope(buffer: ArrayBuffer, fps: number): Float32Array | null {
  if (buffer.byteLength < 44) return null;
  const view = new DataView(buffer);
  const tag = (off: number) =>
    String.fromCharCode(
      view.getUint8(off),
      view.getUint8(off + 1),
      view.getUint8(off + 2),
      view.getUint8(off + 3),
    );
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') return null;

  let audioFormat = 1;
  let numChannels = 1;
  let sampleRate = 24000;
  let bitsPerSample = 16;
  let dataOffset = -1;
  let dataSize = 0;

  let pos = 12;
  while (pos + 8 <= buffer.byteLength) {
    const chunkId = tag(pos);
    const chunkSize = view.getUint32(pos + 4, true);
    const body = pos + 8;
    if (chunkId === 'fmt ' && body + 16 <= buffer.byteLength) {
      audioFormat = view.getUint16(body, true);
      numChannels = view.getUint16(body + 2, true);
      sampleRate = view.getUint32(body + 4, true);
      bitsPerSample = view.getUint16(body + 14, true);
    } else if (chunkId === 'data') {
      dataOffset = body;
      dataSize = Math.min(chunkSize, buffer.byteLength - body);
      break;
    }
    pos = body + chunkSize + (chunkSize % 2);
  }
  if (dataOffset < 0 || dataSize <= 0 || sampleRate <= 0 || numChannels <= 0) return null;

  const bytesPerSample = Math.max(1, bitsPerSample >> 3);
  const blockAlign = bytesPerSample * numChannels;
  const totalSamples = Math.floor(dataSize / blockAlign);
  const hop = Math.max(1, Math.round(sampleRate / Math.max(1, fps)));
  const numFrames = Math.max(1, Math.ceil(totalSamples / hop));
  const rawRms = new Float32Array(numFrames);

  for (let f = 0; f < numFrames; f++) {
    const start = f * hop;
    const end = Math.min(totalSamples, start + hop);
    if (end <= start) continue;
    let sumSq = 0;
    for (let s = start; s < end; s++) {
      const bytePos = dataOffset + s * blockAlign;
      let sample = 0;
      if (audioFormat === 3 && bitsPerSample === 32) {
        sample = view.getFloat32(bytePos, true);
      } else if (bitsPerSample === 16) {
        sample = view.getInt16(bytePos, true) / 32768;
      } else if (bitsPerSample === 24) {
        const b0 = view.getUint8(bytePos);
        const b1 = view.getUint8(bytePos + 1);
        const b2 = view.getInt8(bytePos + 2);
        sample = ((b2 << 16) | (b1 << 8) | b0) / 8388608;
      } else if (bitsPerSample === 8) {
        sample = (view.getUint8(bytePos) - 128) / 128;
      }
      sumSq += sample * sample;
    }
    rawRms[f] = Math.sqrt(sumSq / (end - start));
  }

  return normalizeRmsEnvelope(rawRms);
}

function normalizeRmsEnvelope(rawRms: Float32Array): Float32Array {
  // Normalize against 92nd-percentile speech energy so quiet & loud clips open consistently
  const sorted = Array.from(rawRms).sort((a, b) => a - b);
  const ref = Math.max(0.035, sorted[Math.floor(sorted.length * 0.92)] ?? 0.15);
  const out = new Float32Array(rawRms.length);
  for (let f = 0; f < rawRms.length; f++) {
    const norm = rawRms[f] / ref;
    // Tight noise gate so real pauses close the mouth completely
    out[f] = norm < 0.08 ? 0 : Math.min(0.95, Math.min(1.2, norm) ** 0.72 * 0.88);
  }
  return out;
}

async function decodeAudioToFrameEnvelope(
  buffer: ArrayBuffer,
  fps: number,
): Promise<Float32Array | null> {
  // Fast path: pure-JS RIFF/WAVE parser avoids WebAudio overhead for uncompressed WAV files.
  const wavEnv = parseWavToFrameEnvelope(buffer, fps);
  if (wavEnv) return wavEnv;

  // Fallback for compressed audio (MP3, M4A, OGG, AAC) via headless-safe OfflineAudioContext.
  const OfflineCtx =
    typeof OfflineAudioContext !== 'undefined'
      ? OfflineAudioContext
      : (window as unknown as {webkitOfflineAudioContext?: typeof OfflineAudioContext})
          .webkitOfflineAudioContext;
  if (!OfflineCtx) return null;

  try {
    const ctx = new OfflineCtx(1, 1, 44100);
    const decoded = await ctx.decodeAudioData(buffer.slice(0));
    const sampleRate = decoded.sampleRate;
    const totalSamples = decoded.length;
    if (sampleRate <= 0 || totalSamples <= 0) return null;

    const numChannels = decoded.numberOfChannels;
    const hop = Math.max(1, Math.round(sampleRate / Math.max(1, fps)));
    const numFrames = Math.max(1, Math.ceil(totalSamples / hop));
    const rawRms = new Float32Array(numFrames);

    const channels: Float32Array[] = [];
    for (let c = 0; c < numChannels; c++) {
      channels.push(decoded.getChannelData(c));
    }

    for (let f = 0; f < numFrames; f++) {
      const start = f * hop;
      const end = Math.min(totalSamples, start + hop);
      if (end <= start) continue;
      let sumSq = 0;
      for (let s = start; s < end; s++) {
        let sample = 0;
        for (let c = 0; c < numChannels; c++) {
          sample += channels[c][s];
        }
        sample /= numChannels;
        sumSq += sample * sample;
      }
      rawRms[f] = Math.sqrt(sumSq / (end - start));
    }
    return normalizeRmsEnvelope(rawRms);
  } catch {
    return null;
  }
}

function normalizeAudioUrl(audioSrc: string): string {
  const idx = audioSrc.lastIndexOf('/public/');
  if (idx >= 0) {
    return staticFile(audioSrc.slice(idx + '/public/'.length));
  }
  return audioSrc;
}

function loadWavEnvelope(
  audioSrc: string | null | undefined,
  fps: number,
): Promise<Float32Array | null> {
  if (!audioSrc || !/\.(?:wav|mp3|m4a|ogg|aac|flac)(?:$|\?)/i.test(audioSrc)) {
    return Promise.resolve(null);
  }
  const resolvedUrl = normalizeAudioUrl(audioSrc);
  const key = `${resolvedUrl}@${fps}`;
  const cached = wavEnvelopeCache.get(key);
  if (cached) return cached;
  const p = fetch(resolvedUrl)
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .then((buf) => (buf ? decodeAudioToFrameEnvelope(buf, fps) : null))
    .catch(() => null);
  wavEnvelopeCache.set(key, p);
  return p;
}

type SharedWebGL = {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext | WebGL2RenderingContext;
};

let sharedWebGL: SharedWebGL | null = null;

/**
 * Single shared offscreen WebGL context per browser tab.
 * CubismShaderManager_WebGL is a process-wide singleton bound to one WebGL context; sharing one
 * offscreen WebGL context across all avatars prevents cross-canvas shader/mask stomping (black
 * drawable flashes) and avoids hitting Chromium's 16-WebGL-context limit across chapters.
 */
function getSharedWebGL(): SharedWebGL | null {
  if (sharedWebGL) return sharedWebGL;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const glOpts: WebGLContextAttributes = {
    alpha: true,
    premultipliedAlpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  };
  const gl = canvas.getContext('webgl2', glOpts) || canvas.getContext('webgl', glOpts);
  if (!gl) return null;
  sharedWebGL = {canvas, gl};
  return sharedWebGL;
}

type StageHandle = {
  F: CubismFrameworkGlobal;
  shared: SharedWebGL;
  user: CubismUserModelInstance;
  model: CubismModelLike;
  renderer: CubismRendererLike;
  expressions: Record<string, ExpressionData>;
  motions: Record<string, MotionData>;
  hairFrontIdx: number;
  underBangsIndices: number[];
};

const stageCache = new Map<Live2DModelKey, Promise<StageHandle | null>>();

function getOrCreateStage(modelKey: Live2DModelKey): Promise<StageHandle | null> {
  const cached = stageCache.get(modelKey);
  if (cached) return cached;

  const promise = (async (): Promise<StageHandle | null> => {
    const manifest = await loadManifest();
    const modelRelPath = manifest?.models?.[modelKey];
    if (!manifest?.sdkReady || !modelRelPath) return null;

    const [F, bundle] = await Promise.all([loadCubismRuntime(), loadModelBundle(modelRelPath)]);
    if (!F || !bundle) return null;

    const shared = getSharedWebGL();
    if (!shared) return null;
    const {gl} = shared;

    const user = new F.CubismUserModel();
    user.loadModel(bundle.mocBuffer.slice(0), false);
    const model = user.getModel();
    if (!model) return null;

    if (bundle.physicsBuffer) {
      user.loadPhysics(bundle.physicsBuffer.slice(0), bundle.physicsBuffer.byteLength);
    }
    if (bundle.poseBuffer) {
      user.loadPose(bundle.poseBuffer.slice(0), bundle.poseBuffer.byteLength);
    }

    user.createRenderer(shared.canvas.width, shared.canvas.height);
    const renderer = user.getRenderer();
    if (!renderer) return null;

    renderer.startUp(gl);
    renderer.setIsPremultipliedAlpha(true);
    renderer.setIsCulling(false);
    // Batch mask mode avoids framework.js drawDrawable() clearing the mask buffer to transparent
    // and skipping redraw when VertexPositionsDidChange is false on single-frame physics warm-ups.
    const enableHighPrecisionMask = renderer.useHighPrecisionMask.bind(renderer);
    enableHighPrecisionMask(false);

    bundle.textures.forEach((img, idx) => {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      renderer.bindTexture(idx, tex);
    });

    const loadTask = shaderLoadQueue.then(async () => {
      pendingShaderRequests = [];
      renderer.loadShaders(SHADER_SCHEME);
      await Promise.all(pendingShaderRequests);
      // Allow CubismShader_WebGL.loadShaders() async response.text() + gl.compileShader() to finish
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    shaderLoadQueue = loadTask.catch(() => {});
    await loadTask;

    let hairFrontIdx = -1;
    const underBangsIndices: number[] = [];
    const drawableCount = model.getDrawableCount();
    for (let i = 0; i < drawableCount; i++) {
      const did = model.getDrawableId(i)?.getString?.() ?? '';
      if (did === 'ArtMeshHairFront') {
        hairFrontIdx = i;
      } else if (/^ArtMesh(Brow|Lash|Lower|White|Iris|Pupil|Glint|Eye)/i.test(did)) {
        underBangsIndices.push(i);
      }
    }

    return {
      F,
      shared,
      user,
      model,
      renderer,
      expressions: bundle.expressions,
      motions: bundle.motions,
      hairFrontIdx,
      underBangsIndices,
    };
  })().catch(() => null);

  stageCache.set(modelKey, promise);
  return promise;
}

type DrawParams = {
  frame: number;
  fps: number;
  speakerRole: SpeakerRole;
  modelKey: Live2DModelKey;
  emotion?: CharacterEmotion;
  gesture: Live2DGesture;
  expressiveBoost: number;
  isSpeaking: boolean;
  elapsedInLine: number;
  audioFrames: number;
  audioFrame?: number;
  audioEnvelope: Float32Array | null;
  bustFraction: number;
  pixelW: number;
  pixelH: number;
};

/**
 * Emotion- and speech-matched procedural body choreography (no monotonous pendulum sway).
 * Pure function of time + dialogue metadata so parallel Remotion workers stay 100% deterministic.
 */
function applyEmotionChoreography(
  model: CubismModelLike,
  idOf: (name: string) => CubismIdHandle,
  t: number,
  localT: number,
  audioSec: number,
  phase: number,
  isSpeaking: boolean,
  emotion: string,
  boost: number,
) {
  // Continuous breathing shared across speaking & listening so breathing never jumps on turn switches
  model.addParameterValueById(idOf('ParamBreath'), Math.sin(t * 1.5 + phase) * 0.25, 1);

  const b = Math.max(0, Math.min(1.6, boost));
  if (b <= 0.001) return;

  if (!isSpeaking) {
    // Calm, alive listening posture scaled smoothly to 0 at dialogue boundaries
    const nodCycle = (t + phase * 1.1) % 4.4;
    const listenNod = nodCycle < 0.55 ? -Math.sin((nodCycle / 0.55) * Math.PI) * 3.4 : 0;
    const listenEnv = Math.min(1, b);
    model.addParameterValueById(
      idOf('ParamBodyLift'),
      Math.sin(t * 1.5 + phase) * 0.04 * listenEnv,
      1,
    );
    model.addParameterValueById(
      idOf('ParamBodyAngleX'),
      Math.sin(t * 0.42 + phase) * 1.2 * listenEnv,
      1,
    );
    model.addParameterValueById(idOf('ParamAngleY'), listenNod * listenEnv, 1);
    return;
  }

  // Smooth speech envelope: ramps cleanly from 0 at line start and returns to 0 at line end
  const rampIn = Math.min(1, localT / 0.24);
  const rampOut = audioSec > 0.7 ? Math.min(1, Math.max(0, (audioSec - localT) / 0.26)) : 1;
  const smoothEnv = (u: number) => u * u * (3 - 2 * u);
  const env = smoothEnv(rampIn) * smoothEnv(rampOut);

  // Non-periodic phrase emphasis pulse (~every 1.6-2.4s instead of metronomic oscillation)
  const seed = (audioSec * 1.7 + phase) % 6.28;
  const beatRaw = Math.sin(localT * 2.35 + seed) * Math.cos(localT * 1.12 + seed * 0.5);
  const emphasis = Math.max(0, beatRaw) ** 1.6 * env;
  const slowShift = Math.sin(localT * 0.52 + seed) * env;

  if (emotion === 'sparkle' || emotion === 'happy' || emotion === 'playful') {
    // Upbeat buoyant energy with expressive 3D head turns & hair inertia
    model.addParameterValueById(idOf('ParamBodyLift'), (0.04 * env + emphasis * 0.09) * b, 1);
    model.addParameterValueById(idOf('ParamLean'), (0.06 * env + emphasis * 0.1) * b, 1);
    model.addParameterValueById(idOf('ParamBodyAngleX'), slowShift * 3.4 * b, 1);
    model.addParameterValueById(idOf('ParamTurn'), slowShift * 0.12 * b, 1);
    model.addParameterValueById(idOf('ParamAngleX'), (slowShift * 3.4 + emphasis * 1.4) * b, 1);
    model.addParameterValueById(idOf('ParamAngleY'), (0.9 * env + emphasis * 2.2) * b, 1);
    model.addParameterValueById(
      idOf('ParamAngleZ'),
      (slowShift * 3.0 + Math.sin(localT * 1.9 + seed) * 1.4 * env) * b,
      1,
    );
    model.addParameterValueById(idOf('ParamBrowY'), (0.14 * env + emphasis * 0.2) * b, 1);
    model.addParameterValueById(idOf('ParamShrug'), emphasis * 0.06 * b, 1);
  } else if (emotion === 'surprised' || emotion === 'surprise') {
    // Crisp initial recoil/lift in the first 0.55s, then attentive 3D forward lean
    const pop = localT < 0.55 ? Math.sin((localT / 0.55) * Math.PI) : 0;
    model.addParameterValueById(idOf('ParamBodyLift'), (pop * 0.11 + emphasis * 0.06) * b, 1);
    model.addParameterValueById(idOf('ParamAngleY'), (pop * 3.6 + emphasis * 1.5) * b, 1);
    model.addParameterValueById(idOf('ParamAngleX'), slowShift * 2.8 * b, 1);
    model.addParameterValueById(idOf('ParamLean'), (-pop * 0.12 + 0.09 * env) * b, 1);
    model.addParameterValueById(idOf('ParamBodyAngleX'), slowShift * 2.8 * b, 1);
    model.addParameterValueById(idOf('ParamBrowY'), (pop * 0.34 + emphasis * 0.16) * b, 1);
  } else if (emotion === 'thinking') {
    // Thoughtful 3D held head tilt & angled turn, subtle upward/sideways glance
    const tiltDir = phase > 0.5 ? 1 : -1;
    model.addParameterValueById(
      idOf('ParamAngleZ'),
      tiltDir * (4.6 + slowShift * 1.4) * env * b,
      1,
    );
    model.addParameterValueById(
      idOf('ParamAngleX'),
      tiltDir * (4.5 + slowShift * 1.2) * env * b,
      1,
    );
    model.addParameterValueById(idOf('ParamAngleY'), 2.2 * env * b, 1);
    model.addParameterValueById(idOf('ParamBodyAngleX'), tiltDir * 2.8 * env * b, 1);
    model.addParameterValueById(idOf('ParamTurn'), tiltDir * 0.14 * env * b, 1);
    model.addParameterValueById(idOf('ParamEyeBallX'), tiltDir * 0.26 * env, 1);
    model.addParameterValueById(idOf('ParamEyeBallY'), 0.2 * env, 1);
    model.addParameterValueById(idOf('ParamBodyLift'), Math.sin(localT * 1.1) * 0.05 * env, 1);
  } else if (emotion === 'sad') {
    // Sympathetic worried posture: natural downward pitch & gentle 3D tilt
    const worryTilt = Math.sin(localT * 0.85 + phase) * 3.0 * env;
    model.addParameterValueById(idOf('ParamAngleY'), (-3.8 - emphasis * 1.8) * env * b, 1);
    model.addParameterValueById(idOf('ParamAngleZ'), (3.2 * env + worryTilt) * b, 1);
    model.addParameterValueById(idOf('ParamAngleX'), slowShift * 3.4 * b, 1);
    model.addParameterValueById(idOf('ParamBodyLift'), -0.08 * env * b, 1);
    model.addParameterValueById(idOf('ParamBodyAngleX'), slowShift * 2.4 * b, 1);
    model.addParameterValueById(idOf('ParamLean'), -0.09 * env * b, 1);
  } else if (emotion === 'caution' || emotion === 'serious' || emotion === 'angry') {
    // Grounded authoritative delivery: deliberate 3D emphasis nods, firm forward lean
    model.addParameterValueById(idOf('ParamLean'), (0.1 + emphasis * 0.1) * env * b, 1);
    model.addParameterValueById(idOf('ParamAngleY'), -emphasis * 4.5 * b, 1);
    model.addParameterValueById(idOf('ParamAngleX'), slowShift * 3.2 * b, 1);
    model.addParameterValueById(idOf('ParamBodyAngleX'), slowShift * 2.0 * b, 1);
    model.addParameterValueById(idOf('ParamBodyLift'), -emphasis * 0.07 * b, 1);
  } else {
    // explain / confident / normal: natural 3D presenter cadence with clear head turns & emphasis nods
    model.addParameterValueById(idOf('ParamLean'), (0.06 + emphasis * 0.1) * env * b, 1);
    model.addParameterValueById(idOf('ParamBodyLift'), emphasis * 0.08 * b, 1);
    model.addParameterValueById(idOf('ParamBodyAngleX'), slowShift * 3.4 * b, 1);
    model.addParameterValueById(idOf('ParamTurn'), slowShift * 0.18 * b, 1);
    model.addParameterValueById(idOf('ParamHip'), slowShift * 0.12 * b, 1);
    model.addParameterValueById(idOf('ParamAngleX'), (slowShift * 3.8 + emphasis * 1.8) * b, 1);
    model.addParameterValueById(idOf('ParamAngleY'), (-emphasis * 3.6 + 0.6 * env) * b, 1);
    model.addParameterValueById(idOf('ParamAngleZ'), slowShift * 2.6 * b, 1);
    model.addParameterValueById(idOf('ParamBrowY'), emphasis * 0.16 * b, 1);
  }
}

function applyPoseForFrame(
  stage: StageHandle,
  idOf: (name: string) => CubismIdHandle,
  p: DrawParams,
  frameOffset: number,
) {
  const {model, expressions, motions} = stage;
  const safeFps = Math.max(1, p.fps);
  const evalFrame = Math.max(0, p.frame + frameOffset);
  const evalElapsed = p.elapsedInLine >= 0 ? Math.max(0, p.elapsedInLine + frameOffset) : -1;
  const t = evalFrame / safeFps;
  const localT = evalElapsed >= 0 ? evalElapsed / safeFps : t;
  const audioSec = p.audioFrames > 0 ? p.audioFrames / safeFps : 0;
  const phase = p.speakerRole === 'lead' ? 0 : 1.7;
  const emotionKey = p.emotion ?? 'normal';

  // 1. Reset to default pose for 100% deterministic frame rendering
  model.loadParameters();

  // Home-frame boundary envelope: smoothly returns base idle & procedural offsets to 0 at line
  // start/end so every dialogue/speaker boundary meets cleanly at the exact Home base pose.
  const homeIn = evalElapsed >= 0 ? Math.min(1, localT / 0.24) : 1;
  const homeOut =
    evalElapsed >= 0 && audioSec > 0.7 ? Math.min(1, Math.max(0, (audioSec - localT) / 0.26)) : 1;
  const smoothHome = (u: number) => u * u * (3 - 2 * u);
  const lineHomeEnv = smoothHome(homeIn) * smoothHome(homeOut);

  // 2. Apply base Live2D idle motion (S = speaking, L = listening) enveloped to Home at boundaries
  const baseMotion = p.isSpeaking ? motions.s : motions.l;
  if (baseMotion) {
    const baseDur = Math.max(0.5, baseMotion.Meta?.Duration ?? 4.0);
    applyMotionAtTime(model, idOf, baseMotion, (t + phase) % baseDur, 0.72 * lineHomeEnv);
  }

  // 3. Layer deterministic Home-to-Home gesture sequence (.motion3.json) with zero crossfade overlap
  const h2h = resolveHomeToHomeGestureSample(
    motions,
    emotionKey,
    p.gesture,
    p.isSpeaking,
    localT,
    audioSec,
    p.speakerRole,
    p.expressiveBoost,
  );
  if (h2h.gestureName && h2h.weight > 0.001) {
    applyMotionAtTime(model, idOf, motions[h2h.gestureName], h2h.sampleT, h2h.weight);
  }

  // 4. Emotion- & speech-matched procedural body choreography (scaled by lineHomeEnv at boundaries)
  applyEmotionChoreography(
    model,
    idOf,
    t,
    localT,
    audioSec,
    phase,
    p.isSpeaking,
    emotionKey,
    p.expressiveBoost * lineHomeEnv,
  );

  // 5. Natural 3/4 inward presenter angle showcasing 3D nose/hair parallax on upgraded models
  const isUpgraded3D = p.modelKey !== 'trebo';
  const inwardMag = isUpgraded3D ? 3.2 : 1.5;
  const inwardYaw = p.speakerRole === 'lead' ? inwardMag : -inwardMag;
  model.addParameterValueById(idOf('ParamAngleX'), inwardYaw, 0.75);
  model.addParameterValueById(idOf('ParamBodyAngleX'), inwardYaw * 0.4, 0.75);

  // 6. Apply mapped Live2D expression (.exp3.json) with wide-awake eyelid safeguards
  const expName = EMOTION_TO_EXPRESSION[emotionKey] ?? null;
  const expData = expName ? expressions[expName] : null;
  const expFade = evalElapsed >= 0 ? lineHomeEnv : 1;
  const isPositiveOrNeutral = POSITIVE_OR_NEUTRAL_EMOTIONS.has(emotionKey);
  if (expData?.Parameters) {
    for (const param of expData.Parameters) {
      const pid = idOf(param.Id);
      let val = param.Value;
      // Keep eyelids wide awake: high ParamEyeSmile / ParamEyeLower / negative ParamLidSlant
      // makes the model look drowsy/half-asleep when combined with open eyes.
      if (param.Id === 'ParamEyeLSmile' || param.Id === 'ParamEyeRSmile') {
        val = Math.min(val, isPositiveOrNeutral ? 0.16 : 0.28);
      } else if (
        isPositiveOrNeutral &&
        (param.Id === 'ParamEyeLLower' || param.Id === 'ParamEyeRLower')
      ) {
        val = Math.min(val, 0.06);
      } else if (isPositiveOrNeutral && param.Id === 'ParamLidSlant' && val < 0) {
        val = val * 0.25;
      } else if (
        p.expressiveBoost > 1.05 &&
        (param.Id === 'ParamBrowAngle' ||
          param.Id === 'ParamBrowY' ||
          param.Id === 'ParamEyeLight' ||
          param.Id === 'ParamMouthForm')
      ) {
        val = Math.max(-1, Math.min(1, val * Math.min(1.25, p.expressiveBoost)));
      }

      if (param.Blend === 'Add') {
        model.addParameterValueById(pid, val, expFade);
      } else if (param.Blend === 'Multiply') {
        model.multiplyParameterValueById(pid, val, expFade);
      } else {
        model.setParameterValueById(pid, val, expFade);
      }
    }
  }
  // Subtle awake eye-sparkle boost on positive/presenter expressions
  if (isPositiveOrNeutral) {
    model.addParameterValueById(idOf('ParamEyeLight'), 0.22, expFade);
  }

  // 7. Deterministic blink (multiplies expression eye open cleanly)
  const blinkFactor = computeDeterministicBlink(
    evalFrame,
    p.fps,
    p.speakerRole === 'lead' ? 14 : 58,
  );
  const eyeL = idOf('ParamEyeLOpen');
  const eyeR = idOf('ParamEyeROpen');
  model.multiplyParameterValueById(eyeL, blinkFactor);
  model.multiplyParameterValueById(eyeR, blinkFactor);

  // 8. Real WAV RMS lip-sync (with +1 frame lookahead so mouth never lags behind voice)
  let mouthOpen = 0;
  if (p.isSpeaking) {
    if (p.audioEnvelope && p.audioEnvelope.length > 0) {
      const baseAudioF = p.audioFrame !== undefined ? p.audioFrame + frameOffset : evalElapsed;
      if (baseAudioF >= 0 && baseAudioF < p.audioEnvelope.length) {
        const f0 = Math.min(p.audioEnvelope.length - 1, Math.max(0, Math.floor(baseAudioF)));
        const f1 = Math.min(p.audioEnvelope.length - 1, f0 + 1);
        mouthOpen = p.audioEnvelope[f0] * 0.4 + p.audioEnvelope[f1] * 0.6;
      }
    } else {
      mouthOpen = computeDeterministicMouthOpen(
        evalFrame,
        p.fps,
        p.isSpeaking,
        evalElapsed,
        p.audioFrames,
      );
    }
  }
  if (mouthOpen > 0) {
    const mouthId = idOf('ParamMouthOpenY');
    const currentMouth = model.getParameterValueById(mouthId);
    model.setParameterValueById(mouthId, Math.max(currentMouth, mouthOpen));
  }

  // 9. Head/upper-body envelope limits: unlocked for 3D-upgraded human models (Shiraishi/Takahashi/Meguru
  // with 3-angle nose crossfade, hairline dome, and stabilized neck) while keeping Trebo conservative.
  const neckSafeLimits: Array<[string, number, number]> = isUpgraded3D
    ? [
        ['ParamAngleX', -12, 12],
        ['ParamAngleY', -10, 8],
        ['ParamAngleZ', -8.5, 8.5],
        ['ParamBodyAngleX', -5.5, 5.5],
        ['ParamBodyLift', -0.1, 0.1],
        ['ParamLean', -0.16, 0.16],
        ['ParamTurn', -0.22, 0.22],
        ['ParamHip', -0.12, 0.12],
        ['ParamHipY', -0.08, 0.08],
        ['ParamShrug', -0.1, 0.1],
      ]
    : [
        ['ParamAngleX', -10, 10],
        ['ParamAngleY', -8, 6],
        ['ParamAngleZ', -6, 6],
        ['ParamBodyAngleX', -4, 4],
        ['ParamBodyLift', -0.08, 0.08],
        ['ParamLean', -0.12, 0.12],
        ['ParamTurn', -0.15, 0.15],
        ['ParamHip', -0.1, 0.1],
        ['ParamHipY', -0.06, 0.06],
        ['ParamShrug', -0.06, 0.06],
      ];
  for (const [paramName, minVal, maxVal] of neckSafeLimits) {
    const pid = idOf(paramName);
    const cur = model.getParameterValueById(pid);
    if (cur < minVal || cur > maxVal) {
      model.setParameterValueById(pid, Math.max(minVal, Math.min(maxVal, cur)), 1);
    }
  }
  // Soft-knee arm/elbow/wrist safeguards: prevent sideways arm over-extension (which twists
  // the resting downward hand sprite upside-down/backwards) and extreme elbow stutter.
  const armPid = idOf('ParamArmL');
  const armCur = model.getParameterValueById(armPid);
  if (armCur < -18) {
    const easedArm = Math.max(-28, -18 + (armCur + 18) * 0.45);
    model.setParameterValueById(armPid, easedArm, 1);
  } else if (armCur > 12) {
    model.setParameterValueById(armPid, 12, 1);
  }
  const elbowPid = idOf('ParamElbowL');
  const elbowCur = model.getParameterValueById(elbowPid);
  if (elbowCur < -65) {
    const eased = Math.max(-82, -65 + (elbowCur + 65) * 0.45);
    model.setParameterValueById(elbowPid, eased, 1);
  } else if (elbowCur > 20) {
    model.setParameterValueById(elbowPid, 20, 1);
  }
  const wristPid = idOf('ParamWristL');
  const wristCur = model.getParameterValueById(wristPid);
  if (wristCur < -12 || wristCur > 12) {
    model.setParameterValueById(wristPid, Math.max(-12, Math.min(12, wristCur)), 1);
  }
}

type AvatarZoneCoverage = {
  crown: number;
  core: number;
  body: number;
  total: number;
  crownBlackFrac: number;
  coreBlackFrac: number;
};

let probeCanvas: HTMLCanvasElement | null = null;
const syncPixelBuf = new Uint8Array(4);

function measureAvatarAlphaCoverage(canvas: HTMLCanvasElement): AvatarZoneCoverage | null {
  if (!probeCanvas) {
    probeCanvas = document.createElement('canvas');
    probeCanvas.width = 32;
    probeCanvas.height = 32;
  }
  const pctx = probeCanvas.getContext('2d', {willReadFrequently: true});
  if (!pctx) return null;
  pctx.clearRect(0, 0, 32, 32);
  // Sample a centered canonical 1.45:1 torso/head window so wider arm-reach canvases
  // (e.g. 460x225 Shorts / 520x274 16:9) keep identical 6-zone anatomical thresholds.
  const probeSrcW = Math.min(canvas.width, Math.round(canvas.height * 1.45));
  const probeSrcX = Math.round((canvas.width - probeSrcW) / 2);
  pctx.drawImage(canvas, probeSrcX, 0, probeSrcW, canvas.height, 0, 0, 32, 32);
  const data = pctx.getImageData(0, 0, 32, 32).data;
  let crownSum = 0;
  let crownCount = 0;
  let crownOpaque = 0;
  let crownBlack = 0;
  let coreSum = 0;
  let coreCount = 0;
  let coreOpaque = 0;
  let coreBlack = 0;
  let bodySum = 0;
  let bodyCount = 0;
  let totalSum = 0;
  let totalCount = 0;
  for (let y = 2; y < 31; y++) {
    for (let x = 4; x < 28; x++) {
      const px = (y * 32 + x) * 4;
      const alphaByte = data[px + 3];
      const a = alphaByte / 255;
      const rgbSum = data[px] + data[px + 1] + data[px + 2];
      const isOpaqueBlack = alphaByte >= 180 && rgbSum < 24;
      totalSum += a;
      totalCount++;
      if (y < 10 && x >= 10 && x < 22) {
        crownSum += a;
        crownCount++;
        if (alphaByte >= 180) {
          crownOpaque++;
          if (isOpaqueBlack) crownBlack++;
        }
      }
      if (y >= 9 && y < 18 && x >= 12 && x < 20) {
        coreSum += a;
        coreCount++;
        if (alphaByte >= 180) {
          coreOpaque++;
          if (isOpaqueBlack) coreBlack++;
        }
      }
      if (y >= 18 && y < 29 && x >= 10 && x < 22) {
        bodySum += a;
        bodyCount++;
      }
    }
  }
  return {
    crown: crownCount > 0 ? crownSum / crownCount : 0,
    core: coreCount > 0 ? coreSum / coreCount : 0,
    body: bodyCount > 0 ? bodySum / bodyCount : 0,
    total: totalCount > 0 ? totalSum / totalCount : 0,
    crownBlackFrac: crownOpaque > 0 ? crownBlack / crownOpaque : 0,
    coreBlackFrac: coreOpaque > 0 ? coreBlack / coreOpaque : 0,
  };
}

/**
 * Ensures bangs (ArtMeshHairFront) always render in front of eyebrows, eyelashes, and eye layers
 * (ArtMeshBrow*, ArtMeshLash*, ArtMeshEye*) instead of anime-style see-through brows drawing on
 * top of hair. Preserves renderOrders as a strict 0..N-1 permutation without disturbing hands or
 * side-hair layers.
 */
function enforceBangsOverBrowsRenderOrder(
  model: CubismModelLike,
  hairFrontIdx: number,
  underBangsIndices: number[],
) {
  if (hairFrontIdx < 0 || underBangsIndices.length === 0) return;
  const renderOrders = model.getRenderOrders();
  if (!renderOrders || renderOrders.length === 0) return;
  const hairOrder = renderOrders[hairFrontIdx];
  const above = underBangsIndices
    .filter((idx) => idx < renderOrders.length && renderOrders[idx] > hairOrder)
    .sort((a, b) => renderOrders[a] - renderOrders[b]);
  if (above.length === 0) return;

  const totalCount = renderOrders.length;
  const slots = new Int32Array(totalCount);
  for (let i = 0; i < totalCount; i++) {
    slots[renderOrders[i]] = i;
  }
  const aboveSet = new Set(above);
  const reordered: number[] = [];
  for (let o = 0; o < totalCount; o++) {
    const objIdx = slots[o];
    if (aboveSet.has(objIdx)) continue;
    if (objIdx === hairFrontIdx) {
      for (const aIdx of above) {
        reordered.push(aIdx);
      }
    }
    reordered.push(objIdx);
  }
  if (reordered.length === totalCount) {
    for (let o = 0; o < totalCount; o++) {
      renderOrders[reordered[o]] = o;
    }
  }
}

type LastGoodState = {
  canvas: HTMLCanvasElement | null;
  frame: number;
};

function renderStageToTarget(
  stage: StageHandle,
  targetCanvas: HTMLCanvasElement,
  p: DrawParams,
  lastGood?: LastGoodState | null,
) {
  const {F, shared, user, model, renderer} = stage;
  const {canvas: glCanvas, gl} = shared;
  const idOf = (name: string) => F.CubismFramework.getIdManager().getId(name);
  const safeFps = Math.max(1, p.fps);
  const dt = 1 / safeFps;

  // Deterministic 14-step (~0.47s) physics warm-up so hair & cloth spring pendulums settle
  // with smooth natural inertia and zero Remotion worker-to-worker drift.
  if (user._physics) {
    user._physics.initialize();
    for (let offset = -13; offset <= 0; offset++) {
      applyPoseForFrame(stage, idOf, p, offset);
      user._physics.evaluate(model, dt);
    }
  } else {
    applyPoseForFrame(stage, idOf, p, 0);
  }
  if (user._pose) {
    user._pose.updateParameters(model, dt);
  }

  model.update();
  enforceBangsOverBrowsRenderOrder(model, stage.hairFrontIdx, stage.underBangsIndices);

  // Grow-only shared offscreen WebGL canvas: never shrink/reallocate the WebGL drawing buffer
  // mid-render when large (Opener) and smaller (Intro/Stage) avatars coexist in the same tab.
  if (glCanvas.width < p.pixelW || glCanvas.height < p.pixelH) {
    glCanvas.width = Math.max(glCanvas.width, p.pixelW);
    glCanvas.height = Math.max(glCanvas.height, p.pixelH);
  }
  user.setRenderTargetSize(p.pixelW, p.pixelH);

  // Compute bust-up camera framing from canvasinfo
  const ci = model.getModel().canvasinfo;
  const x0 = -ci.CanvasOriginX / ci.PixelsPerUnit;
  const y1 = ci.CanvasOriginY / ci.PixelsPerUnit;
  const fullW = ci.CanvasWidth / ci.PixelsPerUnit;
  const fullH = ci.CanvasHeight / ci.PixelsPerUnit;
  const boxTop = y1 - fullH * 0.015;
  const boxBot = y1 - fullH * p.bustFraction;
  const boxH = boxTop - boxBot;
  const boxW = fullW * 0.62;
  const scale = Math.min(p.pixelW / (boxW * 1.06), p.pixelH / (boxH * 1.04));
  const viewX = x0 + fullW / 2;
  const viewY = (boxTop + boxBot) / 2;

  const sx = (2 * scale) / p.pixelW;
  const sy = (2 * scale) / p.pixelH;
  const mvp = new F.CubismMatrix44();
  mvp.setMatrix(
    new Float32Array([sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, 1, 0, -viewX * sx, -viewY * sy, 0, 1]),
  );

  if (targetCanvas.width !== p.pixelW || targetCanvas.height !== p.pixelH) {
    targetCanvas.width = p.pixelW;
    targetCanvas.height = p.pixelH;
  }
  const ctx = targetCanvas.getContext('2d');
  let renderedOk = false;
  for (let attempt = 0; attempt < 4; attempt++) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.STENCIL_TEST);
    gl.colorMask(true, true, true, true);
    gl.viewport(0, 0, p.pixelW, p.pixelH);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    if (attempt > 0) {
      model.update();
      enforceBangsOverBrowsRenderOrder(model, stage.hairFrontIdx, stage.underBangsIndices);
    }
    renderer.setIsCulling(false);
    renderer.setMvpMatrix(mvp);
    renderer.setRenderState(null, [0, 0, p.pixelW, p.pixelH]);
    renderer.drawModel(SHADER_SCHEME);
    // Synchronous GPU barrier + 1x1 readback so Chromium/ANGLE-EGL flushes all drawables
    // and clipping masks to the drawing buffer before Skia 2D blits the WebGL canvas.
    gl.finish();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, syncPixelBuf);

    if (ctx) {
      const srcY = glCanvas.height - p.pixelH;
      ctx.clearRect(0, 0, p.pixelW, p.pixelH);
      ctx.drawImage(glCanvas, 0, srcY, p.pixelW, p.pixelH, 0, 0, p.pixelW, p.pixelH);
      ctx.getImageData(0, 0, 1, 1);
    }

    const cov = measureAvatarAlphaCoverage(targetCanvas);
    if (!cov) {
      renderedOk = true;
      break;
    }
    // Direct defect detection (no brittle relative baseline cache that false-triggers on gestures):
    // reject only genuine transparent holes or opaque-black WebGL tile corruption.
    const noTransparentHole =
      cov.crown >= 0.16 && cov.core >= 0.5 && cov.body >= 0.35 && cov.total >= 0.18;
    const noBlackTileGlitch = cov.crownBlackFrac < 0.2 && cov.coreBlackFrac < 0.15;
    if (noTransparentHole && noBlackTileGlitch) {
      renderedOk = true;
      break;
    }
  }

  // Save verified frame; only fall back to lastGoodCanvas when adjacent (<= 2 frames apart).
  // In parallel Remotion rendering (concurrency=12), reusing a 12+ frame old cached canvas
  // produces a violent periodic sawtooth stutter loop.
  if (ctx && lastGood?.canvas) {
    if (renderedOk) {
      if (lastGood.canvas.width !== p.pixelW || lastGood.canvas.height !== p.pixelH) {
        lastGood.canvas.width = p.pixelW;
        lastGood.canvas.height = p.pixelH;
      }
      const lctx = lastGood.canvas.getContext('2d');
      if (lctx) {
        lctx.clearRect(0, 0, p.pixelW, p.pixelH);
        lctx.drawImage(targetCanvas, 0, 0);
        lastGood.frame = p.frame;
      }
    } else if (
      Math.abs(p.frame - lastGood.frame) <= 2 &&
      lastGood.canvas.width === p.pixelW &&
      lastGood.canvas.height === p.pixelH
    ) {
      ctx.clearRect(0, 0, p.pixelW, p.pixelH);
      ctx.drawImage(lastGood.canvas, 0, 0);
    }
  }
}

export const Live2DAvatar: React.FC<{
  speakerRole: SpeakerRole;
  /** Optional Live2D manifest model key override (defaults to speakerRole; e.g. 'meguru' / 'trebo'). */
  modelKey?: Live2DModelKey;
  emotion?: CharacterEmotion;
  gesture?: Live2DGesture;
  /** Multiplier for body sway & expression energy (default 1.0; use ~1.35 for high-impact openers). */
  expressiveBoost?: number;
  isSpeaking: boolean;
  elapsedInLine: number;
  audioFrames: number;
  /** Optional WAV URL (via staticFile/assetSrc) for real frame-accurate RMS lip-sync. */
  audioSrc?: string | null;
  /** Optional explicit frame index into audioSrc (defaults to elapsedInLine). */
  audioFrame?: number;
  width: number;
  height: number;
  fallbackSrc: string;
  /** Bust-up framing fraction of full body height (0.41 = head + shoulders + upper blazer). */
  bustFraction?: number;
  /** Optional Japanese manga emote (manpu) override; defaults to 'auto' derived from emotion. */
  mangaEmote?: MangaEmoteKind;
  /** Override horizontal side of head for manga emote placement. */
  emoteSide?: 'left' | 'right';
  /** Keep manga emote visible for the entire line/phase (e.g., opener hooks). */
  emotePersist?: boolean;
}> = ({
  speakerRole,
  modelKey,
  emotion = 'normal',
  gesture = 'auto',
  expressiveBoost = 1.0,
  isSpeaking,
  elapsedInLine,
  audioFrames,
  audioSrc,
  audioFrame,
  width,
  height,
  fallbackSrc,
  bustFraction = 0.41,
  mangaEmote = 'auto',
  emoteSide,
  emotePersist = false,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastGoodRef = useRef<LastGoodState>({canvas: null, frame: -9999});
  if (!lastGoodRef.current.canvas && typeof document !== 'undefined') {
    lastGoodRef.current.canvas = document.createElement('canvas');
  }
  const stageRef = useRef<StageHandle | null>(null);
  const envelopeRef = useRef<Float32Array | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'fallback'>('loading');

  const maxDim = Math.max(width, height);
  const dpr = maxDim > 640 ? Math.min(1.5, 1280 / maxDim) : 2;
  const pixelW = Math.round(width * dpr);
  const pixelH = Math.round(height * dpr);

  const resolvedModelKey: Live2DModelKey = modelKey ?? speakerRole;
  const drawParamsRef = useRef<DrawParams>({
    frame,
    fps,
    speakerRole,
    modelKey: resolvedModelKey,
    emotion,
    gesture,
    expressiveBoost,
    isSpeaking,
    elapsedInLine,
    audioFrames,
    audioFrame,
    audioEnvelope: envelopeRef.current,
    bustFraction,
    pixelW,
    pixelH,
  });
  drawParamsRef.current = {
    frame,
    fps,
    speakerRole,
    modelKey: resolvedModelKey,
    emotion,
    gesture,
    expressiveBoost,
    isSpeaking,
    elapsedInLine,
    audioFrames,
    audioFrame,
    audioEnvelope: envelopeRef.current,
    bustFraction,
    pixelW,
    pixelH,
  };

  useEffect(() => {
    let cancelled = false;
    let resolved = false;
    const renderHandle = delayRender(`Live2DAvatar-${resolvedModelKey}`);

    const finishDelay = () => {
      if (!resolved) {
        resolved = true;
        continueRender(renderHandle);
      }
    };

    Promise.all([getOrCreateStage(resolvedModelKey), loadWavEnvelope(audioSrc, fps)])
      .then(([stage, env]) => {
        if (cancelled) {
          finishDelay();
          return;
        }
        envelopeRef.current = env;
        drawParamsRef.current.audioEnvelope = env;
        if (!stage || !canvasRef.current) {
          setStatus('fallback');
          finishDelay();
          return;
        }
        stageRef.current = stage;
        renderStageToTarget(stage, canvasRef.current, drawParamsRef.current, lastGoodRef.current);
        setStatus('ready');
        finishDelay();
      })
      .catch(() => {
        if (!cancelled) setStatus('fallback');
        finishDelay();
      });

    return () => {
      cancelled = true;
      finishDelay();
    };
  }, [resolvedModelKey, audioSrc, fps]);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (status !== 'ready' || !stage || !canvas) return;
    renderStageToTarget(
      stage,
      canvas,
      {
        frame,
        fps,
        speakerRole,
        modelKey: resolvedModelKey,
        emotion,
        gesture,
        expressiveBoost,
        isSpeaking,
        elapsedInLine,
        audioFrames,
        audioFrame,
        audioEnvelope: envelopeRef.current,
        bustFraction,
        pixelW,
        pixelH,
      },
      lastGoodRef.current,
    );
  }, [
    status,
    frame,
    fps,
    speakerRole,
    resolvedModelKey,
    emotion,
    gesture,
    expressiveBoost,
    isSpeaking,
    elapsedInLine,
    audioFrames,
    audioFrame,
    bustFraction,
    pixelW,
    pixelH,
  ]);

  const emoteNode = (
    <MangaEmoteOverlay
      speakerRole={speakerRole}
      emotion={emotion}
      mangaEmote={mangaEmote}
      isSpeaking={isSpeaking}
      elapsedInLine={elapsedInLine}
      audioFrames={audioFrames}
      width={width}
      height={height}
      side={emoteSide}
      persist={emotePersist}
    />
  );

  if (status === 'fallback') {
    return (
      <div style={{position: 'relative', width: '100%', height: '100%', overflow: 'visible'}}>
        <Img
          src={fallbackSrc}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            objectPosition: 'bottom',
          }}
        />
        {emoteNode}
      </div>
    );
  }

  return (
    <div style={{position: 'relative', width: '100%', height: '100%', overflow: 'visible'}}>
      <canvas
        ref={canvasRef}
        width={pixelW}
        height={pixelH}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
        }}
      />
      {emoteNode}
    </div>
  );
};
