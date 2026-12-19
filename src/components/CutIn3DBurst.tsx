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
  {primary: number; secondary: number; hot: number}
> = {
  accent: {primary: 0xf59e0b, secondary: 0xfef08a, hot: 0xff6b00},
  ok: {primary: 0x10b981, secondary: 0x6ee7b7, hot: 0x38bdf8},
  warning: {primary: 0xf43f5e, secondary: 0xfda4af, hot: 0xfbbf24},
  surprise: {primary: 0x38bdf8, secondary: 0xe0f2fe, hot: 0xa78bfa},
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
  renderer.toneMappingExposure = 1.32;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const baseFov = 42;
  const camera = new THREE.PerspectiveCamera(baseFov, width / height, 0.1, 60);
  const baseCamZ = mode === 'stamp' ? 6.8 : 6.0;
  camera.position.set(0, 0, baseCamZ);
  camera.lookAt(0, 0, 0);

  const colors = TONE_HEX[tone] ?? TONE_HEX.accent;

  const keyLight = new THREE.DirectionalLight(0xffffff, 3.2);
  keyLight.position.set(3, 5, 6);
  scene.add(keyLight);

  const toneLight = new THREE.PointLight(colors.primary, 9.5, 22);
  toneLight.position.set(fromLeft ? -2.2 : 2.2, 1.0, 3.2);
  scene.add(toneLight);

  const hotLight = new THREE.PointLight(colors.hot, 7.0, 20);
  hotLight.position.set(fromLeft ? 2.5 : -2.5, -1.2, 2.8);
  scene.add(hotLight);

  const dir = fromLeft ? 1 : -1;

  // 1. Triple staggered high-impact 3D shockwave rings (additive neon glow)
  const makeRing = (tube: number, hex: number, intensity: number) => {
    const mat = new THREE.MeshStandardMaterial({
      color: hex,
      emissive: hex,
      emissiveIntensity: intensity,
      metalness: 0.7,
      roughness: 0.15,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(1.0, tube, 14, 72), mat);
    scene.add(mesh);
    return {mesh, mat};
  };

  const ring1 = makeRing(0.055, colors.primary, 2.4);
  const ring2 = makeRing(0.036, colors.secondary, 2.1);
  const ring3 = makeRing(0.028, colors.hot, 2.2);

  // 2. High-velocity 3D neon speed-beam lasers & starburst needles (additive glow)
  const BEAM_COUNT = mode === 'stamp' ? 20 : 18;
  const beamGeo = new THREE.BoxGeometry(2.6, 0.085, 0.085);
  const beams: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    y: number;
    z: number;
    speed: number;
    delay: number;
    angle: number;
  }> = [];
  for (let i = 0; i < BEAM_COUNT; i++) {
    const hex = i % 3 === 0 ? 0xffffff : i % 2 === 0 ? colors.primary : colors.hot;
    const mat = new THREE.MeshBasicMaterial({
      color: hex,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(beamGeo, mat);
    const angle = (i / BEAM_COUNT) * Math.PI * 2 + (i % 2) * 0.08;
    const y = (i / (BEAM_COUNT - 1) - 0.5) * (mode === 'stamp' ? 4.2 : 2.5);
    const z = -0.9 + (i % 4) * 0.5;
    scene.add(mesh);
    beams.push({mesh, mat, y, z, speed: 1.2 + (i % 4) * 0.35, delay: (i % 4) * 0.025, angle});
  }

  // 3. 36 aggressive faceted 3D crystal/metallic prism shards blasting outward toward camera
  const SHARD_COUNT = mode === 'stamp' ? 36 : 28;
  const shardGeo = new THREE.OctahedronGeometry(0.165, 0);
  const shards: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshStandardMaterial;
    vx: number;
    vy: number;
    vz: number;
    rx: number;
    ry: number;
    scale: number;
  }> = [];
  for (let i = 0; i < SHARD_COUNT; i++) {
    const hex =
      i % 4 === 0
        ? 0xffffff
        : i % 3 === 0
          ? colors.hot
          : i % 2 === 0
            ? colors.primary
            : colors.secondary;
    const mat = new THREE.MeshStandardMaterial({
      color: hex,
      emissive: hex,
      emissiveIntensity: 1.65,
      metalness: 0.9,
      roughness: 0.12,
      transparent: true,
      opacity: 1.0,
    });
    const mesh = new THREE.Mesh(shardGeo, mat);
    const a = (i / SHARD_COUNT) * Math.PI * 2 + (i % 3) * 0.19;
    const spread = 2.2 + (i % 5) * 0.85;
    const vx = mode === 'stamp' ? Math.cos(a) * spread * 1.65 : dir * (2.4 + (i % 5) * 1.05);
    const vy = mode === 'stamp' ? Math.sin(a) * spread * 1.05 : ((i % 7) - 3) * 0.52;
    const vz = 0.2 + ((i % 5) - 1.2) * 0.72;
    scene.add(mesh);
    shards.push({
      mesh,
      mat,
      vx,
      vy,
      vz,
      rx: 4.0 + (i % 5) * 1.1,
      ry: 3.2 + (i % 4) * 0.9,
      scale: 0.72 + (i % 4) * 0.3,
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

    // Snappy YouTube impact zoom-punch + deterministic 7-frame micro camera shake
    const impactEnv = t < 0.28 ? Math.exp(-t * 14.0) : 0;
    const shakeX = impactEnv * Math.sin(f * 3.1) * 0.26;
    const shakeY = impactEnv * Math.cos(f * 3.7) * 0.2;
    camera.position.set(shakeX, shakeY, baseCamZ - impactEnv * 0.95);
    camera.lookAt(shakeX * 0.25, shakeY * 0.25, 0);
    const targetFov = baseFov - impactEnv * 11.0;
    if (Math.abs(camera.fov - targetFov) > 0.02) {
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    }

    // Explosive ease-out burst curve
    const burst = 1 - Math.exp(-t * 8.2);
    const ringFade = Math.max(0, 1 - t * 1.2) * exitAlpha;

    if (mode === 'stamp') {
      ring1.mesh.position.set(0, 0, -0.2);
      ring1.mesh.scale.setScalar(0.6 + burst * 4.4);
      ring1.mesh.rotation.set(0.38 + t * 0.7, -0.3 + t * 0.85, t * 0.6);
      ring1.mat.opacity = ringFade * 0.98;

      const b2 = 1 - Math.exp(-Math.max(0, t - 0.04) * 6.8);
      ring2.mesh.position.set(0, 0, -0.5);
      ring2.mesh.scale.setScalar(0.45 + b2 * 5.2);
      ring2.mesh.rotation.set(-0.42 - t * 0.6, 0.4 - t * 0.75, -t * 0.5);
      ring2.mat.opacity = Math.max(0, 1 - Math.max(0, t - 0.04) * 1.1) * exitAlpha * 0.88;

      const b3 = 1 - Math.exp(-Math.max(0, t - 0.08) * 5.5);
      ring3.mesh.position.set(0, 0, -0.8);
      ring3.mesh.scale.setScalar(0.35 + b3 * 5.8);
      ring3.mesh.rotation.set(0.18 + t * 0.5, 0.55 - t * 0.6, t * 0.75);
      ring3.mat.opacity = Math.max(0, 1 - Math.max(0, t - 0.08) * 1.05) * exitAlpha * 0.78;

      for (const b of beams) {
        const bt = Math.max(0, t - b.delay);
        const rad = 0.9 + (1 - Math.exp(-bt * 8.5)) * 4.2 * b.speed;
        b.mesh.position.set(Math.cos(b.angle) * rad * 1.32, Math.sin(b.angle) * rad * 0.76, b.z);
        b.mesh.rotation.set(0, 0, b.angle);
        const sLen = Math.max(0.01, (1 - Math.min(1, bt * 1.45)) * 1.65);
        b.mesh.scale.set(sLen, 1.15, 1.15);
        b.mat.opacity = Math.max(0, 1 - bt * 1.35) * exitAlpha * 0.95;
      }

      for (const s of shards) {
        const ease = 1 - Math.exp(-t * 5.8);
        const px = s.vx * ease;
        const py = s.vy * ease;
        const pz = s.vz * ease;
        const dx = px - camera.position.x;
        const dy = py - camera.position.y;
        const dz = pz - camera.position.z;
        const tooClose = dx * dx + dy * dy + dz * dz < 4.5;
        s.mesh.position.set(px, py, pz);
        s.mesh.rotation.set(t * s.rx, t * s.ry, t * 1.6);
        const shrink = tooClose
          ? 0.0001
          : Math.max(0.001, s.scale * (1 - Math.min(0.65, t * 0.45)) * exitAlpha);
        s.mesh.scale.setScalar(shrink);
        s.mat.opacity = Math.max(0, (1 - t * 0.55) * exitAlpha);
      }
    } else {
      // Cut-in mode: explosive directional 3D laser sweep + shockwaves from entry edge
      const originX = fromLeft ? -3.8 : 3.8;
      ring1.mesh.position.set(originX + dir * burst * 3.0, 0, -0.3);
      ring1.mesh.scale.setScalar(0.4 + burst * 2.7);
      ring1.mesh.rotation.set(0.28, dir * (0.9 - burst * 0.4), t * 1.2);
      ring1.mat.opacity = ringFade * 0.95;

      const b2 = 1 - Math.exp(-Math.max(0, t - 0.04) * 7.2);
      ring2.mesh.position.set(originX + dir * b2 * 3.8, 0, -0.6);
      ring2.mesh.scale.setScalar(0.3 + b2 * 3.4);
      ring2.mesh.rotation.set(-0.22, dir * (0.8 - b2 * 0.3), -t * 0.9);
      ring2.mat.opacity = ringFade * 0.8;

      ring3.mesh.position.set(originX + dir * b2 * 4.5, 0, -0.9);
      ring3.mesh.scale.setScalar(0.25 + b2 * 4.1);
      ring3.mesh.rotation.set(0.15, dir * 0.65, t * 1.1);
      ring3.mat.opacity = ringFade * 0.65;

      for (const b of beams) {
        const bt = Math.max(0, t - b.delay);
        const progress = Math.min(1.6, bt * 2.9 * b.speed);
        b.mesh.position.set(originX + dir * progress * 7.8, b.y, b.z);
        b.mesh.rotation.set(0, 0, dir * -0.06);
        const stretch = Math.max(0.01, Math.sin(Math.min(1, progress) * Math.PI) * 1.85);
        b.mesh.scale.set(stretch, 1.2, 1.2);
        b.mat.opacity = Math.max(0, (1 - progress * 0.78) * exitAlpha * 0.96);
      }

      for (const s of shards) {
        const ease = 1 - Math.exp(-t * 6.4);
        const px = originX + s.vx * ease * 1.7;
        const py = s.vy * ease;
        const pz = s.vz * ease;
        const dx = px - camera.position.x;
        const dy = py - camera.position.y;
        const dz = pz - camera.position.z;
        const tooClose = dx * dx + dy * dy + dz * dz < 4.5;
        s.mesh.position.set(px, py, pz);
        s.mesh.rotation.set(t * s.rx, t * s.ry, t * 1.4);
        const sc = tooClose
          ? 0.0001
          : Math.max(0.001, s.scale * (1 - Math.min(0.6, t * 0.45)) * exitAlpha);
        s.mesh.scale.setScalar(sc);
        s.mat.opacity = Math.max(0, (1 - t * 0.62) * exitAlpha);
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
