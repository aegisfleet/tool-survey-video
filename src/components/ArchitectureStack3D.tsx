import type React from 'react';
import {useLayoutEffect, useRef, useState} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {THEME} from '../theme';
import type {ArchitectureStack3DLayer, ArchitectureStack3DSpec} from '../types';

export type ArchitectureStack3DProps = {
  spec: ArchitectureStack3DSpec;
  activeLineIndex?: number;
  startFrame?: number;
  compact?: boolean;
};

const DEFAULT_LAYERS: ArchitectureStack3DLayer[] = [
  {
    id: 'input',
    step: '01',
    label: '入力層',
    sublabel: 'INPUTS · CONFIG',
    items: ['voice.md', '字幕', 'CSV'],
    accent: '#38BDF8',
  },
  {
    id: 'skills',
    step: '02',
    label: 'スキル層',
    sublabel: 'WORKFLOW · FORMULAS',
    items: ['11 SKILL.md', '21フック公式'],
    accent: '#A78BFA',
  },
  {
    id: 'python',
    step: '03',
    label: '定量Python層',
    sublabel: 'ZERO-DEP ANALYZERS',
    items: ['外部依存ゼロ', '6ツール検査'],
    accent: '#F59E0B',
  },
  {
    id: 'human',
    step: '04',
    label: '人間判断層',
    sublabel: 'HUMAN-IN-THE-LOOP',
    items: ['EDL', '改善案', '手動公開'],
    accent: '#34D399',
  },
];

type EngineHandle = {
  renderAt: (frame: number, activeLayerIdx: number) => void;
  dispose: () => void;
};

function createStudioEnv(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x040814);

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

  addPanel(14, 2.4, 0xffffff, 2.4, [0, 9.5, 4]);
  addPanel(9, 10, 0x38bdf8, 2.1, [-9.5, 3, 3.5]);
  addPanel(9, 10, 0xa78bfa, 1.8, [9.5, 2.5, -2.5]);
  addPanel(12, 2.2, 0x34d399, 1.6, [0, 1.8, -9.5]);
  addPanel(16, 16, 0x0f172a, 0.7, [0, -8.5, 0]);

  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  return rt.texture;
}

