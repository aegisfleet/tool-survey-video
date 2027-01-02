import type React from 'react';
import {useLayoutEffect, useRef, useState} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {THEME} from '../theme';
import type {ComparisonStage3DCellTone, ComparisonStage3DSpec} from '../types';

export type ComparisonStage3DProps = {
  spec: ComparisonStage3DSpec;
  activeLineIndex?: number;
  startFrame?: number;
  compact?: boolean;
};

type EngineHandle = {
  renderAt: (frame: number, activeAxisIdx: number, heights: number[]) => void;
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

  addPanel(14, 2.6, 0xffffff, 2.2, [0, 9.5, 4.5]);
  addPanel(9, 10, 0x34d399, 2.0, [-9.5, 3.2, 3.5]);
  addPanel(9, 10, 0x38bdf8, 1.8, [9.5, 2.8, -2.5]);
  addPanel(12, 2.2, 0xf59e0b, 1.4, [0, 2.0, -9.5]);
  addPanel(16, 16, 0x0f172a, 0.7, [0, -8.5, 0]);

  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  return rt.texture;
}

function createComparisonStageEngine(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  fps: number,
  compact: boolean,
  columnAccents: string[],
  highlightIndex: number,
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
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050914);
  scene.fog = new THREE.FogExp2(0x050914, 0.034);

  const camera = new THREE.PerspectiveCamera(compact ? 42 : 34, width / height, 0.1, 80);
  const envTex = createStudioEnv(renderer);
  scene.environment = envTex;

  const ambient = new THREE.AmbientLight(0x94a3b8, 0.55);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight(0xf8fafc, 1.7);
  keyLight.position.set(5, 11, 7);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(0x34d399, 2.8, 22);
  rimLight.position.set(-4.5, 4.5, -3.5);
  scene.add(rimLight);

  const fillLight = new THREE.PointLight(0x38bdf8, 2.1, 22);
  fillLight.position.set(5.5, 3.5, 4.5);
  scene.add(fillLight);

  // Reflective dark obsidian floor + perspective grid
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x070d1e,
    roughness: 0.24,
    metalness: 0.85,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.1;
  scene.add(floor);

  const grid = new THREE.GridHelper(28, 28, 0x1e3a5f, 0x0f1d36);
  grid.position.y = -2.08;
  scene.add(grid);

  const colCount = Math.max(1, columnAccents.length);
  const spacing = compact ? 1.55 : 2.15;
  const startX = -((colCount - 1) * spacing) / 2;

  type PillarEntry = {
    group: THREE.Group;
    body: THREE.Mesh;
    cap: THREE.Mesh;
    core: THREE.Mesh;
    ring: THREE.Mesh;
    accentColor: THREE.Color;
    isHighlight: boolean;
  };

  const pillars: PillarEntry[] = [];
  const geometries: THREE.BufferGeometry[] = [floor.geometry];
  const materials: THREE.Material[] = [floorMat];

  const baseGeo = new THREE.BoxGeometry(compact ? 1.05 : 1.32, 1.0, compact ? 1.05 : 1.32);
  const capGeo = new THREE.BoxGeometry(compact ? 1.12 : 1.4, 0.09, compact ? 1.12 : 1.4);
  const coreGeo = new THREE.CylinderGeometry(0.14, 0.14, 1.0, 20);
  const ringGeo = new THREE.TorusGeometry(compact ? 0.82 : 1.02, 0.025, 12, 48);
  geometries.push(baseGeo, capGeo, coreGeo, ringGeo);

  for (let i = 0; i < colCount; i++) {
    const accentColor = new THREE.Color(columnAccents[i] || '#38BDF8');
    const isHighlight = i === highlightIndex;
    const group = new THREE.Group();
    group.position.set(startX + i * spacing, -2.08, 0);

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: isHighlight ? 0x0d2238 : 0x0b1326,
      emissive: accentColor,
      emissiveIntensity: isHighlight ? 0.28 : 0.1,
      roughness: 0.18,
      metalness: 0.65,
      transparent: true,
      opacity: isHighlight ? 0.92 : 0.78,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: isHighlight ? 1.35 : 0.55,
      roughness: 0.2,
      metalness: 0.4,
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: isHighlight ? 0.55 : 0.22,
    });
    const ringMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: isHighlight ? 1.6 : 0.45,
      roughness: 0.2,
      metalness: 0.85,
    });
    materials.push(bodyMat, capMat, coreMat, ringMat);

    const body = new THREE.Mesh(baseGeo, bodyMat);
    const cap = new THREE.Mesh(capGeo, capMat);
    const core = new THREE.Mesh(coreGeo, coreMat);
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.08;

    group.add(body, cap, core, ring);
    scene.add(group);
    pillars.push({group, body, cap, core, ring, accentColor, isHighlight});
  }

  // Subtle background dust particles (excluded near camera lens per 3d-motion-evolution.md)
  const pCount = 90;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    const a = (i * 2.39996) % (Math.PI * 2);
    const r = 4.2 + (i % 7) * 1.1;
    pPos[i * 3] = Math.cos(a) * r;
    pPos[i * 3 + 1] = -1.5 + ((i * 0.37) % 6.0);
    pPos[i * 3 + 2] = -2.5 - (i % 9) * 0.85;
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: 0x7dd3fc,
    size: 0.045,
    transparent: true,
    opacity: 0.5,
  });
  const particles = new THREE.Points(pGeo, pMat);
  scene.add(particles);
  geometries.push(pGeo);
  materials.push(pMat);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(width, height), 0.38, 0.32, 0.78);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  return {
    renderAt(frame: number, activeAxisIdx: number, heights: number[]) {
      const t = frame / Math.max(1, fps);
      const orbitAngle = Math.sin(t * 0.35 + activeAxisIdx * 0.45) * 0.16;
      const camRadius = compact ? 10.6 : 9.6;
      camera.position.set(
        Math.sin(orbitAngle) * camRadius,
        (compact ? 3.2 : 2.75) + Math.sin(t * 0.5) * 0.14,
        Math.cos(orbitAngle) * camRadius,
      );
      camera.lookAt(0, compact ? -0.3 : -0.45, 0);

      for (let i = 0; i < pillars.length; i++) {
        const p = pillars[i];
        const rawPct = heights[i] ?? (p.isHighlight ? 92 : 45);
        const targetH = Math.max(0.35, (rawPct / 100) * (compact ? 2.6 : 3.2));
        const pulse = p.isHighlight ? Math.sin(t * 3.0) * 0.06 : Math.sin(t * 1.8 + i) * 0.03;
        const h = targetH + pulse;

        p.body.scale.set(1, h, 1);
        p.body.position.y = h / 2;
        p.cap.position.y = h + 0.045;
        p.core.scale.set(1, h * 0.96, 1);
        p.core.position.y = h / 2;
        p.ring.position.y = p.isHighlight ? h + 0.24 + Math.sin(t * 2.4) * 0.06 : 0.08;
        p.ring.rotation.z = t * (p.isHighlight ? 0.85 : 0.25);
        const ringScale = p.isHighlight ? 1.04 + Math.sin(t * 2.4) * 0.04 : 0.92;
        p.ring.scale.set(ringScale, ringScale, 1);
      }

      particles.rotation.y = t * 0.05;
      composer.render();
    },
    dispose() {
      composer.dispose();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      envTex.dispose();
      renderer.dispose();
    },
  };
}

