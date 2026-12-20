import type React from 'react';
import {useLayoutEffect, useRef, useState} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';

export type CutIn3DBurstProps = {
  mode: 'cutin' | 'stamp';
  tone?: 'accent' | 'ok' | 'warning' | 'surprise';
  fromLeft?: boolean;
  width: number;
  height: number;
  durationFrames: number;
  /** Optional relative frame override (defaults to useCurrentFrame()) */
  relativeFrame?: number;
};

const TONE_HEX: Record<
  NonNullable<CutIn3DBurstProps['tone']>,
  {primary: number; secondary: number; trim: number}
> = {
  accent: {primary: 0xffd60a, secondary: 0xfef08a, trim: 0x38bdf8},
  ok: {primary: 0x10b981, secondary: 0x6ee7b7, trim: 0xffd60a},
  warning: {primary: 0xf43f5e, secondary: 0xfda4af, trim: 0xffd60a},
  surprise: {primary: 0x38bdf8, secondary: 0xe0f2fe, trim: 0xffd60a},
};

type BurstEngine = {
  renderAt: (frame: number) => void;
  dispose: () => void;
};

const easeOutCubic = (x: number) => 1 - (1 - x) ** 3;

function createBurstEngine(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  _fps: number,
  mode: 'cutin' | 'stamp',
  tone: NonNullable<CutIn3DBurstProps['tone']>,
  fromLeft: boolean,
  durationFrames: number,
): BurstEngine {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setSize(width, height, false);
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);
  camera.position.set(0, 0, mode === 'stamp' ? 7.2 : 6.4);
  camera.lookAt(0, 0, 0);

  const colors = TONE_HEX[tone] ?? TONE_HEX.accent;
  const dir = fromLeft ? 1 : -1;

  scene.add(new THREE.AmbientLight(0xe2e8f0, 0.85));
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
  keyLight.position.set(dir * 3, 4, 6);
  scene.add(keyLight);

  const accentLight = new THREE.PointLight(colors.primary, 5.5, 18);
  accentLight.position.set(dir * 2.2, 0.8, 3.0);
  scene.add(accentLight);

  // 1. Sleek TV Broadcast Architectural Accent Frame (clean expanding metallic border)
  const frameMat = new THREE.MeshStandardMaterial({
    color: colors.primary,
    emissive: colors.primary,
    emissiveIntensity: 0.75,
    metalness: 0.82,
    roughness: 0.18,
    transparent: true,
    opacity: 0.9,
  });
  const ringGeo =
    mode === 'stamp'
      ? new THREE.TorusGeometry(1.15, 0.032, 12, 64)
      : new THREE.BoxGeometry(4.8, 0.055, 0.055);
  const heroAccent = new THREE.Mesh(ringGeo, frameMat);
  scene.add(heroAccent);

  // 2. Brushed Glass Specular Sweep Plates (like TV news/variety telop light sheen)
  const PLATE_COUNT = 4;
  const plates: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshStandardMaterial;
    y: number;
    z: number;
    delay: number;
  }> = [];
  for (let i = 0; i < PLATE_COUNT; i++) {
    const hex =
      i === 0 ? colors.primary : i === 1 ? 0xffffff : i === 2 ? colors.trim : colors.secondary;
    const mat = new THREE.MeshStandardMaterial({
      color: hex,
      emissive: hex,
      emissiveIntensity: 0.5,
      metalness: 0.85,
      roughness: 0.16,
      transparent: true,
      opacity: 0.82,
    });
    const w = mode === 'stamp' ? 1.8 - i * 0.25 : 2.8 - i * 0.35;
    const h = i % 2 === 0 ? 0.08 : 0.04;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), mat);
    mesh.rotation.z = -0.14 * dir;
    scene.add(mesh);
    plates.push({
      mesh,
      mat,
      y: (i - (PLATE_COUNT - 1) / 2) * (mode === 'stamp' ? 0.95 : 0.65),
      z: -0.3 + i * 0.18,
      delay: i * 0.045,
    });
  }

  const renderAt = (frame: number) => {
    const u = Math.max(0, Math.min(1, frame / Math.max(1, durationFrames - 1)));
    const fadeOut = u > 0.72 ? Math.max(0, 1 - (u - 0.72) / 0.28) : 1;
    const enter = easeOutCubic(Math.min(1, u / 0.28));

    if (mode === 'stamp') {
      const scale = 0.6 + enter * 1.25;
      heroAccent.scale.setScalar(scale);
      heroAccent.rotation.set(0.18 * (1 - enter), -0.22 * (1 - enter), 0);
      frameMat.opacity = Math.max(0, (1 - u * 0.9) * fadeOut * 0.85);
    } else {
      heroAccent.position.set(dir * (-2.6 + enter * 2.6), 0.78, 0.35);
      heroAccent.scale.set(0.4 + enter * 0.65, 1, 1);
      frameMat.opacity = Math.max(0, enter * fadeOut * 0.9);
    }

    for (const p of plates) {
      const pu = Math.max(0, Math.min(1, (u - p.delay) / Math.max(0.15, 0.65 - p.delay)));
      const eased = easeOutCubic(pu);
      const x = dir * (-4.5 + eased * 9.0);
      p.mesh.position.set(x, p.y, p.z);
      p.mesh.rotation.y = (eased - 0.5) * 0.4;
      p.mat.opacity = Math.max(0, Math.sin(pu * Math.PI) * 0.78 * fadeOut);
    }

    renderer.render(scene, camera);
  };

  const dispose = () => {
    renderer.dispose();
  };

  return {renderAt, dispose};
}

export const CutIn3DBurst: React.FC<CutIn3DBurstProps> = ({
  mode,
  tone = 'accent',
  fromLeft = true,
  width,
  height,
  durationFrames,
  relativeFrame,
}) => {
  const hookFrame = useCurrentFrame();
  const frame = relativeFrame ?? hookFrame;
  const {fps} = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BurstEngine | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const active = frame >= 0 && frame < durationFrames;

  useLayoutEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      engineRef.current = createBurstEngine(
        canvas,
        width,
        height,
        fps,
        mode,
        tone,
        fromLeft,
        durationFrames,
      );
    } catch {
      setWebglFailed(true);
    }
    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, [active, width, height, fps, mode, tone, fromLeft, durationFrames]);

  useLayoutEffect(() => {
    if (active && engineRef.current) {
      engineRef.current.renderAt(frame);
    }
  }, [active, frame]);

  if (!active || webglFailed) return null;

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
      }}
    />
  );
};
