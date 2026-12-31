import type React from 'react';
import {useLayoutEffect, useRef, useState} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {THEME} from '../theme';
import type {AudioWave3DSpec} from '../types';

export type AudioWave3DStageProps = {
  spec: AudioWave3DSpec;
  activeLineIndex?: number;
  lineProgress?: number;
  startFrame?: number;
  compact?: boolean;
};

const DEFAULT_STAGES = [
  {
    id: 'text',
    step: '01',
    label: 'テキスト正規化',
    sublabel: 'JP TEXT · TAGS · PHONEME',
    accent: '#38BDF8',
  },
  {
    id: 'dit',
    step: '02',
    label: 'CPU SIMD 推論',
    sublabel: 'RF-DiT INT8 · AVX-512 / SME2',
    accent: '#F59E0B',
  },
  {
    id: 'codec',
    step: '03',
    label: 'DACVAE デコード',
    sublabel: '48kHz WAVEFORM SYNTH',
    accent: '#34D399',
  },
  {
    id: 'output',
    step: '04',
    label: '音声 & API 出力',
    sublabel: 'MP3/OPUS/WAV · OPENAI SSE',
    accent: '#A78BFA',
  },
] as const;

type EngineHandle = {
  renderAt: (frame: number, stageIndex: number) => void;
  dispose: () => void;
};

function createStudioEnv(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x040712);

  const addPanel = (
    w: number,
    h: number,
    color: number,
    intensity: number,
    pos: [number, number, number],
  ) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(intensity),
        side: THREE.DoubleSide,
      }),
    );
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    envScene.add(m);
  };

  addPanel(14, 2.2, 0xffffff, 2.5, [0, 9, 3]);
  addPanel(8, 10, 0x38bdf8, 2.0, [-9, 2.5, 3]);
  addPanel(8, 10, 0xa78bfa, 1.8, [9, 3, -2]);
  addPanel(12, 2.4, 0xf59e0b, 1.7, [0, 1.5, -9]);
  addPanel(16, 16, 0x0f172a, 0.7, [0, -8, 0]);

  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  return rt.texture;
}