function getToneStyle(tone: ComparisonStage3DCellTone | undefined): {
  bg: string;
  border: string;
  color: string;
} {
  switch (tone) {
    case 'good':
      return {
        bg: 'rgba(16, 185, 129, 0.22)',
        border: '1px solid rgba(52, 211, 153, 0.65)',
        color: '#6EE7B7',
      };
    case 'mid':
      return {
        bg: 'rgba(56, 189, 248, 0.18)',
        border: '1px solid rgba(56, 189, 248, 0.5)',
        color: '#7DD3FC',
      };
    case 'warn':
      return {
        bg: 'rgba(245, 158, 11, 0.2)',
        border: '1px solid rgba(251, 191, 36, 0.55)',
        color: '#FCD34D',
      };
    case 'bad':
      return {
        bg: 'rgba(244, 63, 94, 0.2)',
        border: '1px solid rgba(251, 113, 133, 0.55)',
        color: '#FDA4AF',
      };
    default:
      return {
        bg: 'rgba(148, 163, 184, 0.18)',
        border: '1px solid rgba(148, 163, 184, 0.4)',
        color: '#E2E8F0',
      };
  }
}

export const ComparisonStage3D: React.FC<ComparisonStage3DProps> = ({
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

  const axes = spec.axes ?? [];
  const columns = spec.columns ?? [];
  const highlightIndex = Math.max(
    0,
    columns.findIndex((c) => c.highlight),
  );

  const activeAxisIdx =
    spec.axisByLine && spec.axisByLine.length > 0
      ? (spec.axisByLine[Math.min(activeLineIndex, spec.axisByLine.length - 1)] ?? 0)
      : 0;
  const clampedAxisIdx =
    activeAxisIdx >= 0 && axes.length > 0 ? Math.min(activeAxisIdx, axes.length - 1) : -1;
  const activeAxis = clampedAxisIdx >= 0 ? axes[clampedAxisIdx] : undefined;

  const currentHeights = columns.map((col, idx) => {
    if (activeAxis?.heights && activeAxis.heights[idx] !== undefined) {
      return activeAxis.heights[idx];
    }
    return col.pillarHeight ?? (col.highlight ? 92 : 46);
  });

  const canvasW = compact ? 960 : 1280;
  const canvasH = compact ? 620 : 660;
  const accentsKey = columns.map((c) => c.accent).join('|');

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const accents = accentsKey ? accentsKey.split('|') : ['#34D399'];
      const handle = createComparisonStageEngine(
        canvas,
        canvasW,
        canvasH,
        fps,
        compact,
        accents,
        highlightIndex,
      );
      engineRef.current = handle;
      setWebglFailed(false);
      return () => {
        handle.dispose();
        engineRef.current = null;
      };
    } catch {
      setWebglFailed(true);
      return undefined;
    }
  }, [canvasW, canvasH, fps, compact, accentsKey, highlightIndex]);

  useLayoutEffect(() => {
    const relFrame = Math.max(0, frame - startFrame);
    engineRef.current?.renderAt(relFrame, clampedAxisIdx, currentHeights);
  });

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: compact ? 560 : 620,
        borderRadius: 24,
        overflow: 'hidden',
        border: '1px solid rgba(52, 211, 153, 0.38)',
        background: 'linear-gradient(180deg, #050914 0%, #091224 100%)',
        boxShadow: '0 24px 60px rgba(0, 0, 0, 0.45)',
        fontFamily: THEME.fontFamily,
      }}
    >
      {!webglFailed && (
        <canvas
          ref={canvasRef}
          width={canvasW}
          height={canvasH}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: 0.92,
          }}
        />
      )}

      {/* Dark gradient scrim for crisp Japanese HUD readability */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(180deg, rgba(5,9,20,0.82) 0%, rgba(5,9,20,0.48) 44%, rgba(5,9,20,0.84) 100%)',
          pointerEvents: 'none',
        }}
      />

      {/* HUD Content */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          padding: compact ? '16px 18px' : '20px 26px',
          gap: compact ? 12 : 16,
        }}
      >
        {/* Top Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
            <span
              style={{
                padding: '4px 10px',
                borderRadius: 999,
                background: 'rgba(52, 211, 153, 0.2)',
                border: '1px solid rgba(52, 211, 153, 0.55)',
                color: '#6EE7B7',
                fontSize: compact ? 13 : 14,
                fontWeight: 800,
                letterSpacing: '0.06em',
              }}
            >
              COMPARE
            </span>
            <span
              style={{
                color: '#F8FAFC',
                fontSize: compact ? 22 : 26,
                fontWeight: 900,
                wordBreak: 'keep-all',
              }}
            >
              {spec.title ?? '他ツールとの違い'}
            </span>
          </div>
          {spec.telemetryBadge && !compact && (
            <span
              style={{
                padding: '5px 12px',
                borderRadius: 999,
                background: 'rgba(15, 23, 42, 0.85)',
                border: '1px solid rgba(148, 163, 184, 0.35)',
                color: '#CBD5E1',
                fontSize: 13,
                fontWeight: 700,
              }}
            >
              {spec.telemetryBadge}
            </span>
          )}
        </div>

        {/* Comparison Axis Pills */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: compact ? 6 : 8,
          }}
        >
          {axes.map((axis, idx) => {
            const isActive = idx === clampedAxisIdx || clampedAxisIdx === -1;
            return (
              <div
                key={axis.id}
                style={{
                  padding: compact ? '5px 11px' : '6px 14px',
                  borderRadius: 999,
                  background: isActive ? 'rgba(52, 211, 153, 0.24)' : 'rgba(15, 23, 42, 0.72)',
                  border: isActive
                    ? '1.5px solid rgba(52, 211, 153, 0.85)'
                    : '1px solid rgba(148, 163, 184, 0.25)',
                  color: isActive ? '#ECFDF5' : '#94A3B8',
                  fontSize: compact ? 15 : 16,
                  fontWeight: isActive ? 900 : 700,
                  wordBreak: 'keep-all',
                }}
              >
                {idx + 1}. {axis.label.replace(/^[①-⑳\d]+[.．)）\s]*/, '')}
              </div>
            );
          })}
        </div>

        {/* Columns Grid */}
        <div
          style={{
            flex: 1,
            display: 'grid',
            gridTemplateColumns: compact
              ? 'repeat(2, minmax(0, 1fr))'
              : `repeat(${Math.min(4, Math.max(1, columns.length))}, minmax(0, 1fr))`,
            gap: compact ? 12 : 16,
            alignItems: 'stretch',
          }}
        >
          {columns.map((col, cIdx) => {
            const isHero = Boolean(col.highlight);
            const focusedCell = clampedAxisIdx >= 0 ? col.cells[clampedAxisIdx] : col.cells[0];

            return (
              <div
                key={col.id}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  padding: compact ? '12px 14px' : '16px 16px',
                  borderRadius: 18,
                  background: isHero ? 'rgba(6, 38, 42, 0.86)' : 'rgba(15, 23, 42, 0.8)',
                  border: isHero
                    ? `2px solid ${col.accent}`
                    : '1px solid rgba(148, 163, 184, 0.28)',
                  boxShadow: isHero
                    ? `0 0 28px ${col.accent}44, inset 0 1px 0 rgba(255,255,255,0.16)`
                    : 'inset 0 1px 0 rgba(255,255,255,0.06)',
                  gap: compact ? 8 : 10,
                }}
              >
                {/* Tool Header */}
                <div>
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
                        color: isHero ? '#FFFFFF' : '#E2E8F0',
                        fontSize: compact ? 20 : 22,
                        fontWeight: 900,
                        wordBreak: 'keep-all',
                      }}
                    >
                      {col.name}
                    </span>
                    {isHero && (
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: col.accent,
                          color: '#041318',
                          fontSize: 12,
                          fontWeight: 900,
                        }}
                      >
                        注目
                      </span>
                    )}
                  </div>
                  <div
                    style={{
                      color: isHero ? '#A7F3D0' : '#CBD5E1',
                      fontSize: compact ? 16 : 17,
                      fontWeight: 700,
                      marginTop: 2,
                      wordBreak: 'keep-all',
                    }}
                  >
                    {col.tagline}
                  </div>
                </div>

                {/* Cells */}
                {compact ? (
                  focusedCell && (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                        padding: '10px 12px',
                        borderRadius: 12,
                        ...getToneStyle(focusedCell.tone),
                      }}
                    >
                      <div style={{fontSize: 26, fontWeight: 900, lineHeight: 1.15}}>
                        {focusedCell.badge}
                      </div>
                      {focusedCell.detail && (
                        <div
                          style={{
                            fontSize: 19,
                            fontWeight: 800,
                            color: '#F8FAFC',
                            lineHeight: 1.3,
                            wordBreak: 'keep-all',
                          }}
                        >
                          {focusedCell.detail}
                        </div>
                      )}
                    </div>
                  )
                ) : (
                  <div style={{display: 'flex', flexDirection: 'column', gap: 8, flex: 1}}>
                    {axes.map((axis, aIdx) => {
                      const cell = col.cells[aIdx];
                      if (!cell) return null;
                      const isRowActive = aIdx === clampedAxisIdx || clampedAxisIdx === -1;
                      const toneStyle = getToneStyle(cell.tone);
                      return (
                        <div
                          key={`${col.id}-${axis.id}`}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 2,
                            padding: isRowActive ? '8px 10px' : '5px 8px',
                            borderRadius: 10,
                            background: isRowActive ? toneStyle.bg : 'rgba(15, 23, 42, 0.45)',
                            border: isRowActive
                              ? toneStyle.border
                              : '1px solid rgba(148, 163, 184, 0.14)',
                            opacity: isRowActive ? 1 : 0.58,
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
                                fontSize: 15,
                                fontWeight: 800,
                                color: isRowActive ? '#E2E8F0' : '#94A3B8',
                              }}
                            >
                              {axis.label}
                            </span>
                            <span
                              style={{
                                fontSize: isRowActive ? 21 : 17,
                                fontWeight: 900,
                                color: toneStyle.color,
                              }}
                            >
                              {cell.badge}
                            </span>
                          </div>
                          {cell.detail && (
                            <div
                              style={{
                                fontSize: isRowActive ? 17 : 14,
                                fontWeight: isRowActive ? 800 : 600,
                                color: isRowActive ? '#FFFFFF' : '#CBD5E1',
                                lineHeight: 1.28,
                                wordBreak: 'keep-all',
                              }}
                            >
                              {cell.detail}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Visual bar synced to 3D pillar height */}
                <div
                  style={{
                    height: 6,
                    borderRadius: 999,
                    background: 'rgba(15, 23, 42, 0.9)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${Math.max(12, Math.min(100, currentHeights[cIdx] ?? 50))}%`,
                      height: '100%',
                      borderRadius: 999,
                      background: col.accent,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
