import type React from 'react';
import {useLayoutEffect, useRef, useState} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type {ToolVideoProps} from '../types';

export type Opener3DStageProps = {
  durationInFrames: number;
  silenceStart: number;
  dropFrame: number;
  themePreset?: ToolVideoProps['meta']['themePreset'];
  aspect?: 'landscape' | 'shorts';
};

type ThemeColors = {
  primary: number;
  secondary: number;
  accent: number;
};

const resolve3DPalette = (preset?: ToolVideoProps['meta']['themePreset']): ThemeColors => {
  if (preset === 'code-emerald') {
    return {primary: 0x10b981, secondary: 0x38bdf8, accent: 0xffd60a};
  }
  if (preset === 'creative-violet') {
    return {primary: 0xa855f7, secondary: 0x38bdf8, accent: 0xffd60a};
  }
  return {primary: 0x38bdf8, secondary: 0x34d399, accent: 0xffd60a};
};

const smoothstep = (edge0: number, edge1: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

type SceneHandle = {
  renderAt: (frame: number) => void;
  dispose: () => void;
};

function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0a1120);

  const addSoftbox = (
    w: number,
    h: number,
    color: number,
    intensity: number,
    pos: [number, number, number],
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(...pos);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
  };

  // Overhead TV studio ceiling softboxes + warm golden key + cool cyan fill
  addSoftbox(16, 2.2, 0xffffff, 2.5, [0, 9.5, 2]);
  addSoftbox(12, 2.0, 0xffd60a, 2.0, [-8, 4, 4]);
  addSoftbox(10, 6.0, 0x38bdf8, 1.8, [9, 3, 2]);
  addSoftbox(14, 3.0, 0x1e293b, 0.9, [0, -7, 0]);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

