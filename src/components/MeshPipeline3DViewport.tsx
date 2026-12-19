import type React from 'react';
import {useLayoutEffect, useRef, useState} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {THEME} from '../theme';
import type {MeshPipeline3DSpec} from '../types';

export type MeshPipeline3DViewportProps = {
  spec: MeshPipeline3DSpec;
  activeLineIndex?: number;
  startFrame?: number;
  compact?: boolean;
};

const DEFAULT_STAGES = [
  {
    id: 'shape',
    step: '01',
    label: '形状生成',
    sublabel: 'H3.5 · MAX 5M FACES',
    accent: '#A78BFA',
  },
  {
    id: 'quad',
    step: '02',
    label: 'クアッド最適化',
    sublabel: 'P2.0 · NATIVE QUAD',
    accent: '#38BDF8',
  },
  {
    id: 'pbr',
    step: '03',
    label: '8K PBR 質感',
    sublabel: 'TEXTURE V3.5 · PBR',
    accent: '#FBBF24',
  },
  {
    id: 'rig',
    step: '04',
    label: '自動リギング',
    sublabel: 'RIGGING V3.0 · PRINT OK',
    accent: '#34D399',
  },
] as const;

type EngineHandle = {
  renderAt: (frame: number, stageIndex: number) => void;
  dispose: () => void;
};

function createViewportEnv(renderer: THREE.WebGLRenderer): THREE.Texture {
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

  addPanel(14, 2.2, 0xffffff, 2.6, [0, 9, 3]);
  addPanel(8, 10, 0x38bdf8, 2.0, [-9, 2.5, 3]);
  addPanel(8, 10, 0xa78bfa, 1.8, [9, 3, -2]);
  addPanel(12, 2.4, 0xfbbf24, 1.7, [0, 1.5, -9]);
  addPanel(16, 16, 0x0f172a, 0.7, [0, -8, 0]);

  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  return rt.texture;
}

