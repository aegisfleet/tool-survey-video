import type React from 'react';
import {useLayoutEffect, useRef, useState} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {THEME} from '../theme';
import type {DeformableCloth3DSpec, DeformableCloth3DStageItem} from '../types';

export type DeformableCloth3DStageProps = {
  spec: DeformableCloth3DSpec;
  activeLineIndex?: number;
  startFrame?: number;
  compact?: boolean;
};

type ClothEngineHandle = {
  renderAt: (frame: number, activeStageIdx: number) => void;
  dispose: () => void;
};

const STAGE_ACCENTS = [
  {
    hex: 0x38bdf8,
    css: '#38BDF8',
    bg: 'rgba(56, 189, 248, 0.16)',
    border: 'rgba(56, 189, 248, 0.72)',
    text: '#7DD3FC',
  },
  {
    hex: 0xa78bfa,
    css: '#A78BFA',
    bg: 'rgba(167, 139, 250, 0.16)',
    border: 'rgba(167, 139, 250, 0.72)',
    text: '#DDD6FE',
  },
  {
    hex: 0x10b981,
    css: '#10B981',
    bg: 'rgba(16, 185, 129, 0.16)',
    border: 'rgba(16, 185, 129, 0.72)',
    text: '#6EE7B7',
  },
  {
    hex: 0x22d3ee,
    css: '#22D3EE',
    bg: 'rgba(34, 211, 238, 0.16)',
    border: 'rgba(34, 211, 238, 0.72)',
    text: '#67E8F9',
  },
];

function createStudioEnv(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x050914);

  const addPanel = (
    w: number,
    h: number,
    color: number,
    intensity: number,
    pos: [number, number, number],
  ) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(intensity),
        side: THREE.DoubleSide,
      }),
    );
    mesh.position.set(...pos);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
  };

  addPanel(14, 14, 0x38bdf8, 2.0, [-7, 9, 5]);
  addPanel(14, 14, 0xa78bfa, 1.8, [7, 8, -5]);
  addPanel(10, 10, 0x10b981, 1.3, [0, 11, 2]);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

