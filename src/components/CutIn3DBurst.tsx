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
  {primary: number; secondary: number}
> = {
  accent: {primary: 0xf59e0b, secondary: 0xfde68a},
  ok: {primary: 0x34d399, secondary: 0xa7f3d0},
  warning: {primary: 0xf43f5e, secondary: 0xfda4af},
  surprise: {primary: 0x38bdf8, secondary: 0xbae6fd},
};

type BurstEngine = {
  renderAt: (frame: number) => void;
  dispose: () => void;
};

function createBurstEngine(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  fps: number,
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
  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
  camera.position.set(0, 0, mode === 'stamp' ? 7.2 : 6.4);
  camera.lookAt(0, 0, 0);

  const colors = TONE_HEX[tone] ?? TONE_HEX.accent;

  const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
  keyLight.position.set(3, 5, 6);
  scene.add(keyLight);

  const toneLight = new THREE.PointLight(colors.primary, 5.5, 18);
  toneLight.position.set(fromLeft ? -2.5 : 2.5, 1.2, 3.0);
  scene.add(toneLight);

  const dir = fromLeft ? 1 : -1;

  // 1. Expanding 3D shockwave rings (2 concentric beveled torus rings)
  const ring1Mat = new THREE.MeshStandardMaterial({
    color: colors.primary,
    emissive: colors.primary,
    emissiveIntensity: 1.4,
    metalness: 0.75,
    roughness: 0.2,
    transparent: true,
    opacity: 0.9,
  });
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.032, 14, 72), ring1Mat);

  const ring2Mat = new THREE.MeshStandardMaterial({
    color: colors.secondary,
    emissive: colors.secondary,
    emissiveIntensity: 1.1,
    metalness: 0.85,
    roughness: 0.18,
    transparent: true,
    opacity: 0.75,
  });
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.02, 12, 64), ring2Mat);
  scene.add(ring1, ring2);

  // 2. 3D luminous speed-beam prisms
  const BEAM_COUNT = mode === 'stamp' ? 12 : 10;
  const beamGeo = new THREE.BoxGeometry(1.8, 0.045, 0.045);
  const beams: Array<{
    mesh: THREE.Mesh;
    y: number;
    z: number;
    speed: number;
    delay: number;
    angle: number;
  }> = [];
  for (let i = 0; i < BEAM_COUNT; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: i % 2 === 0 ? colors.primary : colors.secondary,
      emissive: i % 2 === 0 ? colors.primary : colors.secondary,
      emissiveIntensity: 1.5,
      metalness: 0.5,
      roughness: 0.2,
      transparent: true,
      opacity: 0.85,
    });
    const mesh = new THREE.Mesh(beamGeo, mat);
    const angle = (i / BEAM_COUNT) * Math.PI * 2;
    const y = (i / (BEAM_COUNT - 1) - 0.5) * (mode === 'stamp' ? 3.4 : 2.1);
    const z = -0.8 + (i % 3) * 0.45;
    scene.add(mesh);
    beams.push({mesh, y, z, speed: 1.0 + (i % 4) * 0.28, delay: (i % 4) * 0.04, angle});
  }

  // 3. Faceted 3D metallic/crystal micro-shards bursting outward
  const SHARD_COUNT = mode === 'stamp' ? 24 : 18;
  const shardGeo = new THREE.OctahedronGeometry(0.11, 0);
  const shards: Array<{
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    vz: number;
    rx: number;
    ry: number;
    scale: number;
  }> = [];
  for (let i = 0; i < SHARD_COUNT; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: i % 3 === 0 ? 0xffffff : i % 2 === 0 ? colors.primary : colors.secondary,
      emissive: colors.primary,
      emissiveIntensity: 0.9,
      metalness: 0.88,
      roughness: 0.16,
      transparent: true,
      opacity: 0.95,
    });
    const mesh = new THREE.Mesh(shardGeo, mat);
    const a = (i / SHARD_COUNT) * Math.PI * 2 + (i % 3) * 0.21;
    const spread = 1.6 + (i % 5) * 0.65;
    const vx = mode === 'stamp' ? Math.cos(a) * spread * 1.45 : dir * (1.8 + (i % 5) * 0.85);
    const vy = mode === 'stamp' ? Math.sin(a) * spread * 0.95 : ((i % 7) - 3) * 0.42;
    const vz = -0.4 + ((i % 4) - 1.5) * 0.45;
    scene.add(mesh);
    shards.push({
      mesh,
      vx,
      vy,
      vz,
      rx: 2.2 + (i % 5) * 0.7,
      ry: 1.8 + (i % 4) * 0.6,
      scale: 0.65 + (i % 4) * 0.25,
    });
  }

  const renderAt = (frame: number) => {
    const f = Math.max(0, frame);
    const t = f / Math.max(1, fps);
    const exitStart = Math.max(10, durationFrames - 8);
    const exitAlpha =
      f >= exitStart
        ? Math.max(0, 1 - (f - exitStart) / Math.max(1, durationFrames - exitStart))
        : 1;

    // Ease-out burst curve (peaks fast in first ~0.35s, then glides)
    const burst = 1 - Math.exp(-t * 6.5);
    const ringFade = Math.max(0, 1 - t * 1.35) * exitAlpha;

    if (mode === 'stamp') {
      ring1.position.set(0, 0, -0.3);
      ring1.scale.setScalar(0.65 + burst * 3.1);
      ring1.rotation.set(0.32 + t * 0.4, -0.25 + t * 0.55, t * 0.4);
      ring1Mat.opacity = ringFade * 0.9;

      ring2.position.set(0, 0, -0.6);
      ring2.scale.setScalar(0.45 + Math.max(0, 1 - Math.exp(-Math.max(0, t - 0.06) * 5.2)) * 3.8);
      ring2.rotation.set(-0.38 - t * 0.35, 0.35 - t * 0.5, -t * 0.35);
      ring2Mat.opacity = Math.max(0, 1 - Math.max(0, t - 0.06) * 1.2) * exitAlpha * 0.72;

      for (const b of beams) {
        const bt = Math.max(0, t - b.delay);
        const rad = 1.1 + (1 - Math.exp(-bt * 7.0)) * 3.2 * b.speed;
        b.mesh.position.set(Math.cos(b.angle) * rad * 1.25, Math.sin(b.angle) * rad * 0.72, b.z);
        b.mesh.rotation.set(0, 0, b.angle);
        const sLen = Math.max(0.01, (1 - Math.min(1, bt * 1.6)) * 1.35);
        b.mesh.scale.set(sLen, 1, 1);
        (b.mesh.material as THREE.MeshStandardMaterial).opacity =
          Math.max(0, 1 - bt * 1.55) * exitAlpha * 0.85;
      }

      for (const s of shards) {
        const ease = 1 - Math.exp(-t * 4.6);
        s.mesh.position.set(s.vx * ease, s.vy * ease, s.vz * ease);
        s.mesh.rotation.set(t * s.rx, t * s.ry, t * 1.1);
        const shrink = Math.max(0.001, s.scale * (1 - Math.min(0.75, t * 0.55)) * exitAlpha);
        s.mesh.scale.setScalar(shrink);
        (s.mesh.material as THREE.MeshStandardMaterial).opacity = Math.max(
          0,
          (1 - t * 0.65) * exitAlpha,
        );
      }
    } else {
      // Cut-in mode: directional horizontal 3D sweep from entry side
      const originX = fromLeft ? -3.4 : 3.4;
      ring1.position.set(originX + dir * burst * 2.2, 0, -0.4);
      ring1.scale.setScalar(0.35 + burst * 1.85);
      ring1.rotation.set(0.25, dir * (0.85 - burst * 0.35), t * 0.8);
      ring1Mat.opacity = ringFade * 0.85;

      ring2.position.set(originX + dir * burst * 2.8, 0, -0.7);
      ring2.scale.setScalar(0.25 + burst * 2.35);
      ring2.rotation.set(-0.2, dir * (0.75 - burst * 0.25), -t * 0.6);
      ring2Mat.opacity = ringFade * 0.62;

      for (const b of beams) {
        const bt = Math.max(0, t - b.delay);
        const progress = Math.min(1.5, bt * 2.4 * b.speed);
        b.mesh.position.set(originX + dir * progress * 6.5, b.y, b.z);
        b.mesh.rotation.set(0, 0, dir * -0.05);
        const stretch = Math.max(0.01, Math.sin(Math.min(1, progress) * Math.PI) * 1.45);
        b.mesh.scale.set(stretch, 1, 1);
        (b.mesh.material as THREE.MeshStandardMaterial).opacity = Math.max(
          0,
          (1 - progress * 0.85) * exitAlpha * 0.88,
        );
      }

      for (const s of shards) {
        const ease = 1 - Math.exp(-t * 5.2);
        s.mesh.position.set(originX + s.vx * ease * 1.45, s.vy * ease, s.vz);
        s.mesh.rotation.set(t * s.rx, t * s.ry, t * 0.9);
        const sc = Math.max(0.001, s.scale * (1 - Math.min(0.65, t * 0.5)) * exitAlpha);
        s.mesh.scale.setScalar(sc);
        (s.mesh.material as THREE.MeshStandardMaterial).opacity = Math.max(
          0,
          (1 - t * 0.72) * exitAlpha,
        );
      }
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
  const ctxFrame = useCurrentFrame();
  const frame = relativeFrame ?? ctxFrame;
  const {fps} = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BurstEngine | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useLayoutEffect(() => {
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
  }, [width, height, fps, mode, tone, fromLeft, durationFrames]);

  useLayoutEffect(() => {
    if (engineRef.current) {
      engineRef.current.renderAt(frame);
    }
  }, [frame]);

  if (webglFailed) return null;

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