function createArchitectureStackEngine(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  fps: number,
  compact: boolean,
  layerAccents: string[],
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
  scene.fog = new THREE.FogExp2(0x050914, 0.036);

  const camera = new THREE.PerspectiveCamera(compact ? 40 : 34, width / height, 0.1, 80);
  const envTex = createStudioEnv(renderer);
  scene.environment = envTex;

  const keyLight = new THREE.DirectionalLight(0xf0f9ff, 2.2);
  keyLight.position.set(5.5, 9.0, 6.5);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(0x38bdf8, 4.5, 24);
  rimLight.position.set(-5.8, 3.0, -3.5);
  scene.add(rimLight);

  const accentLight = new THREE.PointLight(0xa78bfa, 4.0, 22);
  accentLight.position.set(5.8, 2.4, 3.2);
  scene.add(accentLight);

  const stackGroup = new THREE.Group();
  // Shift slightly left on 16:9 so the right-side layer HUD cards sit cleanly beside the 3D stack
  stackGroup.position.set(compact ? 0 : -1.35, compact ? 0.35 : -0.1, 0);
  scene.add(stackGroup);

  const layerCount = Math.max(2, Math.min(5, layerAccents.length));
  const ySpacing = compact ? 0.92 : 1.06;
  const yBase = -((layerCount - 1) * ySpacing) / 2;

  // Pedestal disc & luminous base rings
  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(3.5, 3.9, 0.16, 64),
    new THREE.MeshStandardMaterial({
      color: 0x0b1222,
      metalness: 0.82,
      roughness: 0.25,
    }),
  );
  pedestal.position.y = yBase - 0.68;
  stackGroup.add(pedestal);

  const baseRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.45, 0.022, 12, 96),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.95,
      metalness: 0.85,
      roughness: 0.2,
    }),
  );
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = yBase - 0.59;
  stackGroup.add(baseRing);

  // Build stacked frosted-glass slabs with metallic edges & inner circuit bars
  type LayerRig = {
    group: THREE.Group;
    baseY: number;
    slabMat: THREE.MeshPhysicalMaterial;
    rimMat: THREE.MeshStandardMaterial;
    barMats: THREE.MeshStandardMaterial[];
    accentColor: THREE.Color;
  };
  const layerRigs: LayerRig[] = [];

  const slabW = compact ? 3.2 : 3.65;
  const slabD = compact ? 2.25 : 2.55;
  const slabH = 0.22;

  for (let i = 0; i < layerCount; i++) {
    const accentColor = new THREE.Color(layerAccents[i] ?? '#38BDF8');
    const baseY = yBase + i * ySpacing;
    const g = new THREE.Group();
    g.position.set(0, baseY, 0);

    // Frosted glass slab core
    const slabMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0x0f1b33).lerp(accentColor, 0.16),
      emissive: accentColor.clone(),
      emissiveIntensity: 0.12,
      metalness: 0.25,
      roughness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.14,
      transparent: true,
      opacity: 0.84,
    });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(slabW, slabH, slabD), slabMat);
    g.add(slab);

    // Glowing beveled edge frame (4 perimeter rails)
    const rimMat = new THREE.MeshStandardMaterial({
      color: accentColor.clone(),
      emissive: accentColor.clone(),
      emissiveIntensity: 0.75,
      metalness: 0.85,
      roughness: 0.18,
    });
    const railThickness = 0.036;
    const frontBackGeo = new THREE.BoxGeometry(slabW + 0.05, railThickness, railThickness);
    const leftRightGeo = new THREE.BoxGeometry(railThickness, railThickness, slabD + 0.05);

    const railF = new THREE.Mesh(frontBackGeo, rimMat);
    railF.position.set(0, slabH / 2 + 0.005, slabD / 2);
    const railB = new THREE.Mesh(frontBackGeo, rimMat);
    railB.position.set(0, slabH / 2 + 0.005, -slabD / 2);
    const railL = new THREE.Mesh(leftRightGeo, rimMat);
    railL.position.set(-slabW / 2, slabH / 2 + 0.005, 0);
    const railR = new THREE.Mesh(leftRightGeo, rimMat);
    railR.position.set(slabW / 2, slabH / 2 + 0.005, 0);
    g.add(railF, railB, railL, railR);

    // 3 sculpted modular node blocks resting on top of each slab
    const barMats: THREE.MeshStandardMaterial[] = [];
    for (let b = 0; b < 3; b++) {
      const bm = new THREE.MeshStandardMaterial({
        color: new THREE.Color(0x1e293b).lerp(accentColor, 0.28),
        emissive: accentColor.clone(),
        emissiveIntensity: 0.25,
        metalness: 0.72,
        roughness: 0.24,
      });
      barMats.push(bm);
      const bx = (b - 1) * (slabW * 0.29);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(slabW * 0.23, 0.09, slabD * 0.56), bm);
      bar.position.set(bx, slabH / 2 + 0.06, 0);
      g.add(bar);
    }

    stackGroup.add(g);
    layerRigs.push({group: g, baseY, slabMat, rimMat, barMats, accentColor});
  }

  // 4 Vertical luminous fiber-optic pillars connecting the layers
  const fiberHeight = (layerCount - 1) * ySpacing + 0.35;
  const fiberOffsets: Array<[number, number]> = [
    [-slabW * 0.36, -slabD * 0.32],
    [slabW * 0.36, -slabD * 0.32],
    [-slabW * 0.36, slabD * 0.32],
    [slabW * 0.36, slabD * 0.32],
  ];
  const fiberMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.55,
    metalness: 0.6,
    roughness: 0.2,
    transparent: true,
    opacity: 0.52,
  });
  for (const [fx, fz] of fiberOffsets) {
    const fiber = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, fiberHeight, 12), fiberMat);
    fiber.position.set(fx, yBase + ((layerCount - 1) * ySpacing) / 2, fz);
    stackGroup.add(fiber);
  }

  // Luminous fiber-optic data pulses traveling vertically along the 4 pillars
  const pulseGeo = new THREE.SphereGeometry(0.085, 16, 16);
  const pulseMats: THREE.MeshStandardMaterial[] = [];
  const pulses: Array<{mesh: THREE.Mesh; pillarIdx: number; phase: number}> = [];
  for (let p = 0; p < 8; p++) {
    const pColor = new THREE.Color(layerAccents[p % layerCount] ?? '#38BDF8');
    const pm = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: pColor,
      emissiveIntensity: 2.4,
      roughness: 0.1,
    });
    pulseMats.push(pm);
    const mesh = new THREE.Mesh(pulseGeo, pm);
    stackGroup.add(mesh);
    pulses.push({mesh, pillarIdx: p % 4, phase: p / 8});
  }

  // Ambient floating micro-particles with near-camera culling (camDistSq < 6.5)
  const particleCount = 72;
  const particleGeo = new THREE.SphereGeometry(0.022, 8, 8);
  const particleMat = new THREE.MeshBasicMaterial({color: 0x7dd3fc});
  const particleInst = new THREE.InstancedMesh(particleGeo, particleMat, particleCount);
  const particleSeeds = Array.from({length: particleCount}, (_, i) => ({
    angle: (i * 2.39996) % (Math.PI * 2),
    radius: 3.2 + ((i * 37) % 100) * 0.032,
    yOff: ((i * 53) % 100) * 0.055 - 2.6,
    speed: 0.18 + ((i * 19) % 10) * 0.03,
  }));
  scene.add(particleInst);

  // Subtle optical bloom (threshold 0.78, strength 0.40, radius 0.32)
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.4, 0.32, 0.78);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  const dummy = new THREE.Object3D();
  const tempVec = new THREE.Vector3();

  const renderAt = (frame: number, activeLayerIdx: number) => {
    const t = frame / Math.max(1, fps);
    const clampedActive = Math.max(-1, Math.min(layerCount - 1, activeLayerIdx));

    // Smooth orbital camera breathing + slight focus shift toward active layer
    const targetY = clampedActive >= 0 ? yBase + clampedActive * ySpacing : 0.0;
    const camRadius = compact ? 8.3 : 7.6;
    const camAngle = 0.48 + Math.sin(t * 0.32) * 0.16;
    camera.position.set(
      Math.sin(camAngle) * camRadius + (compact ? 0 : -0.35),
      targetY * 0.38 + (compact ? 2.85 : 2.35) + Math.cos(t * 0.45) * 0.14,
      Math.cos(camAngle) * camRadius,
    );
    camera.lookAt(compact ? 0 : -0.45, targetY * 0.45 + (compact ? 0.2 : -0.05), 0);

    // Update stacked layers
    for (let i = 0; i < layerRigs.length; i++) {
      const rig = layerRigs[i];
      const isOverview = clampedActive < 0;
      const isActive = isOverview || i === clampedActive;
      const lift = isOverview
        ? Math.sin(t * 1.4 + i * 0.8) * 0.04
        : isActive
          ? 0.12 + Math.sin(t * 2.6) * 0.035
          : i > clampedActive
            ? 0.08
            : -0.06;

      rig.group.position.y = rig.baseY + lift;
      rig.group.rotation.y = Math.sin(t * 0.55 + i * 0.4) * 0.04;
      const sc = isOverview ? 1.0 : isActive ? 1.06 : 0.94;
      rig.group.scale.set(sc, 1, sc);

      rig.slabMat.emissiveIntensity = isActive ? 0.34 : 0.07;
      rig.slabMat.opacity = isActive ? 0.9 : 0.45;
      rig.rimMat.emissiveIntensity = isActive ? 1.55 + Math.sin(t * 4.0) * 0.25 : 0.35;
      for (let b = 0; b < rig.barMats.length; b++) {
        const wave = 0.5 + 0.5 * Math.sin(t * 3.8 - b * 0.9 - i * 0.5);
        rig.barMats[b].emissiveIntensity = isActive ? 0.45 + wave * 0.75 : 0.1;
      }
    }

    // Update luminous data pulses ascending along the 4 fiber-optic pillars
    const minY = yBase - 0.1;
    const spanY = Math.max(0.5, (layerCount - 1) * ySpacing + 0.2);
    for (const p of pulses) {
      const prog = (t * 0.36 + p.phase) % 1;
      const [fx, fz] = fiberOffsets[p.pillarIdx];
      p.mesh.position.set(fx, minY + prog * spanY, fz);
      const pulseScale = 0.8 + 0.35 * Math.sin(prog * Math.PI);
      p.mesh.scale.setScalar(pulseScale);
    }

    // Update active accent light color
    const activeAccent =
      clampedActive >= 0 ? layerRigs[clampedActive].accentColor : new THREE.Color(0x38bdf8);
    rimLight.color.copy(activeAccent);

    // Update background micro-particles with near-camera culling
    for (let i = 0; i < particleCount; i++) {
      const s = particleSeeds[i];
      const ang = s.angle + t * s.speed;
      const px = Math.cos(ang) * s.radius + (compact ? 0 : -1.0);
      const py = s.yOff + Math.sin(t * 0.7 + i) * 0.25;
      const pz = Math.sin(ang) * s.radius;
      tempVec.set(px, py, pz);
      const camDistSq = tempVec.distanceToSquared(camera.position);
      dummy.position.set(px, py, pz);
      dummy.scale.setScalar(camDistSq < 6.5 ? 0 : 1);
      dummy.updateMatrix();
      particleInst.setMatrixAt(i, dummy.matrix);
    }
    particleInst.instanceMatrix.needsUpdate = true;

    composer.render();
  };

  const dispose = () => {
    composer.dispose();
    envTex.dispose();
    particleGeo.dispose();
    particleMat.dispose();
    pulseGeo.dispose();
    for (const pm of pulseMats) pm.dispose();
    renderer.dispose();
  };

  return {renderAt, dispose};
}