function buildClothEngine(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
): ClothEngineHandle {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setSize(width, height, false);
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x060a16);
  scene.fog = new THREE.FogExp2(0x060a16, 0.045);

  const envTex = createStudioEnv(renderer);
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
  camera.position.set(0, 4.4, 7.6);
  camera.lookAt(0, 0.35, 0);

  // Studio lights
  const keyLight = new THREE.DirectionalLight(0xe0f2fe, 2.2);
  keyLight.position.set(6, 9, 6);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xa78bfa, 1.7);
  rimLight.position.set(-7, 5, -5);
  scene.add(rimLight);

  const underLight = new THREE.PointLight(0x10b981, 1.8, 12);
  underLight.position.set(0, -1.8, 2.2);
  scene.add(underLight);

  // Floor perspective grid
  const grid = new THREE.GridHelper(18, 24, 0x1e3a5f, 0x0f1d33);
  grid.position.y = -2.1;
  scene.add(grid);

  // Collision sphere (brushed dark titanium core)
  const SPHERE_RADIUS = 1.28;
  const sphereGeo = new THREE.SphereGeometry(SPHERE_RADIUS, 48, 48);
  const sphereMat = new THREE.MeshPhysicalMaterial({
    color: 0x111c33,
    metalness: 0.85,
    roughness: 0.22,
    clearcoat: 0.8,
    clearcoatRoughness: 0.15,
  });
  const sphereMesh = new THREE.Mesh(sphereGeo, sphereMat);
  sphereMesh.position.set(0, -0.1, 0);
  scene.add(sphereMesh);

  // DAT Penetration-Free Safety Guardrail Rings around sphere
  const shieldRingGeo = new THREE.TorusGeometry(SPHERE_RADIUS + 0.16, 0.028, 16, 96);
  const shieldRingMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.78,
  });
  const shieldRing1 = new THREE.Mesh(shieldRingGeo, shieldRingMat);
  shieldRing1.rotation.x = Math.PI / 2;
  shieldRing1.position.y = -0.1;
  scene.add(shieldRing1);

  const shieldRing2 = new THREE.Mesh(
    new THREE.TorusGeometry(SPHERE_RADIUS + 0.28, 0.018, 12, 96),
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.45,
    }),
  );
  shieldRing2.rotation.x = Math.PI / 2.6;
  shieldRing2.position.y = -0.1;
  scene.add(shieldRing2);

  // Deformable Cloth Mesh (36x36 vertices = 2,592 triangles)
  const SEG = 36;
  const SIZE = 5.6;
  const clothGeo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  clothGeo.rotateX(-Math.PI / 2);

  const posAttr = clothGeo.attributes.position as THREE.BufferAttribute;
  const baseX = new Float32Array(posAttr.count);
  const baseZ = new Float32Array(posAttr.count);
  const colors = new Float32Array(posAttr.count * 3);
  for (let i = 0; i < posAttr.count; i++) {
    baseX[i] = posAttr.getX(i);
    baseZ[i] = posAttr.getZ(i);
    colors[i * 3] = 0.2;
    colors[i * 3 + 1] = 0.75;
    colors[i * 3 + 2] = 0.96;
  }
  clothGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const clothMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    metalness: 0.18,
    roughness: 0.34,
    clearcoat: 0.45,
    clearcoatRoughness: 0.28,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.93,
  });
  const clothMesh = new THREE.Mesh(clothGeo, clothMat);
  scene.add(clothMesh);

  // Neon wireframe overlay showing triangle mesh topology & GNN pulses
  const wireMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    wireframe: true,
    transparent: true,
    opacity: 0.28,
  });
  const wireMesh = new THREE.Mesh(clothGeo, wireMat);
  wireMesh.position.y = 0.012;
  scene.add(wireMesh);

  // Post-processing with controlled UnrealBloomPass
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(width, height), 0.38, 0.34, 0.78);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const colAttr = clothGeo.attributes.color as THREE.BufferAttribute;
  const cBase = new THREE.Color(0x0ea5e9);
  const cHighlight = new THREE.Color(0x34d399);
  const cGnn = new THREE.Color(0xa78bfa);
  const cTmp = new THREE.Color();

  const renderAt = (frame: number, activeStageIdx: number) => {
    const t = frame / 30;

    // Smooth camera orbit (deterministic, never erratic)
    const orbitAngle = Math.sin(t * 0.28) * 0.42;
    camera.position.x = Math.sin(orbitAngle) * 7.8;
    camera.position.z = Math.cos(orbitAngle) * 7.8;
    camera.position.y = 4.2 + Math.sin(t * 0.35) * 0.35;
    camera.lookAt(0, 0.2, 0);

    // Sphere subtle vertical motion to make cloth dynamically slide & drape
    const sphereY = -0.15 + Math.sin(t * 1.15) * 0.26;
    sphereMesh.position.y = sphereY;
    shieldRing1.position.y = sphereY;
    shieldRing2.position.y = sphereY;
    shieldRing1.rotation.z = t * 0.65;
    shieldRing2.rotation.y = -t * 0.52;

    // Stage-driven visual emphasis
    const datBoost = activeStageIdx === 2 ? 1.0 : 0.45;
    shieldRingMat.opacity = 0.42 + datBoost * 0.48;
    shieldRingMat.color.setHex(activeStageIdx === 2 ? 0x34d399 : 0x22d3ee);
    wireMat.color.setHex(STAGE_ACCENTS[activeStageIdx % STAGE_ACCENTS.length].hex);
    wireMat.opacity = activeStageIdx === 1 ? 0.44 : 0.26;

    const twistStrength = activeStageIdx === 3 ? 0.42 : 0.14;
    const drapeDepth = 1.65 + Math.sin(t * 0.9) * 0.14;
    const safeR = SPHERE_RADIUS + 0.12; // DAT penetration-free clearance

    for (let i = 0; i < posAttr.count; i++) {
      const x0 = baseX[i];
      const z0 = baseZ[i];
      const r = Math.hypot(x0, z0);
      const angle = Math.atan2(z0, x0);

      // Gentle radial swirl during twist/generalize stage
      const swirl = twistStrength * Math.sin(t * 1.2 - r * 0.45) * Math.min(1, r / 2.2);
      const cosS = Math.cos(swirl);
      const sinS = Math.sin(swirl);
      const x = x0 * cosS - z0 * sinS;
      const z = x0 * sinS + z0 * cosS;

      // Cloth drape catenary + harmonic fold pleats + traveling GNN wave
      const foldFreq = 6.0;
      const foldAmp = 0.18 * Math.min(1, Math.max(0, (r - 0.85) / 1.8));
      const folds = Math.sin(angle * foldFreq + t * 1.1) * foldAmp;
      const ripple = Math.sin(r * 2.6 - t * 3.0) * 0.085;
      const y = 1.48 - r * 0.62 * drapeDepth * 0.55 + folds + ripple;

      // Deterministic DAT penetration-free sphere projection (0 intersections)
      const dx = x;
      const dy = y - sphereY;
      const dz = z;
      const dist = Math.hypot(dx, dy, dz);
      let contactFactor = 0;
      if (dist < safeR && dist > 1e-4) {
        const push = safeR / dist;
        posAttr.setXYZ(i, dx * push, sphereY + dy * push, dz * push);
        contactFactor = 1.0;
      } else {
        posAttr.setXYZ(i, x, y, z);
        contactFactor = Math.max(0, 1 - (dist - safeR) / 0.65);
      }

      // Vertex color shading: contact zone glows emerald (DAT), wave pulses violet (GNN)
      const wavePulse = 0.5 + 0.5 * Math.sin(r * 3.2 - t * 4.2);
      if (activeStageIdx === 1) {
        cTmp
          .copy(cBase)
          .lerp(cGnn, wavePulse * 0.72)
          .lerp(cHighlight, contactFactor * 0.5);
      } else if (activeStageIdx === 2) {
        cTmp.copy(cBase).lerp(cHighlight, contactFactor * 0.92);
      } else {
        cTmp
          .copy(cBase)
          .lerp(cGnn, (r / 3.8) * 0.45)
          .lerp(cHighlight, contactFactor * 0.65);
      }
      colAttr.setXYZ(i, cTmp.r, cTmp.g, cTmp.b);
    }

    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    clothGeo.computeVertexNormals();

    composer.render();
  };

  const dispose = () => {
    composer.dispose();
    sphereGeo.dispose();
    sphereMat.dispose();
    shieldRingGeo.dispose();
    shieldRingMat.dispose();
    clothGeo.dispose();
    clothMat.dispose();
    wireMat.dispose();
    envTex.dispose();
    renderer.dispose();
  };

  return {renderAt, dispose};
}