function createMeshPipelineEngine(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  fps: number,
  compact: boolean,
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
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x060913);
  scene.fog = new THREE.FogExp2(0x060913, 0.048);

  const camera = new THREE.PerspectiveCamera(compact ? 40 : 35, width / height, 0.1, 80);
  const envTex = createViewportEnv(renderer);
  scene.environment = envTex;

  // Studio 3-point lighting
  const keyLight = new THREE.DirectionalLight(0xf0f9ff, 2.2);
  keyLight.position.set(4.5, 8.5, 6.0);
  scene.add(keyLight);

  const rimCyan = new THREE.PointLight(0x38bdf8, 13, 20, 1.6);
  rimCyan.position.set(-4.8, 3.0, 2.8);
  scene.add(rimCyan);

  const rimViolet = new THREE.PointLight(0xa78bfa, 12, 20, 1.6);
  rimViolet.position.set(4.8, 2.8, -2.5);
  scene.add(rimViolet);

  const fillGold = new THREE.PointLight(0xfbbf24, 8, 16, 1.6);
  fillGold.position.set(0, -1.2, 4.2);
  scene.add(fillGold);

  // Turntable pedestal & studio floor grid
  const turntable = new THREE.Group();
  turntable.position.set(0, -0.35, 0);
  scene.add(turntable);

  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    metalness: 0.9,
    roughness: 0.22,
    envMapIntensity: 1.8,
  });
  const baseDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 2.15, 0.16, 64), baseMat);
  baseDisc.position.y = -1.28;
  turntable.add(baseDisc);

  const baseRingMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x38bdf8).multiplyScalar(1.8),
  });
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(2.04, 0.018, 12, 128), baseRingMat);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = -1.2;
  turntable.add(baseRing);

  // Subtle floor grid
  const floorMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec3 vWorldPos;
      void main() {
        vec2 p = vWorldPos.xz;
        float dist = length(p);
        vec2 g = abs(fract(p - 0.5) - 0.5) / max(fwidth(p), vec2(0.001));
        float line = 1.0 - min(min(g.x, g.y), 1.0);
        float fade = exp(-dist * 0.14);
        vec3 col = vec3(0.22, 0.65, 0.95) * line * 0.20 * fade;
        gl_FragColor = vec4(col, clamp(line * 0.32 * fade, 0.0, 0.55));
      }
    `,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.72;
  scene.add(floor);

  // Sculpted Hero 3D Character/Mecha Guardian Bust (built cleanly from multi-part PBR meshes)
  const modelRoot = new THREE.Group();
  turntable.add(modelRoot);

  // Shared materials that dynamically morph across the 4 stages
  const clayMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.08,
    roughness: 0.72,
    envMapIntensity: 0.9,
  });

  const pbrArmorMat = new THREE.MeshPhysicalMaterial({
    color: 0x16243d,
    metalness: 0.92,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    iridescence: 0.78,
    iridescenceIOR: 1.4,
    envMapIntensity: 2.3,
  });

  const pbrTrimMat = new THREE.MeshPhysicalMaterial({
    color: 0xd97706,
    metalness: 0.96,
    roughness: 0.16,
    clearcoat: 0.8,
    envMapIntensity: 2.2,
  });

  const xrayMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f1f3a,
    metalness: 0.2,
    roughness: 0.1,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    envMapIntensity: 1.4,
  });

  const visorMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x38bdf8).multiplyScalar(2.2),
  });

  const quadWireMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.0,
  });

  type PartRecord = {
    mesh: THREE.Mesh;
    wire: THREE.LineSegments;
    isTrim?: boolean;
  };
  const parts: PartRecord[] = [];

  const addSculptedPart = (
    geo: THREE.BufferGeometry,
    pos: [number, number, number],
    rot: [number, number, number] = [0, 0, 0],
    scale: [number, number, number] = [1, 1, 1],
    isTrim = false,
  ) => {
    const mesh = new THREE.Mesh(geo, clayMat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    mesh.scale.set(...scale);
    modelRoot.add(mesh);

    const wireGeo = new THREE.WireframeGeometry(geo);
    const wire = new THREE.LineSegments(wireGeo, quadWireMat);
    wire.position.copy(mesh.position);
    wire.rotation.copy(mesh.rotation);
    wire.scale.copy(mesh.scale).multiplyScalar(1.004);
    modelRoot.add(wire);

    parts.push({mesh, wire, isTrim});
    return mesh;
  };

  // Sculpted Torso Core + Chest Plate
  addSculptedPart(new THREE.CylinderGeometry(0.62, 0.44, 1.05, 16, 4), [0, -0.15, 0]);
  addSculptedPart(new THREE.BoxGeometry(1.18, 0.56, 0.78, 4, 3, 3), [0, 0.16, 0.06]);
  // Sculpted Collar / Neck
  addSculptedPart(
    new THREE.CylinderGeometry(0.24, 0.32, 0.34, 16, 2),
    [0, 0.58, 0],
    [0, 0, 0],
    [1, 1, 1],
    true,
  );
  // Sculpted Helmet Head + Crest
  addSculptedPart(
    new THREE.SphereGeometry(0.46, 20, 16),
    [0, 0.98, 0.02],
    [0, 0, 0],
    [0.95, 1.06, 1.05],
  );
  addSculptedPart(
    new THREE.BoxGeometry(0.14, 0.44, 0.64, 2, 2, 3),
    [0, 1.32, 0.0],
    [0.12, 0, 0],
    [1, 1, 1],
    true,
  );
  // Left & Right Sculpted Pauldrons (Shoulder Armor)
  addSculptedPart(
    new THREE.SphereGeometry(0.44, 16, 12),
    [-0.88, 0.34, 0],
    [0, 0, 0.32],
    [1.15, 0.85, 0.95],
  );
  addSculptedPart(
    new THREE.SphereGeometry(0.44, 16, 12),
    [0.88, 0.34, 0],
    [0, 0, -0.32],
    [1.15, 0.85, 0.95],
  );
  // Upper Arms
  addSculptedPart(
    new THREE.CapsuleGeometry(0.2, 0.62, 8, 12),
    [-1.02, -0.22, 0.04],
    [0.08, 0, 0.16],
  );
  addSculptedPart(
    new THREE.CapsuleGeometry(0.2, 0.62, 8, 12),
    [1.02, -0.22, 0.04],
    [0.08, 0, -0.16],
  );
  // Chest Core Emblem & Visor (emissive accent)
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.13, 0.36), visorMat);
  visor.position.set(0, 1.0, 0.32);
  modelRoot.add(visor);
  const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 1), visorMat);
  chestCore.position.set(0, 0.18, 0.46);
  modelRoot.add(chestCore);

  // Stage 04 Internal Auto-Rigging Skeleton (Articulated Bones + Glowing Joints)
  const rigGroup = new THREE.Group();
  modelRoot.add(rigGroup);
  const jointMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x34d399).multiplyScalar(2.4),
  });
  const boneMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xfbbf24).multiplyScalar(1.9),
  });

  const jointCoords: Array<[number, number, number]> = [
    [0, -0.78, 0], // pelvis
    [0, -0.15, 0], // spine
    [0, 0.35, 0], // chest
    [0, 0.64, 0], // neck
    [0, 1.02, 0], // head
    [-0.78, 0.34, 0], // L shoulder
    [-1.06, -0.28, 0.04], // L elbow
    [0.78, 0.34, 0], // R shoulder
    [1.06, -0.28, 0.04], // R elbow
  ];
  for (const jc of jointCoords) {
    const jMesh = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 16), jointMat);
    jMesh.position.set(...jc);
    rigGroup.add(jMesh);
  }
  const bonePairs: Array<[number, number]> = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    [2, 5],
    [5, 6],
    [2, 7],
    [7, 8],
  ];
  for (const [aIdx, bIdx] of bonePairs) {
    const a = new THREE.Vector3(...jointCoords[aIdx]);
    const b = new THREE.Vector3(...jointCoords[bIdx]);
    const dir = b.clone().sub(a);
    const len = dir.length();
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.05, len, 8), boneMat);
    cone.position.copy(mid);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    rigGroup.add(cone);
  }
  rigGroup.visible = false;

  // Holographic Vertical Scan Ring (sweeps continuously during Stage 0 & transitions)
  const scanRingMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xa78bfa).multiplyScalar(2.4),
    transparent: true,
    opacity: 0.75,
  });
  const scanRing = new THREE.Mesh(new THREE.TorusGeometry(1.58, 0.015, 10, 128), scanRingMat);
  scanRing.rotation.x = Math.PI / 2;
  turntable.add(scanRing);

  // Subtle floating studio precision halo rings
  const haloMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x38bdf8).multiplyScalar(1.4),
    transparent: true,
    opacity: 0.4,
  });
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.008, 8, 128), haloMat);
  haloRing.position.y = 0.25;
  haloRing.rotation.set(0.35, 0.2, 0.15);
  turntable.add(haloRing);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(width, height), 0.38, 0.32, 0.78));
  composer.addPass(new OutputPass());

  const stageAccents = [
    new THREE.Color(0xa78bfa),
    new THREE.Color(0x38bdf8),
    new THREE.Color(0xfbbf24),
    new THREE.Color(0x34d399),
  ];

  const renderAt = (frame: number, stageIndex: number) => {
    const t = frame / fps;
    const st = Math.max(0, Math.min(3, stageIndex));
    const accent = stageAccents[st];

    // Smooth turntable rotation + subtle heroic breathing motion in Rig stage
    modelRoot.rotation.y = t * 0.52;
    modelRoot.position.y = st === 3 ? Math.sin(t * 3.2) * 0.06 : Math.sin(t * 1.4) * 0.025;
    haloRing.rotation.z = t * 0.28;
    haloRing.rotation.x = 0.35 + Math.sin(t * 0.5) * 0.1;

    // Update base ring & scan ring color to active stage
    baseRingMat.color.copy(accent).multiplyScalar(1.85);
    haloMat.color.copy(accent).multiplyScalar(1.4);
    scanRingMat.color.copy(accent).multiplyScalar(2.3);
    scanRing.position.y = -1.0 + ((t * 0.85) % 1) * 2.55;
    scanRingMat.opacity = st === 0 || st === 1 ? 0.78 : 0.25;

    // Apply stage-specific shading modes
    for (const part of parts) {
      if (st === 0) {
        // 01 Shape Gen: Studio clay
        part.mesh.material = clayMat;
        part.wire.visible = false;
      } else if (st === 1) {
        // 02 Quad Topology: Dark obsidian + bright cyan quad wireframe
        part.mesh.material = baseMat;
        part.wire.visible = true;
        quadWireMat.opacity = 0.72;
        quadWireMat.color.setHex(0x38bdf8);
      } else if (st === 2) {
        // 03 8K PBR Texture: Full chrome-obsidian & gold clearcoat PBR
        part.mesh.material = part.isTrim ? pbrTrimMat : pbrArmorMat;
        part.wire.visible = false;
      } else {
        // 04 Auto Rigging: Translucent X-Ray shell revealing articulated glowing skeleton
        part.mesh.material = xrayMat;
        part.wire.visible = true;
        quadWireMat.opacity = 0.22;
        quadWireMat.color.setHex(0x34d399);
      }
    }

    visor.visible = st >= 2;
    chestCore.visible = st >= 2;
    visorMat.color.copy(st === 3 ? stageAccents[3] : stageAccents[1]).multiplyScalar(2.2);
    rigGroup.visible = st === 3;

    // Camera subtle cinematic orbit
    const camZ = compact ? 5.9 : 5.1;
    const camX = Math.sin(t * 0.24) * 0.55;
    const camY = 0.42 + Math.cos(t * 0.2) * 0.14;
    camera.position.set(camX, camY, camZ);
    camera.lookAt(0, 0.08, 0);

    composer.render();
  };

  const dispose = () => {
    composer.dispose();
    envTex.dispose();
    renderer.dispose();
  };

  return {renderAt, dispose};
}

export const MeshPipeline3DViewport: React.FC<MeshPipeline3DViewportProps> = ({
  spec,
  activeLineIndex = 0,
  startFrame = 0,
  compact = false,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const localFrame = Math.max(0, frame - startFrame);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<EngineHandle | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const stages = spec.stages && spec.stages.length === 4 ? spec.stages : DEFAULT_STAGES;
  const stageIndex =
    spec.stageByLine && spec.stageByLine.length > 0
      ? (spec.stageByLine[Math.min(activeLineIndex, spec.stageByLine.length - 1)] ?? 0)
      : Math.floor((localFrame / Math.max(1, fps * 3.5)) % 4);
  const activeStage = stages[Math.max(0, Math.min(3, stageIndex))];

  const canvasW = compact ? 860 : 1280;
  const canvasH = compact ? 370 : 440;

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const engine = createMeshPipelineEngine(canvas, canvasW, canvasH, fps, compact);
      engineRef.current = engine;
      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch {
      setWebglFailed(true);
      return undefined;
    }
  }, [canvasW, canvasH, fps, compact]);

  useLayoutEffect(() => {
    engineRef.current?.renderAt(localFrame, stageIndex);
  }, [localFrame, stageIndex]);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        borderRadius: compact ? 18 : 22,
        overflow: 'hidden',
        background: '#060913',
        border: `1.5px solid ${activeStage.accent}66`,
        boxShadow: `0 22px 60px rgba(0,0,0,0.62), 0 0 36px ${activeStage.accent}22`,
        width: '100%',
      }}
    >
      {/* Top Studio Viewport Header Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: compact ? '10px 16px' : '12px 22px',
          background: 'rgba(10, 15, 28, 0.96)',
          borderBottom: '1px solid rgba(148, 163, 184, 0.16)',
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: 99,
              background: activeStage.accent,
              boxShadow: `0 0 10px ${activeStage.accent}`,
            }}
          />
          <span
            style={{
              fontFamily: THEME.monoFamily,
              fontSize: compact ? 14 : 17,
              fontWeight: 800,
              color: '#F8FAFC',
              letterSpacing: '0.08em',
            }}
          >
            {spec.title ?? '3D PIPELINE VIEWPORT'}
          </span>
        </div>

        <span
          style={{
            fontFamily: THEME.monoFamily,
            fontSize: compact ? 13 : 15,
            fontWeight: 800,
            color: activeStage.accent,
            background: `${activeStage.accent}1A`,
            border: `1px solid ${activeStage.accent}66`,
            padding: compact ? '4px 10px' : '5px 14px',
            borderRadius: 999,
            letterSpacing: '0.06em',
          }}
        >
          {activeStage.sublabel}
        </span>
      </div>

      {/* Live Three.js WebGL 3D Canvas */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: canvasH,
          background: '#060913',
        }}
      >
        {!webglFailed ? (
          <canvas
            ref={canvasRef}
            width={canvasW}
            height={canvasH}
            style={{width: '100%', height: '100%', display: 'block'}}
          />
        ) : (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#94A3B8',
              fontFamily: THEME.monoFamily,
              fontSize: 18,
            }}
          >
            WEBGL 3D VIEWPORT ({activeStage.label})
          </div>
        )}

        {/* Active Stage Floating Callout Pill */}
        <div
          style={{
            position: 'absolute',
            left: compact ? 14 : 22,
            bottom: compact ? 12 : 18,
            background: 'rgba(6, 10, 20, 0.82)',
            border: `1.5px solid ${activeStage.accent}88`,
            borderRadius: 12,
            padding: compact ? '6px 12px' : '8px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <span
            style={{
              fontFamily: THEME.monoFamily,
              fontSize: compact ? 13 : 16,
              fontWeight: 900,
              color: activeStage.accent,
            }}
          >
            STEP {activeStage.step}
          </span>
          <span
            style={{
              fontSize: compact ? 17 : 22,
              fontWeight: 900,
              color: '#FFFFFF',
            }}
          >
            {activeStage.label}
          </span>
        </div>
      </div>

      {/* Bottom 4-Stage Pipeline Stepper */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: compact ? 6 : 10,
          padding: compact ? '10px 12px' : '12px 18px',
          background: 'rgba(8, 12, 22, 0.98)',
          borderTop: '1px solid rgba(148, 163, 184, 0.14)',
        }}
      >
        {stages.map((st, idx) => {
          const isActive = idx === stageIndex;
          return (
            <div
              key={st.id}
              style={{
                borderRadius: 10,
                padding: compact ? '7px 8px' : '9px 12px',
                background: isActive ? `${st.accent}22` : 'rgba(15, 23, 42, 0.6)',
                border: `1.5px solid ${isActive ? st.accent : 'rgba(148, 163, 184, 0.15)'}`,
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
              }}
            >
              <span
                style={{
                  fontFamily: THEME.monoFamily,
                  fontSize: compact ? 11 : 13,
                  fontWeight: 800,
                  color: isActive ? st.accent : '#64748B',
                }}
              >
                {st.step}
              </span>
              <span
                style={{
                  fontSize: compact ? 14 : 18,
                  fontWeight: 800,
                  color: isActive ? '#FFFFFF' : '#94A3B8',
                  whiteSpace: 'nowrap',
                }}
              >
                {st.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
