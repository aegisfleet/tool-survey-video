import type React from 'react';
import {useLayoutEffect, useRef, useState} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {THEME} from '../theme';
import type {SecurityRadar3DNode, SecurityRadar3DSpec, SecurityRadar3DTone} from '../types';

export type SecurityRadar3DProps = {
  spec: SecurityRadar3DSpec;
  activeLineIndex?: number;
  startFrame?: number;
  compact?: boolean;
};

type RadarEngineHandle = {
  renderAt: (frame: number, activeNodeIdx: number) => void;
  dispose: () => void;
};

const TONE_COLORS: Record<
  SecurityRadar3DTone,
  {hex: number; css: string; bg: string; border: string; text: string}
> = {
  critical: {
    hex: 0xf43f5e,
    css: '#F43F5E',
    bg: 'rgba(244, 63, 94, 0.16)',
    border: 'rgba(244, 63, 94, 0.72)',
    text: '#FDA4AF',
  },
  warn: {
    hex: 0xf59e0b,
    css: '#F59E0B',
    bg: 'rgba(245, 158, 11, 0.16)',
    border: 'rgba(245, 158, 11, 0.68)',
    text: '#FCD34D',
  },
  info: {
    hex: 0x22d3ee,
    css: '#22D3EE',
    bg: 'rgba(34, 211, 238, 0.16)',
    border: 'rgba(34, 211, 238, 0.68)',
    text: '#67E8F9',
  },
  safe: {
    hex: 0x10b981,
    css: '#10B981',
    bg: 'rgba(16, 185, 129, 0.16)',
    border: 'rgba(16, 185, 129, 0.68)',
    text: '#6EE7B7',
  },
};

function createRadarEnv(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x050814);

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

  addPanel(14, 14, 0xf43f5e, 1.8, [-6, 8, 4]);
  addPanel(14, 14, 0x22d3ee, 2.0, [6, 7, -4]);
  addPanel(10, 10, 0x38bdf8, 1.2, [0, 10, 0]);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