export const ArchitectureStack3D: React.FC<ArchitectureStack3DProps> = ({
  spec,
  activeLineIndex = 0,
  startFrame = 0,
  compact = false,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<EngineHandle | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const layers = spec.layers && spec.layers.length >= 2 ? spec.layers : [...DEFAULT_LAYERS];
  const accentKey = layers.map((l) => l.accent ?? '#38BDF8').join(',');

  // Map activeLineIndex -> active layer index (-1 means highlight all layers in overview)
  const rawLayerIdx =
    spec.layerByLine && spec.layerByLine.length > 0
      ? spec.layerByLine[Math.min(activeLineIndex, spec.layerByLine.length - 1)]
      : activeLineIndex % layers.length;
  const activeLayerIdx =
    typeof rawLayerIdx === 'number' ? Math.max(-1, Math.min(layers.length - 1, rawLayerIdx)) : 0;

  const canvasW = compact ? 920 : 1240;
  const canvasH = compact ? 520 : 540;
  const localFrame = Math.max(0, frame - startFrame);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const engine = createArchitectureStackEngine(
        canvas,
        canvasW,
        canvasH,
        fps,
        compact,
        accentKey.split(','),
      );
      engineRef.current = engine;
      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch {
      setWebglFailed(true);
      return undefined;
    }
  }, [canvasW, canvasH, fps, compact, accentKey]);

  useLayoutEffect(() => {
    if (engineRef.current) {
      engineRef.current.renderAt(localFrame, activeLayerIdx);
    }
  }, [localFrame, activeLayerIdx]);

  const activeLayer = activeLayerIdx >= 0 ? layers[activeLayerIdx] : null;
  const activeAccent = activeLayer?.accent ?? '#38BDF8';

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: compact ? 640 : 540,
        borderRadius: 22,
        overflow: 'hidden',
        background: 'radial-gradient(circle at 28% 32%, #0d172c 0%, #050914 78%)',
        border: `1.5px solid ${activeAccent}55`,
        boxShadow: `0 22px 54px rgba(0, 0, 0, 0.56), inset 0 1px 0 rgba(255, 255, 255, 0.1)`,
      }}
    >
      {/* 3D WebGL Canvas */}
      {!webglFailed ? (
        <canvas
          ref={canvasRef}
          width={canvasW}
          height={canvasH}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: compact ? '60%' : '100%',
            display: 'block',
          }}
        />
      ) : (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'linear-gradient(145deg, rgba(15, 23, 42, 0.96) 0%, rgba(5, 9, 20, 0.98) 100%)',
          }}
        />
      )}

      {/* Top HUD Header */}
      <div
        style={{
          position: 'absolute',
          top: 14,
          left: 18,
          right: 18,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: compact ? '6px 12px' : '7px 14px',
            borderRadius: 12,
            backgroundColor: 'rgba(5, 9, 20, 0.84)',
            border: `1px solid ${activeAccent}66`,
            backdropFilter: 'blur(8px)',
          }}
        >
          <span
            style={{
              fontSize: compact ? 11 : 12,
              fontWeight: 900,
              fontFamily: 'monospace',
              letterSpacing: '0.06em',
              color: '#050914',
              backgroundColor: activeAccent,
              padding: '2px 8px',
              borderRadius: 6,
            }}
          >
            3D STACK
          </span>
          <span
            style={{
              fontSize: compact ? 16 : 20,
              fontWeight: 800,
              color: THEME.textPrimary,
              letterSpacing: '0.01em',
            }}
          >
            {spec.title}
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: compact ? '6px 10px' : '7px 12px',
            borderRadius: 10,
            backgroundColor: 'rgba(5, 9, 20, 0.84)',
            border: '1px solid rgba(148, 163, 184, 0.28)',
          }}
        >
          <span
            style={{
              width: 9,
              height: 9,
              borderRadius: 99,
              backgroundColor: activeAccent,
              boxShadow: `0 0 12px ${activeAccent}`,
            }}
          />
          <span
            style={{
              fontSize: compact ? 12 : 14,
              fontWeight: 800,
              fontFamily: 'monospace',
              color: activeAccent,
            }}
          >
            {activeLayer
              ? `LAYER ${activeLayer.step} / 0${layers.length}`
              : `ALL ${layers.length} LAYERS`}
          </span>
        </div>
      </div>

      {/* Synchronized Layer Cards (Right column on 16:9, Bottom grid on 9:16 compact) */}
      <div
        style={
          compact
            ? {
                position: 'absolute',
                left: 14,
                right: 14,
                bottom: 14,
                display: 'grid',
                gridTemplateColumns: 'repeat(2, 1fr)',
                gap: 8,
                pointerEvents: 'none',
              }
            : {
                position: 'absolute',
                top: 72,
                right: 18,
                bottom: 18,
                width: 470,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: 10,
                pointerEvents: 'none',
              }
        }
      >
        {/* Display top layer (Layer 04) down to bottom layer (Layer 01) to match 3D stack Y order */}
        {[...layers].reverse().map((layer, revIdx) => {
          const idx = layers.length - 1 - revIdx;
          const isOverview = activeLayerIdx < 0;
          const active = isOverview || idx === activeLayerIdx;
          const color = layer.accent ?? '#38BDF8';
          return (
            <div
              key={layer.id}
              style={{
                padding: compact ? '10px 12px' : '12px 16px',
                borderRadius: 14,
                backgroundColor: active ? 'rgba(15, 23, 42, 0.94)' : 'rgba(5, 9, 20, 0.72)',
                borderTop: `1.5px solid ${active ? color : 'rgba(148, 163, 184, 0.2)'}`,
                borderRight: `1.5px solid ${active ? color : 'rgba(148, 163, 184, 0.2)'}`,
                borderBottom: `1.5px solid ${active ? color : 'rgba(148, 163, 184, 0.2)'}`,
                borderLeft: `5px solid ${active ? color : 'rgba(148, 163, 184, 0.3)'}`,
                boxShadow: active ? `0 0 24px ${color}33` : 'none',
                opacity: active ? 1 : 0.48,
                transform: active && !isOverview ? 'translateX(-6px)' : 'none',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  marginBottom: 4,
                }}
              >
                <div style={{display: 'flex', alignItems: 'center', gap: 8, minWidth: 0}}>
                  <span
                    style={{
                      flexShrink: 0,
                      fontSize: compact ? 11 : 12,
                      fontWeight: 900,
                      fontFamily: 'monospace',
                      color: active ? '#050914' : color,
                      backgroundColor: active ? color : `${color}22`,
                      padding: '2px 7px',
                      borderRadius: 6,
                    }}
                  >
                    L{layer.step}
                  </span>
                  <span
                    style={{
                      fontSize: compact ? 16 : 19,
                      fontWeight: 800,
                      color: THEME.textPrimary,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {layer.label}
                  </span>
                </div>
                {layer.sublabel && !compact && (
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      fontFamily: 'monospace',
                      color: active ? color : THEME.textMuted,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {layer.sublabel}
                  </span>
                )}
              </div>

              {layer.items && layer.items.length > 0 && (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 6,
                    marginTop: 4,
                  }}
                >
                  {layer.items.map((item) => (
                    <span
                      key={item}
                      style={{
                        fontSize: compact ? 12 : 14,
                        fontWeight: 700,
                        color: active ? '#F8FAFC' : THEME.textSecondary,
                        backgroundColor: active ? `${color}24` : 'rgba(30, 41, 59, 0.72)',
                        border: `1px solid ${active ? `${color}66` : 'rgba(148, 163, 184, 0.22)'}`,
                        padding: compact ? '2px 7px' : '3px 9px',
                        borderRadius: 7,
                      }}
                    >
                      {item}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom-left active callout pill on 16:9 */}
      {!compact && (activeLayer?.callout || spec.footerNote) && (
        <div
          style={{
            position: 'absolute',
            left: 18,
            bottom: 16,
            maxWidth: 680,
            padding: '8px 14px',
            borderRadius: 12,
            backgroundColor: 'rgba(5, 9, 20, 0.88)',
            border: `1px solid ${activeAccent}55`,
            fontSize: 15,
            fontWeight: 700,
            color: '#F1F5F9',
            pointerEvents: 'none',
          }}
        >
          <span style={{color: activeAccent, marginRight: 8}}>▸</span>
          {activeLayer?.callout ?? spec.footerNote}
        </div>
      )}
    </div>
  );
};
