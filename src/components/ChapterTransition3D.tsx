import type React from 'react';
import {useLayoutEffect, useRef, useState} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';

export type ChapterTransition3DProps = {
  width: number;
  height: number;
  accentHex?: string;
  secondaryHex?: string;
  durationFrames?: number;
};

type TransitionEngine = {
  renderAt: (frame: number) => void;
  dispose: () => void;
};

function createTransitionEngine(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  fps: number,
  accentHex: string,
  secondaryHex: string,
  durationFrames: number,
): TransitionEngine {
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
  renderer.toneMappingExposure = 1.35;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const baseFov = 46;
  const camera = new THREE.PerspectiveCamera(baseFov, width / height, 0.1, 60);
  camera.position.set(0, 0, 6.2);
  camera.lookAt(0, 0, 0);

  const primary = new THREE.Color(accentHex);
  const secondary = new THREE.Color(secondaryHex);

  const keyLight = new THREE.DirectionalLight(0xffffff, 3.0);
  keyLight.position.set(2, 4, 6);
  scene.add(keyLight);

  const neonLight = new THREE.PointLight(primary, 8.0, 20);
  neonLight.position.set(0, 0, 3.5);
  scene.add(neonLight);

  // 1. 3D Tunnel Speed-Gate Frames (3 rectangular beveled neon frames rushing past camera)
  const gateGroup = new THREE.Group();
  scene.add(gateGroup);
  const gates: Array<{mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; zStart: number}> = [];
  const aspect = width / height;
  for (let i = 0; i < 3; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i === 1 ? 0xffffff : i === 0 ? primary : secondary,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const geo = new THREE.TorusGeometry(1.55, 0.045, 8, 4);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.z = Math.PI / 4;
    mesh.scale.set(aspect > 1 ? 1.45 : 0.85, aspect > 1 ? 0.85 : 1.35, 1);
    gateGroup.add(mesh);
    gates.push({mesh, mat, zStart: -4.5 - i * 2.2});
  }

  // 2. Diagonal High-Velocity 3D Neon Energy Slashes sweeping across screen
  const SLASH_COUNT = 14;
  const slashGeo = new THREE.BoxGeometry(4.2, 0.09, 0.09);
  const slashes: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    y: number;
    z: number;
    speed: number;
    delay: number;
  }> = [];
  for (let i = 0; i < SLASH_COUNT; i++) {
    const col = i % 3 === 0 ? 0xffffff : i % 2 === 0 ? primary : secondary;
    const mat = new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(slashGeo, mat);
    const y = (i / (SLASH_COUNT - 1) - 0.5) * 4.6;
    const z = -1.2 + (i % 4) * 0.65;
    scene.add(mesh);
    slashes.push({mesh, mat, y, z, speed: 1.0 + (i % 4) * 0.25, delay: (i % 3) * 0.04});
  }

  // 3. 24 Prism Speed Shards zipping past in Z-depth
  const SHARD_COUNT = 24;
  const shardGeo = new THREE.OctahedronGeometry(0.14, 0);
  const shards: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshStandardMaterial;
    x: number;
    y: number;
    z0: number;
    rx: number;
  }> = [];
  for (let i = 0; i < SHARD_COUNT; i++) {
    const col = i % 3 === 0 ? 0xffffff : i % 2 === 0 ? primary : secondary;
    const mat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 1.8,
      metalness: 0.85,
      roughness: 0.12,
      transparent: true,
      opacity: 0.95,
    });
    const mesh = new THREE.Mesh(shardGeo, mat);
    const angle = (i / SHARD_COUNT) * Math.PI * 2;
    const rad = 1.6 + (i % 4) * 0.75;
    scene.add(mesh);
    shards.push({
      mesh,
      mat,
      x: Math.cos(angle) * rad * (aspect > 1 ? 1.35 : 0.85),
      y: Math.sin(angle) * rad * (aspect > 1 ? 0.85 : 1.25),
      z0: -5.5 + (i % 5) * 1.1,
      rx: 3.5 + (i % 5) * 0.9,
    });
  }

  const renderAt = (frame: number) => {
    const u = Math.max(0, Math.min(1, frame / Math.max(1, durationFrames - 1)));
    const t = frame / Math.max(1, fps);
    // Sharp punch envelope: peaks fast around u=0.25, fades cleanly to 0 at u=1
    const env = Math.sin(u ** 0.72 * Math.PI);

    // Camera FOV warp & subtle roll punch
    camera.fov = baseFov + env * 14.0;
    camera.rotation.z = (1 - u) * env * 0.045;
    camera.updateProjectionMatrix();

    // Rush tunnel gates past the camera
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      const z = g.zStart + u * 12.8;
      g.mesh.position.set(0, 0, z);
      g.mesh.rotation.z = Math.PI / 4 + u * (i % 2 === 0 ? 0.35 : -0.35);
      const vis = z < 5.2 ? env * 0.92 : 0;
      g.mat.opacity = Math.max(0, vis);
    }

    // Diagonal speed slashes sweeping left-to-right
    for (const sl of slashes) {
      const su = Math.max(0, Math.min(1, (u - sl.delay) / Math.max(0.1, 1 - sl.delay)));
      const x = -7.5 + su * 15.0 * sl.speed;
      sl.mesh.position.set(x, sl.y, sl.z);
      sl.mesh.rotation.set(0, 0, -0.18);
      sl.mesh.scale.set(0.6 + env * 1.2, 1, 1);
      sl.mat.opacity = Math.max(0, Math.sin(su * Math.PI) * 0.92);
    }

    // Z-depth shards flying outward past camera (with near-lens culling)
    for (const sh of shards) {
      const z = sh.z0 + u * 11.5;
      const spread = 1 + u * 0.65;
      sh.mesh.position.set(sh.x * spread, sh.y * spread, z);
      sh.mesh.rotation.set(t * sh.rx, t * sh.rx * 0.8, 0);
      const tooClose = z > 4.2;
      sh.mesh.scale.setScalar(tooClose ? 0.0001 : 0.7 + env * 0.7);
      sh.mat.opacity = tooClose ? 0 : env * 0.95;
    }

    renderer.render(scene, camera);
  };

  const dispose = () => {
    renderer.dispose();
  };

  return {renderAt, dispose};
}

export const ChapterTransition3D: React.FC<ChapterTransition3DProps> = ({
  width,
  height,
  accentHex = '#38BDF8',
  secondaryHex = '#F59E0B',
  durationFrames = 18,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<TransitionEngine | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const active = frame >= 0 && frame < durationFrames;

  useLayoutEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      engineRef.current = createTransitionEngine(
        canvas,
        width,
        height,
        fps,
        accentHex,
        secondaryHex,
        durationFrames,
      );
    } catch {
      setWebglFailed(true);
    }
    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, [active, width, height, fps, accentHex, secondaryHex, durationFrames]);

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
        zIndex: 60,
      }}
    />
  );
};