function buildRadarEngine(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  nodes: SecurityRadar3DNode[],
): RadarEngineHandle {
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
  scene.background = new THREE.Color(0x070a14);
  scene.fog = new THREE.FogExp2(0x070a14, 0.042);

  const envTex = createRadarEnv(renderer);
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
  camera.position.set(0, 6.2, 8.8);
  camera.lookAt(0, 0.15, 0);

  // Studio lights
  const amb = new THREE.AmbientLight(0x94a3b8, 0.55);
  scene.add(amb);
  const keyLight = new THREE.DirectionalLight(0xffe4e6, 1.6);
  keyLight.position.set(5, 9, 6);
  scene.add(keyLight);
  const rimLight = new THREE.PointLight(0x22d3ee, 3.2, 22);
  rimLight.position.set(-5, 4, -4);
  scene.add(rimLight);
  const coreLight = new THREE.PointLight(0xf43f5e, 3.6, 16);
  coreLight.position.set(0, 1.8, 0);
  scene.add(coreLight);

  // Dark radar floor disc
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x0b1220,
    metalness: 0.72,
    roughness: 0.34,
  });
  const floorDisc = new THREE.Mesh(new THREE.CylinderGeometry(5.3, 5.5, 0.14, 64), floorMat);
  floorDisc.position.y = -0.08;
  scene.add(floorDisc);

  // Concentric glowing radar rings
  const ringRadii = [1.35, 2.55, 3.75, 4.95];
  for (let i = 0; i < ringRadii.length; i++) {
    const r = ringRadii[i];
    const ringGeo = new THREE.RingGeometry(r - 0.022, r + 0.022, 96);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xf43f5e : 0x22d3ee,
      transparent: true,
      opacity: i === ringRadii.length - 1 ? 0.55 : 0.32,
      side: THREE.DoubleSide,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.y = 0.01;
    scene.add(ringMesh);
  }

  // Crosshair axes on radar floor
  for (let a = 0; a < 6; a++) {
    const angle = (a * Math.PI) / 3;
    const lineGeo = new THREE.PlaneGeometry(9.8, 0.02);
    lineGeo.rotateX(-Math.PI / 2);
    lineGeo.rotateY(angle);
    const lineMat = new THREE.MeshBasicMaterial({
      color: 0x334155,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    const lineMesh = new THREE.Mesh(lineGeo, lineMat);
    lineMesh.position.y = 0.008;
    scene.add(lineMesh);
  }

  // Rotating radar sweep group (translucent wedge + bright laser edge)
  const sweepGroup = new THREE.Group();
  sweepGroup.position.y = 0.03;
  const wedgeGeo = new THREE.CircleGeometry(4.92, 36, 0, Math.PI * 0.28);
  wedgeGeo.rotateX(-Math.PI / 2);
  const wedgeMat = new THREE.MeshBasicMaterial({
    color: 0xf43f5e,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  sweepGroup.add(new THREE.Mesh(wedgeGeo, wedgeMat));

  const beamGeo = new THREE.PlaneGeometry(4.92, 0.06);
  beamGeo.rotateX(-Math.PI / 2);
  beamGeo.translate(2.46, 0.01, 0);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xff6b81,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  sweepGroup.add(new THREE.Mesh(beamGeo, beamMat));
  scene.add(sweepGroup);

  // Central hexagonal proxy shield core
  const coreGroup = new THREE.Group();
  const coreBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.84, 0.42, 6),
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.85,
      roughness: 0.22,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.25,
    }),
  );
  coreBase.position.y = 0.22;
  coreGroup.add(coreBase);

  const coreCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.46, 0),
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.4,
      metalness: 0.4,
      roughness: 0.15,
    }),
  );
  coreCrystal.position.y = 0.98;
  coreGroup.add(coreCrystal);

  const coreOrbitRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.028, 12, 48),
    new THREE.MeshBasicMaterial({color: 0xf43f5e, transparent: true, opacity: 0.85}),
  );
  coreOrbitRing.position.y = 0.92;
  coreOrbitRing.rotation.x = Math.PI * 0.38;
  coreGroup.add(coreOrbitRing);
  scene.add(coreGroup);

  // Target nodes arranged radially around core
  const nodeCount = Math.max(1, nodes.length);
  type NodeRig = {
    pillar: THREE.Mesh;
    pillarMat: THREE.MeshStandardMaterial;
    halo: THREE.Mesh;
    haloMat: THREE.MeshBasicMaterial;
    beacon: THREE.Mesh;
    packet: THREE.Mesh;
    angle: number;
    radius: number;
    baseHex: number;
  };
  const nodeRigs: NodeRig[] = [];

  for (let i = 0; i < nodeCount; i++) {
    const node = nodes[i];
    const toneStyle = TONE_COLORS[node.tone ?? 'info'] ?? TONE_COLORS.info;
    // Distribute evenly in front-biased arc so all nodes read cleanly in perspective
    const angle = -Math.PI * 0.78 + (i / Math.max(1, nodeCount - 1)) * (Math.PI * 1.56);
    const radius = 3.25;
    const nx = Math.cos(angle) * radius;
    const nz = Math.sin(angle) * radius;

    // Pedestal base
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.56, 0.18, 24),
      new THREE.MeshStandardMaterial({
        color: 0x162033,
        metalness: 0.78,
        roughness: 0.3,
      }),
    );
    ped.position.set(nx, 0.09, nz);
    scene.add(ped);

    // Rising translucent pillar
    const pillarMat = new THREE.MeshStandardMaterial({
      color: toneStyle.hex,
      emissive: toneStyle.hex,
      emissiveIntensity: 0.45,
      metalness: 0.35,
      roughness: 0.25,
      transparent: true,
      opacity: 0.85,
    });
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.0, 24), pillarMat);
    pillar.position.set(nx, 0.65, nz);
    scene.add(pillar);

    // Top beacon crystal
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 20, 20),
      new THREE.MeshBasicMaterial({color: toneStyle.hex}),
    );
    beacon.position.set(nx, 1.35, nz);
    scene.add(beacon);

    // Floor halo ring
    const haloGeo = new THREE.RingGeometry(0.55, 0.68, 36);
    haloGeo.rotateX(-Math.PI / 2);
    const haloMat = new THREE.MeshBasicMaterial({
      color: toneStyle.hex,
      transparent: true,
      opacity: 0.4,
      side: THREE.DoubleSide,
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.set(nx, 0.03, nz);
    scene.add(halo);

    // Radial fiber link between core and node
    const linkLen = radius - 0.85;
    const linkGeo = new THREE.PlaneGeometry(linkLen, 0.045);
    linkGeo.rotateX(-Math.PI / 2);
    const linkMesh = new THREE.Mesh(
      linkGeo,
      new THREE.MeshBasicMaterial({
        color: toneStyle.hex,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
      }),
    );
    linkMesh.position.set(
      Math.cos(angle) * (0.85 + linkLen / 2),
      0.025,
      Math.sin(angle) * (0.85 + linkLen / 2),
    );
    linkMesh.rotation.y = -angle;
    scene.add(linkMesh);

    // Traveling intercepted packet sphere
    const packet = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 14, 14),
      new THREE.MeshBasicMaterial({color: 0xffffff}),
    );
    packet.position.set(0, 0.25, 0);
    scene.add(packet);

    nodeRigs.push({
      pillar,
      pillarMat,
      halo,
      haloMat,
      beacon,
      packet,
      angle,
      radius,
      baseHex: toneStyle.hex,
    });
  }

  // Post-processing bloom
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(width, height), 0.55, 0.42, 0.72);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const renderAt = (frame: number, activeNodeIdx: number) => {
    const t = frame / 30;
    // Smooth deterministic radar sweep rotation
    sweepGroup.rotation.y = -t * 1.15;

    // Central core gentle levitation + rotation
    coreCrystal.rotation.y = t * 1.1;
    coreCrystal.position.y = 0.98 + Math.sin(t * 2.4) * 0.08;
    coreOrbitRing.rotation.z = t * 0.9;

    // Subtle deterministic camera drift
    camera.position.x = Math.sin(t * 0.38) * 0.75;
    camera.position.y = 6.1 + Math.cos(t * 0.28) * 0.22;
    camera.lookAt(0, 0.35, 0.2);

    for (let i = 0; i < nodeRigs.length; i++) {
      const rig = nodeRigs[i];
      const isActive = i === activeNodeIdx;
      const targetScaleY = isActive ? 1.55 + Math.sin(t * 4.2) * 0.1 : 0.72;
      rig.pillar.scale.y = targetScaleY;
      rig.pillar.position.y = 0.18 + targetScaleY * 0.5;
      rig.pillarMat.emissiveIntensity = isActive ? 1.45 : 0.32;
      rig.pillarMat.opacity = isActive ? 0.95 : 0.55;

      rig.beacon.position.y = 0.18 + targetScaleY + 0.22 + (isActive ? Math.sin(t * 5) * 0.06 : 0);
      const bScale = isActive ? 1.35 : 0.8;
      rig.beacon.scale.set(bScale, bScale, bScale);

      const haloPulse = isActive ? 1.05 + ((t * 1.2) % 0.55) : 0.95;
      rig.halo.scale.set(haloPulse, haloPulse, 1);
      rig.haloMat.opacity = isActive ? Math.max(0.15, 0.85 - ((t * 1.2) % 0.55)) : 0.24;

      // Packet streams between core and node (faster & brighter on active node)
      const speed = isActive ? 1.15 : 0.45;
      const prog = (t * speed + i * 0.27) % 1;
      const dist = 0.85 + prog * (rig.radius - 0.85);
      rig.packet.position.set(
        Math.cos(rig.angle) * dist,
        0.24 + Math.sin(prog * Math.PI) * 0.28,
        Math.sin(rig.angle) * dist,
      );
      const pScale = isActive ? 1.25 : 0.65;
      rig.packet.scale.set(pScale, pScale, pScale);
    }

    composer.render();
  };

  const dispose = () => {
    composer.dispose();
    envTex.dispose();
    renderer.dispose();
  };

  return {renderAt, dispose};
}