function createAudioWaveEngine(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  fps: number,
  compact: boolean,
  stageAccents: string[],
): EngineHandle {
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
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050914);
  scene.fog = new THREE.FogExp2(0x050914, 0.044);

  const camera = new THREE.PerspectiveCamera(compact ? 42 : 34, width / height, 0.1, 80);
  const envTex = createStudioEnv(renderer);
  scene.environment = envTex;

  // 3-point studio lighting
  const keyLight = new THREE.DirectionalLight(0xf0f9ff, 2.2);
  keyLight.position.set(5, 8.5, 6);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(0x38bdf8, 4.5, 22);
  rimLight.position.set(-5.5, 2.8, -3.5);
  scene.add(rimLight);

  const accentLight = new THREE.PointLight(0xf59e0b, 4.0, 20);
  accentLight.position.set(5.5, 2.2, 3.0);
  scene.add(accentLight);

  const stageGroup = new THREE.Group();
  scene.add(stageGroup);

  // Machined acoustic pedestal / stage floor with subtle grid rings
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x0b1222,
    metalness: 0.78,
    roughness: 0.28,
  });
  const floorDisc = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 6.2, 0.24, 64), floorMat);
  floorDisc.position.y = -1.65;
  stageGroup.add(floorDisc);

  const ringRadii = [1.85, 3.1, 4.45];
  const floorRings: THREE.Mesh[] = [];
  for (const r of ringRadii) {
    const ringGeo = new THREE.TorusGeometry(r, 0.018, 12, 96);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.9,
      metalness: 0.85,
      roughness: 0.2,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -1.51;
    stageGroup.add(ring);
    floorRings.push(ring);
  }

  // Central RF-DiT Harmonic Core: obsidian PBR torus-knot + luminous inner icosahedron + gyro rings
  const coreGroup = new THREE.Group();
  coreGroup.position.y = 0.25;
  stageGroup.add(coreGroup);

  const outerKnotMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.94,
    roughness: 0.14,
    envMapIntensity: 1.4,
  });
  const outerKnot = new THREE.Mesh(
    new THREE.TorusKnotGeometry(0.76, 0.21, 140, 28, 2, 3),
    outerKnotMat,
  );
  coreGroup.add(outerKnot);

  const innerCoreMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.65,
    metalness: 0.2,
    roughness: 0.15,
    wireframe: false,
  });
  const innerCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 2), innerCoreMat);
  coreGroup.add(innerCore);

  const wireShellMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    wireframe: true,
    transparent: true,
    opacity: 0.26,
  });
  const wireShell = new THREE.Mesh(new THREE.IcosahedronGeometry(1.18, 2), wireShellMat);
  coreGroup.add(wireShell);

  const gyroMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.92,
    roughness: 0.18,
  });
  const gyro1 = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.026, 16, 96), gyroMat);
  const gyro2 = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.022, 16, 96), gyroMat);
  gyro2.rotation.x = Math.PI / 2.6;
  coreGroup.add(gyro1, gyro2);

  // Stage 0: Floating phonetic token shards (18 machined glass/emissive tiles on left/orbital arc)
  const tokenGroup = new THREE.Group();
  stageGroup.add(tokenGroup);
  const tokenMeshes: THREE.Mesh[] = [];
  const tokenGeo = new THREE.BoxGeometry(0.32, 0.16, 0.08);
  for (let i = 0; i < 18; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.85,
      metalness: 0.55,
      roughness: 0.22,
    });
    const m = new THREE.Mesh(tokenGeo, mat);
    tokenGroup.add(m);
    tokenMeshes.push(m);
  }

  // Stage 1: 16-lane CPU SIMD execution array (2 rows x 8 bars)
  const simdGroup = new THREE.Group();
  stageGroup.add(simdGroup);
  const simdBars: THREE.Mesh[] = [];
  const simdGeo = new THREE.BoxGeometry(0.24, 1.0, 0.24);
  for (let i = 0; i < 16; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.95,
      metalness: 0.72,
      roughness: 0.2,
    });
    const bar = new THREE.Mesh(simdGeo, mat);
    const angle = (i / 16) * Math.PI * 2;
    const radius = 2.45;
    bar.position.set(Math.cos(angle) * radius, -0.95, Math.sin(angle) * radius);
    bar.rotation.y = -angle;
    simdGroup.add(bar);
    simdBars.push(bar);
  }

  // Stage 2 & 3: 48 radial acoustic spectrum pillars + 3 volumetric 3D waveform ribbons
  const spectrumGroup = new THREE.Group();
  stageGroup.add(spectrumGroup);
  const spectrumBars: THREE.Mesh[] = [];
  const specGeo = new THREE.BoxGeometry(0.11, 1.0, 0.11);
  const SPECTRUM_COUNT = 48;
  for (let i = 0; i < SPECTRUM_COUNT; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.9,
      metalness: 0.65,
      roughness: 0.22,
    });
    const bar = new THREE.Mesh(specGeo, mat);
    const angle = (i / SPECTRUM_COUNT) * Math.PI * 2;
    const radius = 3.55;
    bar.position.set(Math.cos(angle) * radius, -1.0, Math.sin(angle) * radius);
    bar.rotation.y = -angle;
    spectrumGroup.add(bar);
    spectrumBars.push(bar);
  }

  // 3 sculpted 3D harmonic waveform ribbons spanning left-to-right across the stage
  const WAVE_POINTS = 72;
  const waveLines: THREE.Line[] = [];
  const waveBaseZ = [-1.05, 0, 1.05];
  const waveColors = [0x38bdf8, 0x34d399, 0xa78bfa];
  for (let r = 0; r < 3; r++) {
    const positions = new Float32Array(WAVE_POINTS * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: waveColors[r],
      transparent: true,
      opacity: r === 1 ? 0.95 : 0.72,
    });
    const line = new THREE.Line(geo, mat);
    stageGroup.add(line);
    waveLines.push(line);
  }

  // Stage 3: Output fiber pulses (12 luminous stream capsules radiating along 3 output arcs)
  const outputGroup = new THREE.Group();
  stageGroup.add(outputGroup);
  const pulseGeo = new THREE.SphereGeometry(0.085, 12, 12);
  const pulseMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xc4b5fd,
      emissive: 0xa78bfa,
      emissiveIntensity: 1.75,
      metalness: 0.2,
      roughness: 0.1,
    });
    const m = new THREE.Mesh(pulseGeo, mat);
    outputGroup.add(m);
    pulseMeshes.push(m);
  }

  // Ambient deterministic dust particles with strict near-camera culling
  const PARTICLE_COUNT = 120;
  const pGeo = new THREE.OctahedronGeometry(0.022, 0);
  const pMat = new THREE.MeshBasicMaterial({color: 0x93c5fd});
  const particles = new THREE.InstancedMesh(pGeo, pMat, PARTICLE_COUNT);
  const dummy = new THREE.Object3D();
  const pSeeds = Array.from({length: PARTICLE_COUNT}, (_, i) => {
    const a = (i * 2.39996) % (Math.PI * 2);
    const rad = 2.0 + ((i * 0.37) % 4.5);
    const y = -1.2 + ((i * 0.29) % 3.6);
    const speed = 0.14 + (i % 7) * 0.03;
    return {a, rad, y, speed};
  });
  scene.add(particles);

  // Post-processing: restrained optical bloom (per 3d-motion-evolution.md §2.3)
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(width, height), 0.38, 0.34, 0.78);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const accentColors = stageAccents.map((hex) => new THREE.Color(hex));

  const renderAt = (frame: number, stageIndex: number) => {
    const t = frame / Math.max(1, fps);
    const clampedStage = Math.max(0, Math.min(3, stageIndex));
    const activeColor = accentColors[clampedStage] ?? accentColors[0];

    // Smooth camera choreography per stage
    const camAngles = [0.22, 0.62, -0.35, 0.15];
    const camDist = compact ? 9.6 : 8.2;
    const baseAngle = camAngles[clampedStage] + Math.sin(t * 0.42) * 0.18;
    const camY = (compact ? 2.55 : 2.15) + Math.cos(t * 0.35) * 0.18;
    camera.position.set(Math.sin(baseAngle) * camDist, camY, Math.cos(baseAngle) * camDist);
    camera.lookAt(0, 0.15, 0);

    // Update lighting & floor rings to stage accent
    rimLight.color.lerp(activeColor, 1);
    accentLight.color.setHex(
      clampedStage === 1 ? 0xf59e0b : clampedStage === 2 ? 0x34d399 : 0x38bdf8,
    );
    innerCoreMat.color.copy(activeColor);
    innerCoreMat.emissive.copy(activeColor);
    innerCoreMat.emissiveIntensity = 1.35 + Math.sin(t * 4.2) * 0.35;

    for (let i = 0; i < floorRings.length; i++) {
      const m = floorRings[i].material as THREE.MeshStandardMaterial;
      m.color.copy(activeColor);
      m.emissive.copy(activeColor);
      m.emissiveIntensity = 0.65 + 0.35 * Math.sin(t * 3.0 - i * 1.1);
    }

    // Core harmonic motion
    const coreSpeed = clampedStage === 1 ? 1.15 : clampedStage === 2 ? 0.85 : 0.65;
    outerKnot.rotation.y = t * coreSpeed;
    outerKnot.rotation.x = Math.sin(t * 0.55) * 0.32;
    innerCore.rotation.y = -t * 1.4;
    innerCore.rotation.z = t * 0.9;
    const pulseScale = 1 + Math.sin(t * 5.0) * (clampedStage >= 2 ? 0.09 : 0.05);
    innerCore.scale.setScalar(pulseScale);
    wireShell.rotation.y = -t * 0.45;
    wireShell.rotation.x = t * 0.28;
    gyro1.rotation.z = t * 0.85;
    gyro1.rotation.x = Math.PI / 3 + Math.sin(t * 0.7) * 0.25;
    gyro2.rotation.y = -t * 0.72;

    // Stage 0: Phonetic token shards orbiting and feeding into core
    const tokenEmphasis = clampedStage === 0 ? 1.0 : 0.32;
    for (let i = 0; i < tokenMeshes.length; i++) {
      const m = tokenMeshes[i];
      const phase = (i / tokenMeshes.length) * Math.PI * 2 + t * 0.55;
      const rad = 2.0 + (i % 3) * 0.52;
      m.position.set(
        Math.cos(phase) * rad,
        0.25 + Math.sin(phase * 2 + t * 2.2) * 0.65,
        Math.sin(phase) * rad,
      );
      m.lookAt(0, 0.25, 0);
      m.scale.setScalar(tokenEmphasis * (0.8 + 0.25 * Math.sin(t * 3.2 + i)));
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = clampedStage === 0 ? 1.15 : 0.35;
    }

    // Stage 1: CPU SIMD parallel lane bars
    const simdEmphasis = clampedStage === 1 ? 1.0 : clampedStage > 1 ? 0.55 : 0.28;
    for (let i = 0; i < simdBars.length; i++) {
      const bar = simdBars[i];
      const wave =
        0.35 + 0.65 * Math.abs(Math.sin(t * 4.8 + i * 0.55) * Math.cos(t * 2.3 - i * 0.25));
      const h = (0.35 + wave * 1.95) * simdEmphasis;
      bar.scale.set(1, h, 1);
      bar.position.y = -1.5 + h * 0.5;
      const mat = bar.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = clampedStage === 1 ? 0.9 + wave * 0.9 : 0.32;
    }

    // Stage 2 & 3: Radial 48-bar acoustic spectrum
    const specEmphasis = clampedStage >= 2 ? 1.0 : 0.38;
    for (let i = 0; i < spectrumBars.length; i++) {
      const bar = spectrumBars[i];
      const harmonic =
        Math.sin(t * 5.2 + i * 0.38) * 0.5 +
        Math.sin(t * 8.4 - i * 0.72) * 0.3 +
        Math.cos(t * 3.1 + i * 0.19) * 0.2;
      const amp = Math.max(0.12, Math.abs(harmonic));
      const h = (0.22 + amp * 1.75) * specEmphasis;
      bar.scale.set(1, h, 1);
      bar.position.y = -1.5 + h * 0.5;
      const mat = bar.material as THREE.MeshStandardMaterial;
      if (clampedStage === 3) {
        mat.color.setHex(0xa78bfa);
        mat.emissive.setHex(0x8b5cf6);
      } else {
        mat.color.setHex(0x34d399);
        mat.emissive.setHex(0x10b981);
      }
      mat.emissiveIntensity = clampedStage >= 2 ? 0.7 + amp * 1.0 : 0.25;
    }

    // 3D volumetric waveform ribbons
    const waveGain =
      clampedStage === 2 ? 1.05 : clampedStage === 3 ? 0.92 : clampedStage === 1 ? 0.52 : 0.3;
    for (let r = 0; r < waveLines.length; r++) {
      const line = waveLines[r];
      const posAttr = line.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < WAVE_POINTS; i++) {
        const u = i / (WAVE_POINTS - 1);
        const x = (u - 0.5) * 9.2;
        const envelope = Math.sin(u * Math.PI);
        const y =
          0.25 +
          envelope *
            waveGain *
            (Math.sin(u * 14.0 - t * (5.2 + r * 0.8)) * 0.55 +
              Math.sin(u * 27.0 + t * 7.6 + r * 1.7) * 0.26);
        const z = waveBaseZ[r] + Math.cos(u * 9.0 - t * 2.8 + r) * 0.22;
        posAttr.setXYZ(i, x, y, z);
      }
      posAttr.needsUpdate = true;
    }

    // Stage 3: Output fiber stream packets radiating outward along 3 arcs
    const outActive = clampedStage === 3;
    for (let i = 0; i < pulseMeshes.length; i++) {
      const m = pulseMeshes[i];
      const lane = i % 3;
      const prog = (t * 0.72 + Math.floor(i / 3) * 0.25) % 1.0;
      const laneAngle = (lane - 1) * 0.62;
      const dist = 1.15 + prog * 3.8;
      m.position.set(
        Math.cos(laneAngle) * dist,
        0.25 + Math.sin(prog * Math.PI) * 0.65 - 0.2,
        Math.sin(laneAngle) * dist,
      );
      const s = outActive ? Math.sin(prog * Math.PI) * 1.15 : 0.001;
      m.scale.setScalar(Math.max(0.001, s));
    }

    // Ambient particles with near-camera culling (camDistSq < 6.5 -> scale 0)
    const camPos = camera.position;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const s = pSeeds[i];
      const ang = s.a + t * s.speed;
      const px = Math.cos(ang) * s.rad;
      const py = s.y + Math.sin(t * 0.9 + i) * 0.16;
      const pz = Math.sin(ang) * s.rad;
      const dx = px - camPos.x;
      const dy = py - camPos.y;
      const dz = pz - camPos.z;
      const distSq = dx * dx + dy * dy + dz * dz;
      dummy.position.set(px, py, pz);
      dummy.rotation.set(t + i, t * 0.7, 0);
      dummy.scale.setScalar(distSq < 6.5 ? 0 : 1);
      dummy.updateMatrix();
      particles.setMatrixAt(i, dummy.matrix);
    }
    particles.instanceMatrix.needsUpdate = true;

    composer.render();
  };

  const dispose = () => {
    composer.dispose();
    envTex.dispose();
    renderer.dispose();
  };

  return {renderAt, dispose};
}

