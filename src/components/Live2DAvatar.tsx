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

const SHADER_SCHEME = 'l2v-shaders:/';

export type Live2DGesture =
  'auto' | 'none' | 'nod' | 'emphasize' | 'excited' | 'head_tilt' | 'shake_head' | 'wave';

type Live2DManifest = {
  sdkReady: boolean;
  core: string;
  framework: string;
  models: Partial<Record<SpeakerRole, string>>;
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
    const val = evaluateMotionCurve(curve.Segments, timeSec);
    if (val !== null) {
      model.setParameterValueById(idOf(curve.Id), val, weight);
    }
  }
}

const EMOTION_TO_EXPRESSION: Record<string, string | null> = {
  normal: null,
  explain: 'gentle',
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
  sparkle: 'excited',
  playful: 'excited',
  thinking: 'head_tilt',
  caution: 'shake_head',
  surprised: 'nod',
  normal: 'nod',
};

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

type StageHandle = {
  F: CubismFrameworkGlobal;
  gl: WebGLRenderingContext | WebGL2RenderingContext;
  user: CubismUserModelInstance;
  model: CubismModelLike;
  renderer: CubismRendererLike;
  expressions: Record<string, ExpressionData>;
  motions: Record<string, MotionData>;
  view: {x: number; y: number; scale: number};
  canvasWidth: number;
  canvasHeight: number;
};

type DrawParams = {
  frame: number;
  fps: number;
  speakerRole: SpeakerRole;
  emotion?: CharacterEmotion;
  gesture: Live2DGesture;
  expressiveBoost: number;
  isSpeaking: boolean;
  elapsedInLine: number;
  audioFrames: number;
};

/**
 * Natural VTuber-style upper-body sway, torso weight shift, breathing, and coupled head follow-through.
 * Pure function of time so parallel Remotion worker tabs remain 100% deterministic.
 */
