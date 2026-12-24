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

const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);

function createTransitionEngine(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  _fps: number,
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
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const aspect = width / height;
  const camera = new THREE.PerspectiveCamera(38, aspect, 0.1, 60);
  camera.position.set(0, 0, 7.5);
  camera.lookAt(0, 0, 0);

  const primary = new THREE.Color('#FFD60A');
  const secondary = new THREE.Color(accentHex || secondaryHex || '#38BDF8');

  // Crisp TV studio three-point lighting
  const ambient = new THREE.AmbientLight(0xdbeafe, 0.9);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight(0xffffff, 2.6);
  keyLight.position.set(4, 5, 7);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(primary, 2.2);
  rimLight.position.set(-5, -2, 4);
  scene.add(rimLight);

  // 1. Overlapping Brushed-Navy Broadcast Louver Panels (Japanese TV Corner Stinger)
  const PANEL_COUNT = 5;
  const panelWidth = aspect > 1 ? 2.4 : 1.5;
  const panelHeight = aspect > 1 ? 7.2 : 9.0;
  const panelGeo = new THREE.BoxGeometry(panelWidth, panelHeight, 0.12);
  const trimGeo = new THREE.BoxGeometry(0.06, panelHeight, 0.14);

  const panels: Array<{
    group: THREE.Group;
    bodyMat: THREE.MeshStandardMaterial;
    trimMat: THREE.MeshBasicMaterial;
    delay: number;
    z: number;
  }> = [];

  for (let i = 0; i < PANEL_COUNT; i++) {
    const group = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({
      color: i % 2 === 0 ? 0x1e293b : 0x263858,
      metalness: 0.62,
      roughness: 0.22,
      transparent: true,
      opacity: 0.78,
    });
    const body = new THREE.Mesh(panelGeo, bodyMat);
    group.add(body);

    const trimColor = i === 0 || i === 2 ? primary : i === 1 ? secondary : 0xf8fafc;
    const trimMat = new THREE.MeshBasicMaterial({
      color: trimColor,
      transparent: true,
      opacity: 0.95,
    });
    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.set(panelWidth * 0.5 + 0.02, 0, 0.01);
    group.add(trim);

    group.rotation.z = -0.22;
    scene.add(group);
    panels.push({
      group,
      bodyMat,
      trimMat,
      delay: i * 0.055,
      z: -0.6 + i * 0.22,
    });
  }

  // 2. Clean Horizontal Broadcast Light-Ribbons (3 sleek sweeping studio bars)
  const ribbons: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    y: number;
    z: number;
    delay: number;
  }> = [];
  const ribbonSpecs = [
    {y: 1.55, h: 0.06, col: primary, delay: 0.02},
    {y: 0.0, h: 0.1, col: 0xffffff, delay: 0.06},
    {y: -1.55, h: 0.06, col: secondary, delay: 0.1},
  ];
  for (const spec of ribbonSpecs) {
    const mat = new THREE.MeshBasicMaterial({
      color: spec.col,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(aspect > 1 ? 6.4 : 4.2, spec.h, 0.04), mat);
    mesh.rotation.z = -0.04;
    scene.add(mesh);
    ribbons.push({mesh, mat, y: spec.y, z: 0.85, delay: spec.delay});
  }

  const renderAt = (frame: number) => {
    const u = Math.max(0, Math.min(1, frame / Math.max(1, durationFrames - 1)));
    const spanX = aspect > 1 ? 12.5 : 7.8;

    // Gentle broadcast dolly sway (restrained, professional — no dizzy FOV warp)
    camera.position.x = (u - 0.5) * 0.45;
    camera.lookAt(0, 0, 0);

    for (let i = 0; i < panels.length; i++) {
      const p = panels[i];
      const localU = Math.max(0, Math.min(1, (u - p.delay) / Math.max(0.1, 1 - p.delay * 1.4)));
      const eased = easeInOutCubic(localU);
      const x = -spanX * 0.65 + eased * spanX * 1.3;
      p.group.position.set(x, 0, p.z);
      // Clean Venetian-blind broadcast louver flip as panel passes center
      p.group.rotation.y = (eased - 0.5) * 0.65;
      const env = Math.sin(localU * Math.PI);
      p.bodyMat.opacity = Math.min(0.76, env * 1.15);
      p.trimMat.opacity = Math.min(1.0, env * 1.5);
    }

    for (const r of ribbons) {
      const ru = Math.max(0, Math.min(1, (u - r.delay) / Math.max(0.1, 1 - r.delay)));
      const eased = easeInOutCubic(ru);
      r.mesh.position.set(-spanX * 0.7 + eased * spanX * 1.4, r.y, r.z);
      r.mat.opacity = Math.sin(ru * Math.PI) * 0.88;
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
  secondaryHex = '#FFD60A',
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
      }}
    />
  );
};
