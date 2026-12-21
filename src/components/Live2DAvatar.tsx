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

type Model3Json = {
  FileReferences?: {
    Moc?: string;
    Textures?: string[];
    Physics?: string;
    Pose?: string;
    Expressions?: Array<{Name: string; File: string}>;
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
};

let manifestPromise: Promise<Live2DManifest | null> | null = null;
let runtimePromise: Promise<CubismFrameworkGlobal | null> | null = null;
const modelBundleCache = new Map<string, Promise<CachedModelBundle | null>>();
let pendingShaderRequests: Promise<Response>[] = [];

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

    const [mocBuffer, physicsBuffer, poseBuffer, textures, expEntries] = await Promise.all([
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
    ]);

    const expressions: Record<string, ExpressionData> = {};
    for (const entry of expEntries) {
      if (entry) expressions[entry[0]] = entry[1];
    }

    return {mocBuffer, physicsBuffer, poseBuffer, textures, expressions};
  })().catch(() => null);

  modelBundleCache.set(model3RelPath, promise);
  return promise;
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
  view: {x: number; y: number; scale: number};
  canvasWidth: number;
  canvasHeight: number;
};

export const Live2DAvatar: React.FC<{
  speakerRole: SpeakerRole;
  emotion?: CharacterEmotion;
  isSpeaking: boolean;
  elapsedInLine: number;
  audioFrames: number;
  width: number;
  height: number;
  fallbackSrc: string;
  /** Bust-up framing fraction of full body height (0.48 = head to chest/waist). */
  bustFraction?: number;
}> = ({
  speakerRole,
  emotion = 'normal',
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
  const [renderHandle] = useState(() => delayRender(`Live2DAvatar-${speakerRole}`));
  const resolvedRef = useRef(false);

  const dpr = 2;
  const pixelW = Math.round(width * dpr);
  const pixelH = Math.round(height * dpr);

  useEffect(() => {
    let cancelled = false;
    let createdStage: StageHandle | null = null;

    const finishDelay = () => {
      if (!resolvedRef.current) {
        resolvedRef.current = true;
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

      pendingShaderRequests = [];
      renderer.loadShaders(SHADER_SCHEME);
      await Promise.all(pendingShaderRequests);
      await new Promise((resolve) => setTimeout(resolve, 0));

      if (cancelled) {
        user.release?.();
        gl.getExtension('WEBGL_lose_context')?.loseContext();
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
      const boxW = fullW * 0.6;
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
        view,
        canvasWidth: pixelW,
        canvasHeight: pixelH,
      };
      stageRef.current = createdStage;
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
        createdStage.gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    };
  }, [speakerRole, pixelW, pixelH, bustFraction, renderHandle]);

  useEffect(() => {
    const stage = stageRef.current;
    if (status !== 'ready' || !stage) return;

    const {F, gl, user, model, renderer, expressions, view, canvasWidth, canvasHeight} = stage;
    const idOf = (name: string) => F.CubismFramework.getIdManager().getId(name);
    const t = frame / Math.max(1, fps);
    const phase = speakerRole === 'lead' ? 0 : 1.7;

    // 1. Reset to default pose for 100% deterministic frame rendering
    model.loadParameters();

    // 2. Apply mapped Live2D expression (.exp3.json) with smooth 6-frame fade-in
    const expName = EMOTION_TO_EXPRESSION[emotion ?? 'normal'] ?? null;
    const expData = expName ? expressions[expName] : null;
    const expFade = elapsedInLine >= 0 ? Math.min(1, Math.max(0.25, (elapsedInLine + 1) / 6)) : 1;
    if (expData?.Parameters) {
      for (const p of expData.Parameters) {
        const pid = idOf(p.Id);
        if (p.Blend === 'Add') {
          model.addParameterValueById(pid, p.Value, expFade);
        } else if (p.Blend === 'Multiply') {
          model.multiplyParameterValueById(pid, p.Value, expFade);
        } else {
          model.setParameterValueById(pid, p.Value, expFade);
        }
      }
    }

    // 3. Natural breathing + subtle speaking head/body sway (facing slightly inward)
    const inwardYaw = speakerRole === 'lead' ? 5.5 : -5.5;
    const speakAmp = isSpeaking ? 1.0 : 0.35;
    const angleX = inwardYaw + Math.sin(t * 1.45 + phase) * 5.2 * speakAmp;
    const angleY = isSpeaking
      ? Math.sin(t * 2.8 + phase) * 4.2 + 1.5
      : Math.sin(t * 0.9 + phase) * 1.6;
    const angleZ = Math.sin(t * 1.15 + phase) * (isSpeaking ? 4.0 : 1.5);
    const bodyX = inwardYaw * 0.35 + Math.sin(t * 1.05 + phase) * 2.2 * speakAmp;
    const breath = 0.5 + 0.5 * Math.sin(t * 2.1 + phase);

    model.setParameterValueById(idOf('ParamAngleX'), angleX);
    model.setParameterValueById(idOf('ParamAngleY'), angleY);
    model.setParameterValueById(idOf('ParamAngleZ'), angleZ);
    model.setParameterValueById(idOf('ParamBodyAngleX'), bodyX);
    model.setParameterValueById(idOf('ParamBreath'), breath);

    // 4. Deterministic blink (multiplies expression eye open so closed smiles stay closed)
    const blinkFactor = computeDeterministicBlink(frame, fps, speakerRole === 'lead' ? 14 : 58);
    const eyeL = idOf('ParamEyeLOpen');
    const eyeR = idOf('ParamEyeROpen');
    model.multiplyParameterValueById(eyeL, blinkFactor);
    model.multiplyParameterValueById(eyeR, blinkFactor);

    // 5. Deterministic lip-sync
    const mouthOpen = computeDeterministicMouthOpen(
      frame,
      fps,
      isSpeaking,
      elapsedInLine,
      audioFrames,
    );
    if (mouthOpen > 0) {
      const mouthId = idOf('ParamMouthOpenY');
      const currentMouth = model.getParameterValueById(mouthId);
      model.setParameterValueById(mouthId, Math.max(currentMouth, mouthOpen));
    }

    // 6. Physics & pose
    if (user._physics) {
      user._physics.initialize();
      user._physics.evaluate(model, 1 / Math.max(1, fps));
    }
    if (user._pose) {
      user._pose.updateParameters(model, 1 / Math.max(1, fps));
    }

    model.update();

    // 7. Draw to transparent WebGL canvas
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
  }, [status, frame, fps, speakerRole, emotion, isSpeaking, elapsedInLine, audioFrames]);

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

  return (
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
  );
};