export const AudioWave3DStage: React.FC<AudioWave3DStageProps> = ({
  spec,
  activeLineIndex = 0,
  lineProgress,
  startFrame = 0,
  compact = false,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<EngineHandle | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const stages = spec.stages && spec.stages.length === 4 ? spec.stages : [...DEFAULT_STAGES];
  const stageIndex =
    spec.stageByLine && spec.stageByLine.length > 0
      ? (spec.stageByLine[Math.min(activeLineIndex, spec.stageByLine.length - 1)] ?? 0)
      : Math.min(3, Math.floor(Math.max(0, frame - startFrame) / Math.max(1, fps * 4)));
  const activeStage = stages[Math.max(0, Math.min(3, stageIndex))] ?? stages[0];

  const renderW = compact ? 940 : 1660;
  const renderH = compact ? 520 : 540;

  const stageAccentsKey = stages.map((s) => s.accent).join(',');

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const engine = createAudioWaveEngine(
        canvas,
        renderW,
        renderH,
        fps,
        compact,
        stageAccentsKey.split(','),
      );
      engineRef.current = engine;
    } catch {
      setWebglFailed(true);
    }
    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, [renderW, renderH, fps, compact, stageAccentsKey]);

  useLayoutEffect(() => {
    if (engineRef.current) {
      engineRef.current.renderAt(Math.max(0, frame - startFrame), stageIndex);
    }
  }, [frame, startFrame, stageIndex]);

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: compact ? 520 : 540,
        borderRadius: 20,
        overflow: 'hidden',
        border: `1.5px solid ${activeStage.accent}66`,
        backgroundColor: '#050914',
        boxShadow: '0 20px 60px rgba(0, 0, 0, 0.55)',
      }}
    >
      {!webglFailed ? (
        <canvas
          ref={canvasRef}
          width={renderW}
          height={renderH}
          style={{width: '100%', height: '100%', display: 'block'}}
        />
      ) : (
        <div
          style={{
            width: '100%',
            height: '100%',
            background:
              'radial-gradient(circle at 50% 45%, rgba(56,189,248,0.22), rgba(5,9,20,0.98) 70%)',
          }}
        />
      )}

      {/* Top HUD bar */}
      <div
        style={{
          position: 'absolute',
          top: 16,
          left: 18,
          right: 18,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: compact ? '6px 14px' : '8px 16px',
            borderRadius: 999,
            backgroundColor: 'rgba(5, 9, 20, 0.78)',
            border: `1px solid ${activeStage.accent}66`,
            backdropFilter: 'blur(8px)',
          }}
        >
          <span
            style={{
              width: 9,
              height: 9,
              borderRadius: '50%',
              backgroundColor: activeStage.accent,
              boxShadow: `0 0 12px ${activeStage.accent}`,
            }}
          />
          <span
            style={{
              fontSize: compact ? 15 : 17,
              fontWeight: 800,
              color: THEME.textPrimary,
              letterSpacing: '0.02em',
            }}
          >
            {spec.title ?? '3D CPU 音声合成パイプライン'}
          </span>
        </div>

        <div
          style={{
            padding: compact ? '6px 12px' : '7px 14px',
            borderRadius: 999,
            backgroundColor: 'rgba(5, 9, 20, 0.82)',
            border: '1px solid rgba(148, 163, 184, 0.28)',
            fontSize: compact ? 13 : 15,
            fontWeight: 700,
            color: activeStage.accent,
            fontFamily: 'monospace',
            letterSpacing: '0.04em',
          }}
        >
          {spec.telemetryBadge ?? 'CPU INT8 · NO GPU · 48kHz'}
        </div>
      </div>

      {/* Live ASR / Voice Transcript HUD overlay when transcriptDemo matches activeLineIndex */}
      {(() => {
        const td = spec.transcriptDemo;
        if (!td) return null;
        const activeIndices = Array.isArray(td.activeOnLineIndex)
          ? td.activeOnLineIndex
          : [td.activeOnLineIndex];
        if (!activeIndices.includes(activeLineIndex)) return null;
        const isPrimaryDemoLine = activeLineIndex === activeIndices[0];
        const progress = isPrimaryDemoLine
          ? Math.max(
              0,
              Math.min(
                1,
                lineProgress ?? Math.min(1, Math.max(0, frame - startFrame) / Math.max(1, fps * 6)),
              ),
            )
          : 1;
        const chars = Array.from(td.transcriptText);
        const visibleCount = Math.max(1, Math.round(chars.length * Math.min(1, progress * 1.08)));
        const shownText = chars.slice(0, visibleCount).join('');
        const cursorOn = visibleCount < chars.length && Math.floor(frame / 8) % 2 === 0;
        const showVariants = !isPrimaryDemoLine || progress >= 0.45;
        return (
          <div
            style={{
              position: 'absolute',
              top: compact ? 64 : 68,
              left: compact ? 16 : 28,
              right: compact ? 16 : 28,
              bottom: compact ? 96 : 104,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              gap: compact ? 10 : 12,
              padding: compact ? '14px 16px' : '18px 24px',
              borderRadius: 16,
              backgroundColor: 'rgba(5, 9, 20, 0.84)',
              border: `1.5px solid ${activeStage.accent}88`,
              boxShadow: `0 12px 36px rgba(0, 0, 0, 0.55), inset 0 0 24px ${activeStage.accent}18`,
              backdropFilter: 'blur(10px)',
              pointerEvents: 'none',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    backgroundColor: '#34D399',
                    boxShadow: '0 0 12px #34D399',
                  }}
                />
                <span
                  style={{
                    fontSize: compact ? 13 : 15,
                    fontWeight: 800,
                    color: '#34D399',
                    fontFamily: 'monospace',
                    letterSpacing: '0.04em',
                  }}
                >
                  {td.badge ?? 'LIVE ASR DEMO'}
                </span>
              </div>
              {td.inputLabel && (
                <span
                  style={{
                    fontSize: compact ? 12 : 14,
                    fontWeight: 700,
                    color: THEME.textSecondary,
                  }}
                >
                  {td.inputLabel}
                </span>
              )}
            </div>

            <div
              style={{
                padding: compact ? '12px 14px' : '16px 20px',
                borderRadius: 12,
                backgroundColor: 'rgba(15, 23, 42, 0.92)',
                border: '1px solid rgba(56, 189, 248, 0.35)',
                fontSize: compact ? 22 : 28,
                fontWeight: 800,
                color: '#F8FAFC',
                lineHeight: 1.45,
                letterSpacing: '0.01em',
                minHeight: compact ? 86 : 94,
              }}
            >
              {shownText}
              {cursorOn && (
                <span
                  style={{
                    display: 'inline-block',
                    width: 3,
                    height: compact ? 22 : 28,
                    backgroundColor: '#38BDF8',
                    marginLeft: 4,
                    verticalAlign: 'middle',
                  }}
                />
              )}
            </div>

            {td.variants && td.variants.length > 0 && showVariants && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: compact
                    ? '1fr'
                    : `repeat(${Math.min(2, td.variants.length)}, 1fr)`,
                  gap: compact ? 6 : 10,
                }}
              >
                {td.variants.map((v) => (
                  <div
                    key={v.label}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: compact ? '6px 10px' : '7px 12px',
                      borderRadius: 10,
                      backgroundColor: 'rgba(30, 41, 59, 0.8)',
                      border: '1px solid rgba(148, 163, 184, 0.25)',
                      overflow: 'hidden',
                    }}
                  >
                    <span
                      style={{
                        flexShrink: 0,
                        fontSize: compact ? 11 : 12,
                        fontWeight: 800,
                        color: '#050914',
                        backgroundColor: '#38BDF8',
                        padding: '2px 7px',
                        borderRadius: 6,
                      }}
                    >
                      {v.label}
                    </span>
                    <span
                      style={{
                        fontSize: compact ? 13 : 15,
                        fontWeight: 700,
                        color: '#E2E8F0',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {v.text}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {(td.resultBadge || td.comparisonNote) && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                {td.resultBadge && (
                  <span
                    style={{
                      fontSize: compact ? 12 : 14,
                      fontWeight: 800,
                      color: '#FBBF24',
                      fontFamily: 'monospace',
                    }}
                  >
                    {td.resultBadge}
                  </span>
                )}
                {td.comparisonNote && (
                  <span
                    style={{
                      fontSize: compact ? 12 : 14,
                      fontWeight: 700,
                      color: '#34D399',
                    }}
                  >
                    ✓ {td.comparisonNote}
                  </span>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* Bottom 4-stage synchronized indicator strip */}
      <div
        style={{
          position: 'absolute',
          bottom: 14,
          left: 16,
          right: 16,
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: compact ? 8 : 12,
          pointerEvents: 'none',
        }}
      >
        {stages.map((st, idx) => {
          const active = idx === stageIndex;
          return (
            <div
              key={st.id}
              style={{
                padding: compact ? '9px 10px' : '11px 14px',
                borderRadius: 12,
                backgroundColor: active ? 'rgba(15, 23, 42, 0.92)' : 'rgba(5, 9, 20, 0.72)',
                border: `1.5px solid ${active ? st.accent : 'rgba(148, 163, 184, 0.22)'}`,
                boxShadow: active ? `0 0 22px ${st.accent}33` : 'none',
                opacity: active ? 1 : 0.62,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  marginBottom: 3,
                }}
              >
                <span
                  style={{
                    fontSize: compact ? 11 : 12,
                    fontWeight: 800,
                    fontFamily: 'monospace',
                    color: active ? '#050914' : st.accent,
                    backgroundColor: active ? st.accent : `${st.accent}22`,
                    padding: '1px 6px',
                    borderRadius: 6,
                  }}
                >
                  {st.step}
                </span>
                <span
                  style={{
                    fontSize: compact ? 14 : 17,
                    fontWeight: 800,
                    color: THEME.textPrimary,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {st.label}
                </span>
              </div>
              <div
                style={{
                  fontSize: compact ? 10 : 12,
                  fontWeight: 600,
                  fontFamily: 'monospace',
                  color: active ? st.accent : THEME.textMuted,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {st.sublabel}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