function createOpener3DEngine(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  fps: number,
  durationInFrames: number,
  silenceStart: number,
  dropFrame: number,
  themePreset: ToolVideoProps['meta']['themePreset'],
  aspect: 'landscape' | 'shorts',
): SceneHandle {
  const palette = resolve3DPalette(themePreset);
  const isShorts = aspect === 'shorts';

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false,
    preserveDrawingBuffer: true,
  });
  renderer.setSize(width, height, false);
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const bgNg = new THREE.Color(0x160b12);
  const bgOk = new THREE.Color(0x0b1222);
  scene.background = bgNg.clone();
  const fog = new THREE.FogExp2(0x160b12, isShorts ? 0.028 : 0.032);
  scene.fog = fog;

  const camera = new THREE.PerspectiveCamera(isShorts ? 42 : 35, width / height, 0.1, 120);
  const envTex = createStudioEnvironment(renderer);
  scene.environment = envTex;

  // TV Broadcast Studio Lighting Rig
  scene.add(new THREE.AmbientLight(0xdbeafe, 0.55));

  const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
  keyLight.position.set(5, 9, 7);
  scene.add(keyLight);

  const moodLight = new THREE.PointLight(0xfb7185, 9.0, 26);
  moodLight.position.set(2.5, 2.4, 4.5);
  scene.add(moodLight);

  const accentLight = new THREE.PointLight(palette.accent, 6.0, 24);
  accentLight.position.set(-4.5, 3.2, 3.5);
  scene.add(accentLight);

  // Studio Centerpiece Offset (right-center on 16:9 so left headline breathes cleanly)
  const studioGroup = new THREE.Group();
  studioGroup.position.set(isShorts ? 0 : 1.75, isShorts ? 0.35 : 0.15, 0);
  scene.add(studioGroup);

  // 1. Glossy Dark TV Studio Floor with Architectural Concentric Broadcast Rings
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x0b1120,
    metalness: 0.78,
    roughness: 0.16,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(42, 42), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.35;
  scene.add(floor);

  const floorRingMats: THREE.MeshBasicMaterial[] = [];
  for (let i = 0; i < 3; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i === 0 ? 0xfb7185 : palette.primary,
      transparent: true,
      opacity: 0.35 - i * 0.08,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.2 + i * 1.4, 2.25 + i * 1.4, 96), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(isShorts ? 0 : 1.75, -2.33, 0);
    scene.add(ring);
    floorRingMats.push(mat);
  }

  // 2. Curved TV Studio Backdrop Light-Columns (6 vertical architectural glass pillars)
  const pillarMats: THREE.MeshStandardMaterial[] = [];
  const pillarTrimMats: THREE.MeshBasicMaterial[] = [];
  const PILLAR_COUNT = 6;
  for (let i = 0; i < PILLAR_COUNT; i++) {
    const angle = -0.95 + (i / (PILLAR_COUNT - 1)) * 1.9;
    const radius = 5.4;
    const x = Math.sin(angle) * radius;
    const z = -Math.cos(angle) * radius + 1.2;

    const pGroup = new THREE.Group();
    pGroup.position.set(x, 0.2, z);
    pGroup.lookAt(0, 0.2, 2.5);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x162238,
      metalness: 0.7,
      roughness: 0.22,
    });
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 5.4, 0.16), bodyMat);
    pGroup.add(pillar);
    pillarMats.push(bodyMat);

    const trimMat = new THREE.MeshBasicMaterial({
      color: 0xfb7185,
      transparent: true,
      opacity: 0.85,
    });
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 5.2, 0.18), trimMat);
    trim.position.set(0.42, 0, 0.02);
    pGroup.add(trim);
    pillarTrimMats.push(trimMat);

    studioGroup.add(pGroup);
  }

  // 3. Hero Broadcast Studio Sculpture: Brushed-Titanium Architectural Monolith + Floating Glass Frames
  const heroGroup = new THREE.Group();
  studioGroup.add(heroGroup);

  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.92,
    roughness: 0.12,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.35,
  });
  const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(1.05, 0), coreMat);
  coreMesh.scale.set(1.0, 1.32, 1.0);
  heroGroup.add(coreMesh);

  // Two sleek horizontal brushed-gold / titanium broadcast orbit bands
  const band1Mat = new THREE.MeshStandardMaterial({
    color: 0xffd60a,
    emissive: 0xffd60a,
    emissiveIntensity: 0.35,
    metalness: 0.88,
    roughness: 0.16,
  });
  const band1 = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.045, 16, 96), band1Mat);
  band1.rotation.x = Math.PI * 0.38;
  heroGroup.add(band1);

  const band2Mat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.3,
    metalness: 0.88,
    roughness: 0.18,
  });
  const band2 = new THREE.Mesh(new THREE.TorusGeometry(2.18, 0.032, 16, 96), band2Mat);
  band2.rotation.x = Math.PI * 0.56;
  band2.rotation.y = 0.35;
  heroGroup.add(band2);

  // 4. Sweeping TV Broadcast Glass Ribbon Arcs (subtle studio polish)
  const glassArcMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    metalness: 0.15,
    roughness: 0.08,
    transmission: 0.65,
    thickness: 0.4,
    transparent: true,
    opacity: 0.55,
  });
  const glassArc = new THREE.Mesh(
    new THREE.CylinderGeometry(2.65, 2.65, 0.42, 64, 1, true, 0, Math.PI * 0.65),
    glassArcMat,
  );
  glassArc.rotation.z = 0.18;
  heroGroup.add(glassArc);

  // Restrained commercial broadcast bloom (crisp sheen, never blinding AI neon)
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.24, 0.4, 0.82);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  const ngColor = new THREE.Color(0xfb7185);
  const chargeColor = new THREE.Color(0xffd60a);
  const okPrimary = new THREE.Color(palette.primary);
  const okAccent = new THREE.Color(palette.accent);
  const tmpColor = new THREE.Color();

  const renderAt = (frame: number) => {
    const t = frame / Math.max(1, fps);
    const totalProgress = frame / Math.max(1, durationInFrames - 1);

    const chargeMix = smoothstep(silenceStart - 4, dropFrame, frame);
    const okMix = smoothstep(dropFrame - 2, dropFrame + 16, frame);
    const impactPulse =
      frame >= dropFrame && frame < dropFrame + 24
        ? Math.sin(((frame - dropFrame) / 24) * Math.PI)
        : 0;

    // Smooth TV studio lighting shift: crimson alert (NG) -> golden charge -> deep navy broadcast (OK)
    scene.background = bgNg.clone().lerp(bgOk, okMix);
    fog.color.copy(scene.background as THREE.Color);

    tmpColor.copy(ngColor).lerp(chargeColor, chargeMix).lerp(okAccent, okMix);
    moodLight.color.copy(tmpColor);
    moodLight.intensity = 8.5 + impactPulse * 6.5;

    coreMat.emissive.copy(ngColor).lerp(okPrimary, okMix);
    coreMat.emissiveIntensity = 0.25 + impactPulse * 0.65;

    for (let i = 0; i < pillarTrimMats.length; i++) {
      const col = i % 2 === 0 ? tmpColor : okPrimary;
      pillarTrimMats[i].color.copy(ngColor).lerp(col, okMix);
      pillarTrimMats[i].opacity = 0.65 + impactPulse * 0.35;
    }

    for (let i = 0; i < floorRingMats.length; i++) {
      floorRingMats[i].color.copy(ngColor).lerp(i === 0 ? okAccent : okPrimary, okMix);
      floorRingMats[i].opacity = 0.32 - i * 0.08 + impactPulse * 0.22;
    }

    // Smooth TV jib/crane camera choreography (professional steady glide, no jittery gamer shake)
    const camX = (isShorts ? 0 : -0.8) + Math.sin(totalProgress * Math.PI * 0.9) * 1.15;
    const camY = 1.15 - okMix * 0.25 + Math.sin(t * 0.45) * 0.08;
    const camZ = (isShorts ? 8.8 : 7.8) - chargeMix * 0.75 + okMix * 0.45;
    camera.position.set(camX, camY, camZ);
    camera.lookAt(isShorts ? 0 : 0.75, 0.1, 0);

    // Dignified broadcast centerpiece rotation
    coreMesh.rotation.y = t * 0.55 + okMix * 0.8;
    coreMesh.position.y = Math.sin(t * 1.2) * 0.1;
    band1.rotation.z = t * 0.42;
    band1.rotation.y = t * 0.28 + okMix * 0.6;
    band2.rotation.z = -t * 0.35;
    band2.rotation.x = Math.PI * 0.56 + Math.sin(t * 0.7) * 0.12;
    glassArc.rotation.y = -t * 0.38;

    bloomPass.strength = 0.22 + impactPulse * 0.18;

    composer.render();
  };

  const dispose = () => {
    envTex.dispose();
    composer.dispose();
    renderer.dispose();
  };

  return {renderAt, dispose};
}

export const Opener3DStage: React.FC<Opener3DStageProps> = ({
  durationInFrames,
  silenceStart,
  dropFrame,
  themePreset = 'studio-amber',
  aspect = 'landscape',
}) => {
  const frame = useCurrentFrame();
  const {width, height, fps} = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SceneHandle | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      engineRef.current = createOpener3DEngine(
        canvas,
        width,
        height,
        fps,
        durationInFrames,
        silenceStart,
        dropFrame,
        themePreset,
        aspect,
      );
    } catch {
      setWebglFailed(true);
    }
    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, [width, height, fps, durationInFrames, silenceStart, dropFrame, themePreset, aspect]);

  useLayoutEffect(() => {
    if (engineRef.current) {
      engineRef.current.renderAt(frame);
    }
  }, [frame]);

  if (webglFailed) return null;

  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        style={{width: '100%', height: '100%', display: 'block'}}
      />
    </AbsoluteFill>
  );
};