export const SecurityRadar3D: React.FC<SecurityRadar3DProps> = ({
  spec,
  activeLineIndex = 0,
  startFrame = 0,
  compact = false,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const localFrame = Math.max(0, frame - startFrame);
  const nodes = spec.nodes.slice(0, 5);

  // Resolve active node from explicit lineNodeMap or gentle cycle
  let activeNodeIdx = 0;
  if (spec.lineNodeMap && spec.lineNodeMap.length > 0) {
    const mapped = spec.lineNodeMap[Math.min(activeLineIndex, spec.lineNodeMap.length - 1)];
    if (typeof mapped === 'number' && mapped >= 0 && mapped < nodes.length) {
      activeNodeIdx = mapped;
    }
  } else if (nodes.length > 0) {
    activeNodeIdx = Math.floor(localFrame / Math.max(1, fps * 3.5)) % nodes.length;
  }

  const canvasW = compact ? 920 : 1240;
  const canvasH = compact ? 340 : 340;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<RadarEngineHandle | null>(null);
  const [webglError, setWebglError] = useState(false);

  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const engine = buildRadarEngine(canvas, canvasW, canvasH, nodesRef.current);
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
    engineRef.current?.renderAt(localFrame, activeNodeIdx);
  }, [localFrame, activeNodeIdx]);

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        borderRadius: compact ? 18 : 20,
        overflow: 'hidden',
        background: '#070A14',
        border: '1.5px solid rgba(244, 63, 94, 0.45)',
        boxShadow: '0 16px 42px rgba(2, 6, 23, 0.55)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Top SOC HUD Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: compact ? '10px 14px' : '12px 18px',
          background: 'rgba(11, 18, 32, 0.92)',
          borderBottom: '1px solid rgba(244, 63, 94, 0.28)',
          zIndex: 4,
          gap: 10,
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 12, minWidth: 0}}>
          <span
            style={{
              fontFamily: THEME.monoFamily,
              fontSize: compact ? 15 : 16,
              fontWeight: 800,
              letterSpacing: '0.06em',
              color: '#FFFFFF',
              background: 'rgba(225, 29, 72, 0.88)',
              border: '1px solid rgba(251, 113, 133, 0.85)',
              padding: '4px 12px',
              borderRadius: 999,
              flexShrink: 0,
            }}
          >
            {spec.badge ?? 'RADAR SCAN'}
          </span>
          <span
            style={{
              fontSize: compact ? 22 : 25,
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
              fontSize: compact ? 14 : 15,
              fontWeight: 800,
              color: '#67E8F9',
              background: 'rgba(34, 211, 238, 0.14)',
              border: '1px solid rgba(34, 211, 238, 0.5)',
              padding: '4px 12px',
              borderRadius: 999,
              flexShrink: 0,
            }}
          >
            {spec.statusLabel}
          </span>
        )}
      </div>

      {/* 3D WebGL Radar Viewport */}
      <div
        style={{
          position: 'relative',
          flex: 1,
          minHeight: compact ? 220 : 250,
          overflow: 'hidden',
          background: '#070A14',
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
        {spec.notice && (
          <div
            style={{
              position: 'absolute',
              right: compact ? 12 : 16,
              top: compact ? 10 : 12,
              fontSize: compact ? 16 : 18,
              fontWeight: 800,
              color: '#FDE047',
              background: 'rgba(15, 23, 42, 0.92)',
              border: '1.5px solid rgba(245, 158, 11, 0.78)',
              borderRadius: 10,
              padding: '6px 14px',
              zIndex: 3,
            }}
          >
            {spec.notice}
          </div>
        )}
      </div>

      {/* Target Node HUD Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: compact
            ? 'repeat(2, minmax(0, 1fr))'
            : `repeat(${nodes.length}, minmax(0, 1fr))`,
          gap: compact ? 8 : 10,
          padding: compact ? '10px 12px 12px' : '12px 16px 14px',
          background: 'rgba(10, 15, 28, 0.94)',
          borderTop: '1px solid rgba(51, 65, 85, 0.65)',
          zIndex: 4,
        }}
      >
        {nodes.map((node, idx) => {
          const active = idx === activeNodeIdx;
          const toneStyle = TONE_COLORS[node.tone ?? 'info'] ?? TONE_COLORS.info;
          return (
            <div
              key={`${node.label}-${idx}`}
              style={{
                borderRadius: 14,
                padding: compact ? '12px 14px' : '14px 16px',
                background: active ? toneStyle.bg : 'rgba(22, 32, 51, 0.82)',
                border: `2px solid ${active ? toneStyle.border : 'rgba(51, 65, 85, 0.65)'}`,
                boxShadow: active ? `0 0 22px ${toneStyle.bg}` : 'none',
                opacity: active ? 1 : 0.78,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  marginBottom: 6,
                }}
              >
                <span
                  style={{
                    fontFamily: THEME.monoFamily,
                    fontSize: compact ? 15 : 17,
                    fontWeight: 900,
                    color: toneStyle.text,
                  }}
                >
                  0{idx + 1}
                </span>
                {node.status && (
                  <span
                    style={{
                      fontFamily: THEME.monoFamily,
                      fontSize: compact ? 13 : 14,
                      fontWeight: 800,
                      color: toneStyle.text,
                      background: 'rgba(15, 23, 42, 0.82)',
                      border: `1px solid ${toneStyle.border}`,
                      borderRadius: 6,
                      padding: '2px 8px',
                    }}
                  >
                    {node.status}
                  </span>
                )}
              </div>
              <div
                style={{
                  fontSize: compact ? 22 : 24,
                  fontWeight: 900,
                  color: '#FFFFFF',
                  lineHeight: 1.22,
                }}
              >
                {node.label}
              </div>
              {node.detail && (
                <div
                  style={{
                    fontSize: compact ? 17 : 19,
                    fontWeight: 600,
                    color: '#E2E8F0',
                    marginTop: 6,
                    lineHeight: 1.32,
                  }}
                >
                  {node.detail}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