function applyVtuberBodyDynamics(
  model: CubismModelLike,
  idOf: (name: string) => CubismIdHandle,
  t: number,
  phase: number,
  isSpeaking: boolean,
  boost: number,
) {
  const b = Math.max(0.5, Math.min(1.8, boost));
  if (isSpeaking) {
    // Organic multi-harmonic torso sway + speech-beat emphasis
    const swayPrimary = Math.sin(t * 1.55 + phase);
    const swaySecondary = Math.sin(t * 0.68 + phase * 1.4);
    const talkBeat = Math.sin(t * 4.2 + phase) * 0.55 + Math.sin(t * 6.9 + phase * 0.7) * 0.45;
    const positiveBeat = Math.max(0, talkBeat);

    model.addParameterValueById(
      idOf('ParamBodyAngleX'),
      (swayPrimary * 4.8 + swaySecondary * 2.4) * b,
      1,
    );
    model.addParameterValueById(
      idOf('ParamLean'),
      (Math.sin(t * 1.55 + phase - 0.35) * 0.38 + Math.sin(t * 2.9 + phase) * 0.14) * b,
      1,
    );
    model.addParameterValueById(idOf('ParamTurn'), Math.sin(t * 1.12 + phase + 0.5) * 0.32 * b, 1);
    model.addParameterValueById(idOf('ParamHip'), Math.sin(t * 1.55 + phase + 0.25) * 0.28 * b, 1);
    model.addParameterValueById(idOf('ParamHipY'), Math.sin(t * 2.1 + phase) * 0.14 * b, 1);
    model.addParameterValueById(
      idOf('ParamBodyLift'),
      (Math.sin(t * 2.1 + phase) * 0.15 + positiveBeat * 0.14) * b,
      1,
    );
    model.addParameterValueById(idOf('ParamBreath'), Math.sin(t * 2.0 + phase) * 0.3, 1);
    model.addParameterValueById(
      idOf('ParamShrug'),
      Math.max(0, Math.sin(t * 2.6 + phase)) * 0.15 * b,
      1,
    );

    // Coupled head follow-through (slightly phase-shifted from torso)
    model.addParameterValueById(
      idOf('ParamAngleX'),
      (Math.sin(t * 1.32 + phase + 0.4) * 5.2 + Math.sin(t * 2.55 + phase) * 2.2) * b,
      1,
    );
    model.addParameterValueById(
      idOf('ParamAngleY'),
      (Math.sin(t * 2.15 + phase) * 2.8 + talkBeat * 2.4) * b,
      1,
    );
    model.addParameterValueById(
      idOf('ParamAngleZ'),
      (Math.sin(t * 1.55 + phase + 0.55) * 5.2 + Math.cos(t * 0.82 + phase) * 2.0) * b,
      1,
    );

    // Subtle micro-expressions: expressive brow lift & natural gaze micro-movement
    model.addParameterValueById(idOf('ParamBrowY'), positiveBeat * 0.14 * b, 1);
    model.addParameterValueById(idOf('ParamEyeBallX'), Math.sin(t * 1.15 + phase) * 0.14, 1);
    model.addParameterValueById(idOf('ParamEyeBallY'), Math.sin(t * 0.88 + phase) * 0.08, 1);
  } else {
    // Relaxed alive listening posture: gentle weight shift, breathing, and periodic soft nods
    const swayIdle = Math.sin(t * 1.02 + phase);
    const nodCycle = (t + phase * 0.9) % 3.8;
    const listenNod = nodCycle < 0.55 ? -Math.sin((nodCycle / 0.55) * Math.PI) * 4.5 : 0;

    model.addParameterValueById(
      idOf('ParamBodyAngleX'),
      (swayIdle * 2.6 + Math.sin(t * 0.46 + phase) * 1.2) * b,
      1,
    );
    model.addParameterValueById(idOf('ParamLean'), Math.sin(t * 1.02 + phase - 0.3) * 0.2 * b, 1);
    model.addParameterValueById(idOf('ParamTurn'), Math.sin(t * 0.74 + phase) * 0.15 * b, 1);
    model.addParameterValueById(idOf('ParamHip'), Math.sin(t * 1.02 + phase + 0.2) * 0.14 * b, 1);
    model.addParameterValueById(idOf('ParamBodyLift'), Math.sin(t * 1.45 + phase) * 0.09, 1);
    model.addParameterValueById(idOf('ParamBreath'), Math.sin(t * 1.45 + phase) * 0.28, 1);
    model.addParameterValueById(idOf('ParamAngleZ'), Math.sin(t * 1.02 + phase + 0.5) * 2.6 * b, 1);
    model.addParameterValueById(idOf('ParamAngleY'), listenNod, 1);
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
  const phase = p.speakerRole === 'lead' ? 0 : 1.7;

  // 1. Reset to default pose for 100% deterministic frame rendering
  model.loadParameters();

  // 2. Apply base Live2D idle motion (S = speaking, L = listening) deterministically
  const baseMotion = p.isSpeaking ? motions.s : motions.l;
  if (baseMotion) {
    const baseDur = Math.max(0.5, baseMotion.Meta?.Duration ?? 4.0);
    applyMotionAtTime(model, idOf, baseMotion, (t + phase) % baseDur, 0.82);
  }

  // 3. Layer deterministic gesture motion (.motion3.json) when speaking or explicitly requested
  const resolvedGesture =
    p.gesture === 'none'
      ? null
      : p.gesture === 'auto'
        ? p.isSpeaking
          ? (EMOTION_TO_GESTURE[p.emotion ?? 'normal'] ?? null)
          : null
        : p.gesture;
  const gestureMotion = resolvedGesture ? motions[resolvedGesture] : undefined;
  if (gestureMotion) {
    const gDur = Math.max(0.4, gestureMotion.Meta?.Duration ?? 2.0);
    const localT = evalElapsed >= 0 ? evalElapsed / safeFps : t;
    const loopGesture =
      p.gesture === 'wave' || (!p.isSpeaking && p.gesture !== 'auto' && p.gesture !== 'none');
    const cycleDur = p.gesture === 'wave' ? gDur : gDur + 0.55;
    const cycleT = loopGesture ? localT % cycleDur : localT;
    const sampleT = Math.min(cycleT, gDur);
    const fadeIn = Math.min(1, cycleT / 0.18);
    const fadeOut =
      p.gesture === 'wave' ? 1 : Math.min(1, Math.max(0, (gDur - cycleT + 0.22) / 0.22));
    const gWeight =
      Math.max(0, Math.min(1, fadeIn * fadeOut)) *
      (p.gesture === 'wave' ? 0.95 : Math.min(0.95, 0.72 * p.expressiveBoost));
    applyMotionAtTime(model, idOf, gestureMotion, sampleT, gWeight);
  }

  // 4. Organic VTuber upper-body sway, torso lean, breathing, and coupled head follow-through
  applyVtuberBodyDynamics(model, idOf, t, phase, p.isSpeaking, p.expressiveBoost);

  // 5. Subtle inward gaze bias so left/right presenters face toward the slide/each other
  const inwardYaw = p.speakerRole === 'lead' ? 4.5 : -4.5;
  model.addParameterValueById(idOf('ParamAngleX'), inwardYaw, 0.7);
  model.addParameterValueById(idOf('ParamBodyAngleX'), inwardYaw * 0.3, 0.6);

  // 6. Apply mapped Live2D expression (.exp3.json) with smooth 6-frame fade-in
  const expName = EMOTION_TO_EXPRESSION[p.emotion ?? 'normal'] ?? null;
  const expData = expName ? expressions[expName] : null;
  const expFade = evalElapsed >= 0 ? Math.min(1, Math.max(0.25, (evalElapsed + 1) / 6)) : 1;
  if (expData?.Parameters) {
    for (const param of expData.Parameters) {
      const pid = idOf(param.Id);
      const val =
        p.expressiveBoost > 1.05 &&
        (param.Id === 'ParamBrowAngle' ||
          param.Id === 'ParamBrowY' ||
          param.Id === 'ParamEyeLSmile' ||
          param.Id === 'ParamEyeRSmile' ||
          param.Id === 'ParamEyeLight')
          ? Math.max(-1, Math.min(1, param.Value * Math.min(1.25, p.expressiveBoost)))
          : param.Value;
      if (param.Blend === 'Add') {
        model.addParameterValueById(pid, val, expFade);
      } else if (param.Blend === 'Multiply') {
        model.multiplyParameterValueById(pid, val, expFade);
      } else {
        model.setParameterValueById(pid, val, expFade);
      }
    }
  }

  // 7. Deterministic blink (multiplies expression eye open so closed smiles stay closed)
  const blinkFactor = computeDeterministicBlink(
    evalFrame,
    p.fps,
    p.speakerRole === 'lead' ? 14 : 58,
  );
  const eyeL = idOf('ParamEyeLOpen');
  const eyeR = idOf('ParamEyeROpen');
  model.multiplyParameterValueById(eyeL, blinkFactor);
  model.multiplyParameterValueById(eyeR, blinkFactor);

  // 8. Deterministic lip-sync
  const mouthOpen = computeDeterministicMouthOpen(
    evalFrame,
    p.fps,
    p.isSpeaking,
    evalElapsed,
    p.audioFrames,
  );
  if (mouthOpen > 0) {
    const mouthId = idOf('ParamMouthOpenY');
    const currentMouth = model.getParameterValueById(mouthId);
    model.setParameterValueById(mouthId, Math.max(currentMouth, mouthOpen));
  }
}

function renderStageFrame(stage: StageHandle, p: DrawParams) {
  const {F, gl, user, model, renderer, view, canvasWidth, canvasHeight} = stage;
  const idOf = (name: string) => F.CubismFramework.getIdManager().getId(name);
  const safeFps = Math.max(1, p.fps);
  const dt = 1 / safeFps;

  // Deterministic 4-step physics warm-up so hair & cloth trail body sway cleanly with zero worker-tab drift
  if (user._physics) {
    user._physics.initialize();
    for (let offset = -3; offset <= 0; offset++) {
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

  // 9. Draw to transparent WebGL canvas
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, canvasWidth, canvasHeight);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);

  const sx = (2 * view.scale) / canvasWidth;
  const sy = (2 * view.scale) / canvasHeight;
  const mvp = new F.CubismMatrix44();
  mvp.setMatrix(
    new Float32Array([sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, 1, 0, -view.x * sx, -view.y * sy, 0, 1]),
  );
  renderer.setMvpMatrix(mvp);
  renderer.setRenderState(null, [0, 0, canvasWidth, canvasHeight]);
  renderer.drawModel(SHADER_SCHEME);
}

export const Live2DAvatar: React.FC<{
  speakerRole: SpeakerRole;
  emotion?: CharacterEmotion;
  gesture?: Live2DGesture;
  /** Multiplier for body sway & expression energy (default 1.0; use ~1.35 for high-impact openers). */
  expressiveBoost?: number;
  isSpeaking: boolean;
  elapsedInLine: number;
  audioFrames: number;
  width: number;
  height: number;
  fallbackSrc: string;
  /** Bust-up framing fraction of full body height (0.41 = head + shoulders + upper blazer). */
  bustFraction?: number;
}> = ({
  speakerRole,
  emotion = 'normal',
  gesture = 'auto',
  expressiveBoost = 1.0,
  isSpeaking,
  elapsedInLine,
  audioFrames,
  width,
  height,
  fallbackSrc,
  bustFraction = 0.41,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<StageHandle | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'fallback'>('loading');

  const dpr = 2;
  const pixelW = Math.round(width * dpr);
  const pixelH = Math.round(height * dpr);

  const drawParamsRef = useRef({
    frame,
    fps,
    speakerRole,
    emotion,
    gesture,
    expressiveBoost,
    isSpeaking,
    elapsedInLine,
    audioFrames,
  });
  drawParamsRef.current = {
    frame,
    fps,
    speakerRole,
    emotion,
    gesture,
    expressiveBoost,
    isSpeaking,
    elapsedInLine,
    audioFrames,
  };

  useEffect(() => {
    let cancelled = false;
    let resolved = false;
    let createdStage: StageHandle | null = null;
    const renderHandle = delayRender(`Live2DAvatar-${speakerRole}`);

    const finishDelay = () => {
      if (!resolved) {
        resolved = true;
        continueRender(renderHandle);
      }
    };

    (async () => {
      const manifest = await loadManifest();
      const modelRelPath = manifest?.models?.[speakerRole];
      if (!manifest?.sdkReady || !modelRelPath) {
        if (!cancelled) setStatus('fallback');
        finishDelay();
        return;
      }

      const [F, bundle] = await Promise.all([loadCubismRuntime(), loadModelBundle(modelRelPath)]);
      if (cancelled || !F || !bundle || !canvasRef.current) {
        if (!cancelled) setStatus('fallback');
        finishDelay();
        return;
      }

      const canvas = canvasRef.current;
      canvas.width = pixelW;
      canvas.height = pixelH;
      const glOpts: WebGLContextAttributes = {
        alpha: true,
        premultipliedAlpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
      };
      const gl = canvas.getContext('webgl2', glOpts) || canvas.getContext('webgl', glOpts);
      if (!gl) {
        if (!cancelled) setStatus('fallback');
        finishDelay();
        return;
      }

      const user = new F.CubismUserModel();
      user.loadModel(bundle.mocBuffer.slice(0), false);
      const model = user.getModel();
      if (!model) {
        if (!cancelled) setStatus('fallback');
        finishDelay();
        return;
      }
      if (bundle.physicsBuffer) {
        user.loadPhysics(bundle.physicsBuffer.slice(0), bundle.physicsBuffer.byteLength);
      }
      if (bundle.poseBuffer) {
        user.loadPose(bundle.poseBuffer.slice(0), bundle.poseBuffer.byteLength);
      }

      user.createRenderer(pixelW, pixelH);
      const renderer = user.getRenderer();
      if (!renderer) {
        if (!cancelled) setStatus('fallback');
        finishDelay();
        return;
      }
      renderer.startUp(gl);
      renderer.setIsPremultipliedAlpha(true);
      renderer.setIsCulling(true);
      const enableHighPrecisionMask = renderer.useHighPrecisionMask.bind(renderer);
      enableHighPrecisionMask(true);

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
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      shaderLoadQueue = loadTask.catch(() => {});
      await loadTask;

      if (cancelled) {
        user.release?.();
        finishDelay();
        return;
      }

      // Compute bust-up camera framing from canvasinfo
      const ci = model.getModel().canvasinfo;
      const x0 = -ci.CanvasOriginX / ci.PixelsPerUnit;
      const y1 = ci.CanvasOriginY / ci.PixelsPerUnit;
      const fullW = ci.CanvasWidth / ci.PixelsPerUnit;
      const fullH = ci.CanvasHeight / ci.PixelsPerUnit;
      const boxTop = y1 - fullH * 0.015;
      const boxBot = y1 - fullH * bustFraction;
      const boxH = boxTop - boxBot;
      const boxW = fullW * 0.62;
      const scale = Math.min(pixelW / (boxW * 1.06), pixelH / (boxH * 1.04));
      const view = {
        x: x0 + fullW / 2,
        y: (boxTop + boxBot) / 2,
        scale,
      };

      createdStage = {
        F,
        gl,
        user,
        model,
        renderer,
        expressions: bundle.expressions,
        motions: bundle.motions,
        view,
        canvasWidth: pixelW,
        canvasHeight: pixelH,
      };
      stageRef.current = createdStage;
      // Draw the initial frame synchronously before continueRender so frame 0 is never blank
      renderStageFrame(createdStage, drawParamsRef.current);
      setStatus('ready');
      finishDelay();
    })().catch(() => {
      if (!cancelled) setStatus('fallback');
      finishDelay();
    });

    return () => {
      cancelled = true;
      finishDelay();
      if (createdStage) {
        stageRef.current = null;
        createdStage.user.release?.();
      }
    };
  }, [speakerRole, pixelW, pixelH, bustFraction]);

  useEffect(() => {
    const stage = stageRef.current;
    if (status !== 'ready' || !stage) return;
    renderStageFrame(stage, {
      frame,
      fps,
      speakerRole,
      emotion,
      gesture,
      expressiveBoost,
      isSpeaking,
      elapsedInLine,
      audioFrames,
    });
  }, [
    status,
    frame,
    fps,
    speakerRole,
    emotion,
    gesture,
    expressiveBoost,
    isSpeaking,
    elapsedInLine,
    audioFrames,
  ]);

  if (status === 'fallback') {
    return (
      <Img
        src={fallbackSrc}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          objectPosition: 'bottom',
        }}
      />
    );
  }

  const tSec = frame / Math.max(1, fps);
  const swayPhase = speakerRole === 'lead' ? 0 : 1.7;
  const swayAmp = (isSpeaking ? 1 : 0.45) * Math.min(1.35, expressiveBoost);
  const cssSwayX = Math.sin(tSec * (isSpeaking ? 1.55 : 1.02) + swayPhase) * 3.8 * swayAmp;
  const cssSwayRot =
    Math.sin(tSec * (isSpeaking ? 1.55 : 1.02) + swayPhase - 0.25) * 0.95 * swayAmp;
  const cssBounceY = isSpeaking ? -Math.abs(Math.sin(tSec * 2.1 + swayPhase)) * 2.4 * swayAmp : 0;

  return (
    <canvas
      key={`${speakerRole}-${pixelW}-${pixelH}-${bustFraction}`}
      ref={canvasRef}
      width={pixelW}
      height={pixelH}
      style={{
        width: '100%',
        height: '100%',
        display: 'block',
        transform: `translate3d(${cssSwayX.toFixed(2)}px, ${cssBounceY.toFixed(2)}px, 0) rotate(${cssSwayRot.toFixed(2)}deg)`,
        transformOrigin: 'bottom center',
      }}
    />
  );
};
