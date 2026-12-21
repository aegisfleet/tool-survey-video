import type React from 'react';
import {useLayoutEffect, useRef, useState} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';

export type EndCard3DBackdropProps = {
  width: number;
  height: number;
  accentHex?: number;
};

type EndCardEngine = {
  renderAt: (frame: number, fps: number) => void;
  dispose: () => void;
};

function createStudioEnvMap(renderer: THREE.WebGLRenderer, accentHex: number): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x050914);

  const topBoxGeo = new THREE.PlaneGeometry(16, 4.5);
  const topBox = new THREE.Mesh(
    topBoxGeo,
    new THREE.MeshBasicMaterial({color: 0xffffff, side: THREE.DoubleSide}),
  );
  topBox.position.set(0, 7.5, 2);
  topBox.rotation.x = Math.PI / 2;
  envScene.add(topBox);

  const sideGeo = new THREE.PlaneGeometry(14, 2.4);
  const leftStrip = new THREE.Mesh(
    sideGeo,
    new THREE.MeshBasicMaterial({color: accentHex, side: THREE.DoubleSide}),
  );
  leftStrip.position.set(-9, 1.5, 3);
  leftStrip.rotation.y = Math.PI / 2.2;
  envScene.add(leftStrip);

  const rightStrip = new THREE.Mesh(
    sideGeo,
    new THREE.MeshBasicMaterial({color: 0x38bdf8, side: THREE.DoubleSide}),
  );
  rightStrip.position.set(9, -1, 3);
  rightStrip.rotation.y = -Math.PI / 2.2;
  envScene.add(rightStrip);

  const rt = pmrem.fromScene(envScene, 0.04);
  topBoxGeo.dispose();
  sideGeo.dispose();
  pmrem.dispose();
  return rt.texture;
}