export const DeformableCloth3DStage: React.FC<DeformableCloth3DStageProps> = ({
  spec,
  activeLineIndex = 0,
  startFrame = 0,
  compact = false,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const localFrame = Math.max(0, frame - startFrame);
  const stages: DeformableCloth3DStageItem[] = spec.stages.slice(0, 4);

  let activeStageIdx = 0;
  if (spec.lineStageMap && spec.lineStageMap.length > 0) {
    const mapped = spec.lineStageMap[Math.min(activeLineIndex, spec.lineStageMap.length - 1)];
    if (typeof mapped === 'number' && mapped >= 0 && mapped < stages.length) {
      activeStageIdx = mapped;
    }
  } else if (stages.length > 0) {
    activeStageIdx = Math.floor(localFrame / Math.max(1, fps * 4.0)) % stages.length;
  }

  const canvasW = compact ? 920 : 1240;
  const canvasH = compact ? 330 : 340;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ClothEngineHandle | null>(null);
  const [webglError, setWebglError] = useState(false);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const engine = buildClothEngine(canvas, canvasW, canvasH);
      engineRef.current = engine;
      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch {
      setWebglError(true);
    }
  }, [canvasW, canvasH]);

  useLayoutEffect(() => {
    engineRef.current?.renderAt(localFrame, activeStageIdx);
  }, [localFrame, activeStageIdx]);

  const activeStage = stages[activeStageIdx];
  const activeAccent = STAGE_ACCENTS[activeStageIdx % STAGE_ACCENTS.length];

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        borderRadius: compact ? 18 : 20,
        overflow: 'hidden',
        background: '#060A16',
        border: '1.5px solid rgba(56, 189, 248, 0.45)',
        boxShadow: '0 16px 42px rgba(2, 6, 23, 0.55)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Top Physics Solver HUD Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: compact ? '10px 14px' : '12px 18px',
          background: 'rgba(11, 18, 32, 0.94)',
          borderBottom: '1px solid rgba(56, 189, 248, 0.28)',
          zIndex: 4,
          gap: 10,
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 12, minWidth: 0}}>
          <span
            style={{
              fontFamily: THEME.monoFamily,
              fontSize: compact ? 14 : 15,
              fontWeight: 800,
              letterSpacing: '0.06em',
              color: '#06131F',
              background: '#38BDF8',
              padding: '4px 12px',
              borderRadius: 999,
              flexShrink: 0,
            }}
          >
            {spec.badge ?? 'PHYSICS 3D'}
          </span>
          <span
            style={{
              fontSize: compact ? 21 : 24,
              fontWeight: 900,
              color: '#F8FAFC',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {spec.title}
          </span>
        </div>
        {spec.statusLabel && (
          <span
            style={{
              fontFamily: THEME.monoFamily,
              fontSize: compact ? 13 : 15,
              fontWeight: 800,
              color: '#6EE7B7',
              background: 'rgba(16, 185, 129, 0.16)',
              border: '1px solid rgba(16, 185, 129, 0.55)',
              padding: '4px 12px',
              borderRadius: 999,
              flexShrink: 0,
            }}
          >
            {spec.statusLabel}
          </span>
        )}
      </div>

      {/* 3D WebGL Cloth Viewport */}
      <div
        style={{
          position: 'relative',
          flex: 1,
          minHeight: compact ? 210 : 240,
          overflow: 'hidden',
          background: '#060A16',
        }}
      >
        {!webglError && (
          <canvas
            ref={canvasRef}
            width={canvasW}
            height={canvasH}
            style={{
              width: '100%',
              height: '100%',
              display: 'block',
              objectFit: 'cover',
            }}
          />
        )}
        {/* Floating Active Stage Callout Pill */}
        {activeStage && (
          <div
            style={{
              position: 'absolute',
              left: compact ? 12 : 18,
              bottom: compact ? 10 : 14,
              padding: compact ? '8px 14px' : '10px 18px',
              borderRadius: 14,
              background: 'rgba(6, 10, 22, 0.88)',
              border: `1.5px solid ${activeAccent.border}`,
              backdropFilter: 'blur(8px)',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              maxWidth: '92%',
            }}
          >
            <span
              style={{
                fontFamily: THEME.monoFamily,
                fontSize: compact ? 14 : 15,
                fontWeight: 900,
                color: activeAccent.text,
                flexShrink: 0,
              }}
            >
              {activeStage.metric ?? `STEP 0${activeStageIdx + 1}`}
            </span>
            <span
              style={{
                fontSize: compact ? 16 : 18,
                fontWeight: 800,
                color: '#F8FAFC',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {activeStage.callout ?? activeStage.sublabel}
            </span>
          </div>
        )}
      </div>

      {/* Bottom 4-Stage Solver Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${Math.max(1, stages.length)}, minmax(0, 1fr))`,
          gap: compact ? 8 : 10,
          padding: compact ? '10px 12px' : '12px 16px',
          background: 'rgba(11, 18, 32, 0.96)',
          borderTop: '1px solid rgba(56, 189, 248, 0.24)',
        }}
      >
        {stages.map((st, idx) => {
          const isActive = idx === activeStageIdx;
          const acc = STAGE_ACCENTS[idx % STAGE_ACCENTS.length];
          return (
            <div
              key={st.label}
              style={{
                padding: compact ? '8px 10px' : '10px 12px',
                borderRadius: 12,
                background: isActive ? acc.bg : 'rgba(15, 23, 42, 0.72)',
                border: `1.5px solid ${isActive ? acc.border : 'rgba(148, 163, 184, 0.22)'}`,
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 6,
                }}
              >
                <span
                  style={{
                    fontSize: compact ? 15 : 17,
                    fontWeight: 900,
                    color: isActive ? '#FFFFFF' : '#CBD5E1',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {st.label}
                </span>
              </div>
              <span
                style={{
                  fontSize: compact ? 13 : 14,
                  fontWeight: 700,
                  color: isActive ? acc.text : '#94A3B8',
                  lineHeight: 1.3,
                  overflow: 'hidden',
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                }}
              >
                {st.sublabel}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
