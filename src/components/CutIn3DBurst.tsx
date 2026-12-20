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
  {primary: number; secondary: number; trim: number; hot: number}
> = {
  accent: {primary: 0xffd60a, secondary: 0xfef3c7, trim: 0x38bdf8, hot: 0xfffbeb},
  ok: {primary: 0x10b981, secondary: 0xa7f3d0, trim: 0xffd60a, hot: 0xecfdf5},
  warning: {primary: 0xf43f5e, secondary: 0xfecdd3, trim: 0xffd60a, hot: 0xfff1f2},
  surprise: {primary: 0x38bdf8, secondary: 0xe0f2fe, trim: 0xffd60a, hot: 0xf0f9ff},
};

type BurstEngine = {
  renderAt: (frame: number) => void;
  dispose: () => void;
};

const easeOutCubic = (x: number) => 1 - (1 - x) ** 3;
const easeOutQuint = (x: number) => 1 - (1 - x) ** 5;

function createStudioEnvMap(renderer: THREE.WebGLRenderer, accentHex: number): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x060913);

  const softboxGeo = new THREE.PlaneGeometry(14, 4);
  const topBox = new THREE.Mesh(
    softboxGeo,
    new THREE.MeshBasicMaterial({color: 0xffffff, side: THREE.DoubleSide}),
  );
  topBox.position.set(0, 7, 2);
  topBox.rotation.x = Math.PI / 2;
  envScene.add(topBox);

  const sideStripGeo = new THREE.PlaneGeometry(12, 2.2);
  const leftStrip = new THREE.Mesh(
    sideStripGeo,
    new THREE.MeshBasicMaterial({color: accentHex, side: THREE.DoubleSide}),
  );
  leftStrip.position.set(-8, 1.5, 3);
  leftStrip.rotation.y = Math.PI / 2.2;
  envScene.add(leftStrip);

  const rightStrip = new THREE.Mesh(
    sideStripGeo,
    new THREE.MeshBasicMaterial({color: 0x93c5fd, side: THREE.DoubleSide}),
  );
  rightStrip.position.set(8, -1.2, 3);
  rightStrip.rotation.y = -Math.PI / 2.2;
  envScene.add(rightStrip);

  const rt = pmrem.fromScene(envScene, 0.04);
  softboxGeo.dispose();
  sideStripGeo.dispose();
  pmrem.dispose();
  return rt.texture;
}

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
  renderer.toneMappingExposure = 1.28;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const colors = TONE_HEX[tone] ?? TONE_HEX.accent;
  const envTex = createStudioEnvMap(renderer, colors.primary);
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 60);
  camera.position.set(0, 0, mode === 'stamp' ? 7.4 : 6.4);
  camera.lookAt(0, 0, 0);

  const dir = fromLeft ? 1 : -1;

  scene.add(new THREE.AmbientLight(0xdbeafe, 0.7));
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.8);
  keyLight.position.set(dir * 3.5, 4.2, 6.2);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(colors.trim, 1.9);
  rimLight.position.set(-dir * 4.5, -2.5, 3.0);
  scene.add(rimLight);

  const accentLight = new THREE.PointLight(colors.primary, 7.5, 20);
  accentLight.position.set(dir * 1.8, 0.6, 3.2);
  scene.add(accentLight);

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  // 1. Primary & Secondary Metallic Broadcast Rings / Rails
  const primaryMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: colors.primary,
      emissive: colors.primary,
      emissiveIntensity: 0.62,
      metalness: 0.94,
      roughness: 0.12,
      transparent: true,
      opacity: 0.92,
    }),
  );
  const chromeMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: colors.secondary,
      emissive: colors.hot,
      emissiveIntensity: 0.45,
      metalness: 0.96,
      roughness: 0.08,
      transparent: true,
      opacity: 0.85,
    }),
  );

  const primaryAccent = new THREE.Mesh(
    trackGeo(
      mode === 'stamp'
        ? new THREE.TorusGeometry(1.18, 0.042, 16, 84)
        : new THREE.BoxGeometry(5.6, 0.052, 0.065),
    ),
    primaryMetalMat,
  );
  scene.add(primaryAccent);

  const secondaryAccent = new THREE.Mesh(
    trackGeo(
      mode === 'stamp'
        ? new THREE.TorusGeometry(0.92, 0.022, 12, 72)
        : new THREE.BoxGeometry(4.8, 0.026, 0.045),
    ),
    chromeMetalMat,
  );
  scene.add(secondaryAccent);

  // 2. Anamorphic Core Lens Flare Streak (Additive Broadcast Sheen)
  const flareMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: colors.hot,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const flareBar = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(mode === 'stamp' ? 9.5 : 8.2, mode === 'stamp' ? 0.14 : 0.09)),
    flareMat,
  );
  flareBar.position.set(0, mode === 'stamp' ? 0 : 0.72, 0.55);
  scene.add(flareBar);

  // 3. Brushed Glass / Metallic Specular Prism Blades
  const PLATE_COUNT = 6;
  const plates: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshStandardMaterial;
    y: number;
    z: number;
    delay: number;
    speed: number;
  }> = [];
  for (let i = 0; i < PLATE_COUNT; i++) {
    const hex = i % 3 === 0 ? colors.primary : i % 3 === 1 ? colors.hot : colors.trim;
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: i % 3 === 1 ? 0.7 : 0.42,
        metalness: 0.9,
        roughness: 0.12,
        transparent: true,
        opacity: 0.8,
      }),
    );
    const w = mode === 'stamp' ? 2.1 - i * 0.18 : 3.2 - i * 0.28;
    const h = i % 2 === 0 ? 0.065 : 0.032;
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, 0.038)), mat);
    mesh.rotation.z = -0.16 * dir;
    scene.add(mesh);
    plates.push({
      mesh,
      mat,
      y: (i - (PLATE_COUNT - 1) / 2) * (mode === 'stamp' ? 0.68 : 0.42),
      z: -0.45 + i * 0.16,
      delay: i * 0.032,
      speed: 0.92 + (i % 3) * 0.16,
    });
  }

  // 4. Faceted Radial Crystal Shards (stamp) or Floating Studio Sparkles (cutin)
  const SHARD_COUNT = mode === 'stamp' ? 14 : 16;
  const shardGeo = trackGeo(
    mode === 'stamp'
      ? new THREE.OctahedronGeometry(0.085, 0)
      : new THREE.OctahedronGeometry(0.048, 0),
  );
  const shards: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshStandardMaterial;
    angle: number;
    radius: number;
    z: number;
    delay: number;
    phase: number;
  }> = [];
  for (let i = 0; i < SHARD_COUNT; i++) {
    const hex = i % 2 === 0 ? colors.primary : i % 3 === 0 ? colors.trim : colors.hot;
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 0.78,
        metalness: 0.95,
        roughness: 0.08,
        transparent: true,
        opacity: 0,
      }),
    );
    const mesh = new THREE.Mesh(shardGeo, mat);
    if (mode === 'stamp') {
      mesh.scale.set(0.65, 2.2, 0.65);
    }
    scene.add(mesh);
    const angle = (i / SHARD_COUNT) * Math.PI * 2 + (i % 2) * 0.14;
    shards.push({
      mesh,
      mat,
      angle,
      radius: mode === 'stamp' ? 2.1 + (i % 3) * 0.55 : 0.75 + (i % 4) * 0.35,
      z: -0.3 + ((i * 37) % 10) * 0.09,
      delay: (i % 5) * 0.02,
      phase: i * 1.17,
    });
  }

  const renderAt = (frame: number) => {
    const u = Math.max(0, Math.min(1, frame / Math.max(1, durationFrames - 1)));
    const fadeOut = u > 0.76 ? Math.max(0, 1 - (u - 0.76) / 0.24) : 1;
    const enter = easeOutQuint(Math.min(1, u / 0.24));
    const enter2 = easeOutQuint(Math.max(0, Math.min(1, (u - 0.04) / 0.24)));

    // Anamorphic flare peaks sharply right at entry / impact
    const flareEnv = frame < 2 ? frame / 2 : frame < 14 ? Math.max(0, 1 - (frame - 2) / 12) : 0;
    flareMat.opacity = flareEnv * (mode === 'stamp' ? 0.72 : 0.55) * fadeOut;
    flareBar.scale.set(0.35 + flareEnv * 0.85, 0.6 + flareEnv * 0.7, 1);

    if (mode === 'stamp') {
      const s1 = 0.52 + enter * 1.48;
      primaryAccent.scale.setScalar(s1);
      primaryAccent.rotation.set(0.24 * (1 - enter), -0.28 * (1 - enter), u * 0.35);
      primaryMetalMat.opacity = Math.max(0, (1 - u * 0.88) * fadeOut * 0.92);

      const s2 = 0.45 + enter2 * 1.62;
      secondaryAccent.scale.setScalar(s2);
      secondaryAccent.rotation.set(-0.2 * (1 - enter2), 0.32 * (1 - enter2), -u * 0.45);
      chromeMetalMat.opacity = Math.max(0, (1 - Math.max(0, u - 0.04) * 0.95) * fadeOut * 0.78);
    } else {
      primaryAccent.position.set(dir * (-2.8 + enter * 2.8), 0.76, 0.38);
      primaryAccent.scale.set(0.32 + enter * 0.72, 1, 1);
      primaryMetalMat.opacity = Math.max(0, enter * fadeOut * 0.92);

      secondaryAccent.position.set(dir * (2.6 - enter2 * 2.6), -0.74, 0.28);
      secondaryAccent.scale.set(0.28 + enter2 * 0.74, 1, 1);
      chromeMetalMat.opacity = Math.max(0, enter2 * fadeOut * 0.82);
    }

    for (const p of plates) {
      const pu = Math.max(0, Math.min(1, (u - p.delay) / Math.max(0.14, 0.6 - p.delay)));
      const eased = easeOutCubic(pu);
      const x = dir * (-4.8 + eased * 9.6 * p.speed);
      p.mesh.position.set(x, p.y, p.z);
      p.mesh.rotation.y = (eased - 0.5) * 0.52;
      p.mat.opacity = Math.max(0, Math.sin(pu * Math.PI) * 0.78 * fadeOut);
    }

    for (const s of shards) {
      if (mode === 'stamp') {
        const su = Math.max(0, Math.min(1, (u - s.delay) / 0.52));
        const eased = easeOutQuint(su);
        const r = 0.45 + eased * s.radius;
        s.mesh.position.set(Math.cos(s.angle) * r * 1.45, Math.sin(s.angle) * r * 0.85, s.z);
        s.mesh.rotation.set(s.phase + su * 2.2, s.angle, s.angle - Math.PI / 2);
        s.mat.opacity = Math.max(0, Math.sin(su * Math.PI) * 0.9 * fadeOut);
      } else {
        const xBase = dir * (-3.6 + ((s.phase * 1.7) % 7.2));
        const driftX = xBase + dir * u * 1.4;
        const yPos = Math.sin(s.phase * 2.1) * 0.82;
        s.mesh.position.set(driftX, yPos, s.z);
        s.mesh.rotation.set(frame * 0.06 + s.phase, frame * 0.08, 0);
        const twinkle = 0.45 + 0.55 * Math.sin(frame * 0.25 + s.phase);
        s.mat.opacity = enter * fadeOut * twinkle * 0.72;
      }
    }

    renderer.render(scene, camera);
  };

  const dispose = () => {
    for (const g of disposableGeos) g.dispose();
    for (const m of disposableMats) m.dispose();
    envTex.dispose();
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