function buildEndCardEngine(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  accentHex: number,
): EndCardEngine | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
  } catch {
    return null;
  }

  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const envTex = createStudioEnvMap(renderer, accentHex);
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
  camera.position.set(0, 0.25, 11.2);
  camera.lookAt(0, 0, 0);

  const disposables: Array<{dispose: () => void}> = [envTex];
  const track = <T extends {dispose: () => void}>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Studio lights
  scene.add(new THREE.AmbientLight(0xdbeafe, 0.35));
  const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.2);
  keyLight.position.set(6, 7, 8);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.5);
  rimLight.position.set(-7, -3, 5);
  scene.add(rimLight);

  const accentLight = new THREE.PointLight(accentHex, 2.8, 22, 1.4);
  accentLight.position.set(0, 0, 4.5);
  scene.add(accentLight);

  // Orbital machined titanium + brushed gold gyro rings
  const ringGroup = new THREE.Group();
  ringGroup.position.set(0, 0, -2.4);
  scene.add(ringGroup);

  const goldMat = track(
    new THREE.MeshStandardMaterial({
      color: accentHex,
      metalness: 0.92,
      roughness: 0.18,
      emissive: accentHex,
      emissiveIntensity: 0.14,
    }),
  );

  const titaniumMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.88,
      roughness: 0.22,
    }),
  );

  const cyanGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      metalness: 0.75,
      roughness: 0.2,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.35,
    }),
  );

  const outerRingGeo = track(new THREE.TorusGeometry(4.85, 0.055, 24, 140));
  const outerRing = new THREE.Mesh(outerRingGeo, goldMat);
  outerRing.rotation.x = 0.42;
  ringGroup.add(outerRing);

  const midRingGeo = track(new THREE.TorusGeometry(3.95, 0.042, 20, 128));
  const midRing = new THREE.Mesh(midRingGeo, titaniumMat);
  midRing.rotation.set(-0.55, 0.35, 0);
  ringGroup.add(midRing);

  const innerRingGeo = track(new THREE.TorusGeometry(3.05, 0.026, 16, 110));
  const innerRing = new THREE.Mesh(innerRingGeo, cyanGlowMat);
  innerRing.rotation.set(0.75, -0.45, 0.2);
  ringGroup.add(innerRing);

  // Subtle floor horizon grid
  const grid = new THREE.GridHelper(32, 28, accentHex, 0x1e293b);
  grid.position.set(0, -4.1, -3.5);
  const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
  for (const m of gridMats) {
    m.transparent = true;
    m.opacity = 0.24;
  }
  scene.add(grid);

  // Deterministic floating metallic studio polyhedra (kept away from camera lens)
  const shardGeo = track(new THREE.OctahedronGeometry(0.16, 0));
  const SHARD_COUNT = 26;
  const shards: Array<{
    mesh: THREE.Mesh;
    radius: number;
    angle0: number;
    y0: number;
    z0: number;
    speed: number;
    rotSpeed: number;
  }> = [];

  for (let i = 0; i < SHARD_COUNT; i++) {
    const t = i / SHARD_COUNT;
    const mat = i % 3 === 0 ? goldMat : i % 3 === 1 ? titaniumMat : cyanGlowMat;
    const mesh = new THREE.Mesh(shardGeo, mat);
    const scale = 0.55 + ((i * 37) % 10) * 0.08;
    mesh.scale.setScalar(scale);
    scene.add(mesh);
    shards.push({
      mesh,
      radius: 4.3 + ((i * 19) % 7) * 0.58,
      angle0: t * Math.PI * 2,
      y0: (((i * 23) % 11) - 5) * 0.62,
      z0: -3.2 - ((i * 13) % 5) * 0.9,
      speed: 0.12 + ((i * 11) % 5) * 0.035,
      rotSpeed: 0.45 + ((i * 7) % 4) * 0.25,
    });
  }

  return {
    renderAt: (frame: number, fps: number) => {
      const sec = frame / Math.max(1, fps);

      // Smooth deterministic camera drift & subtle push-in
      camera.position.x = Math.sin(sec * 0.35) * 0.35;
      camera.position.y = 0.25 + Math.cos(sec * 0.28) * 0.16;
      camera.position.z = 11.2 - Math.min(sec * 0.14, 0.9);
      camera.lookAt(0, 0, -1.2);

      // Counter-rotating machined gyro rings
      outerRing.rotation.z = sec * 0.22;
      outerRing.rotation.y = Math.sin(sec * 0.4) * 0.18;

      midRing.rotation.z = -sec * 0.31;
      midRing.rotation.x = -0.55 + Math.cos(sec * 0.35) * 0.16;

      innerRing.rotation.z = sec * 0.44;
      innerRing.rotation.y = -0.45 + Math.sin(sec * 0.5) * 0.22;

      accentLight.intensity = 2.6 + Math.sin(sec * 2.1) * 0.35;

      for (const s of shards) {
        const a = s.angle0 + sec * s.speed;
        const px = Math.cos(a) * s.radius;
        const py = s.y0 + Math.sin(sec * 0.8 + s.angle0) * 0.32;
        const pz = s.z0 + Math.sin(a) * 1.1;
        s.mesh.position.set(px, py, pz);
        s.mesh.rotation.set(sec * s.rotSpeed, sec * s.rotSpeed * 1.2, s.angle0);

        // Near-camera culling (docs/3d-motion-evolution.md rule: camDistSq < 6.5 -> hidden)
        const dx = px - camera.position.x;
        const dy = py - camera.position.y;
        const dz = pz - camera.position.z;
        s.mesh.visible = dx * dx + dy * dy + dz * dz >= 6.5;
      }

      renderer.render(scene, camera);
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
      renderer.dispose();
    },
  };
}

export const EndCard3DBackdrop: React.FC<EndCard3DBackdropProps> = ({
  width,
  height,
  accentHex = 0xffd60a,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<EndCardEngine | null>(null);
  const [fallback, setFallback] = useState(false);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = buildEndCardEngine(canvas, width, height, accentHex);
    if (!engine) {
      setFallback(true);
      return;
    }
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [width, height, accentHex]);

  useLayoutEffect(() => {
    engineRef.current?.renderAt(frame, fps);
  }, [frame, fps]);

  if (fallback) return null;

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
        opacity: 0.72,
      }}
    />
  );
};
