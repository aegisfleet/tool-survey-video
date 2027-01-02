import type React from 'react';
import {useLayoutEffect, useRef, useState} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type {ToolVideoProps} from '../types';

export type Opener3DStageProps = {
  durationInFrames: number;
  silenceStart: number;
  dropFrame: number;
  themePreset?: ToolVideoProps['meta']['themePreset'];
  aspect?: 'landscape' | 'shorts';
};

type ThemeColors = {
  primary: number;
  secondary: number;
  accent: number;
  emissive: number;
};

const resolve3DPalette = (preset?: ToolVideoProps['meta']['themePreset']): ThemeColors => {
  if (preset === 'code-emerald') {
    return {
      primary: 0x34d399,
      secondary: 0x38bdf8,
      accent: 0xfbbf24,
      emissive: 0x064e3b,
    };
  }
  if (preset === 'creative-violet') {
    return {
      primary: 0xa78bfa,
      secondary: 0x38bdf8,
      accent: 0xf472b6,
      emissive: 0x3b0764,
    };
  }
  if (preset === 'studio-cyan') {
    return {
      primary: 0x38bdf8,
      secondary: 0x22d3ee,
      accent: 0xfbbf24,
      emissive: 0x082f49,
    };
  }
  if (preset === 'astryx-indigo') {
    return {
      primary: 0x4f8bff,
      secondary: 0x60a5fa,
      accent: 0x34d399,
      emissive: 0x172554,
    };
  }
  if (preset === 'rust-orange') {
    return {
      primary: 0xf97316,
      secondary: 0xfbbf24,
      accent: 0x38bdf8,
      emissive: 0x431407,
    };
  }
  return {
    primary: 0x38bdf8,
    secondary: 0x34d399,
    accent: 0xfbbf24,
    emissive: 0x0c4a6e,
  };
};

const smoothstep = (edge0: number, edge1: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

const mulberry32 = (seed: number) => {
  let state = seed;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

type ShardDatum = {
  radius: number;
  angle: number;
  y: number;
  speed: number;
  scale: number;
  bobPhase: number;
};

type RingBundle = {
  group: THREE.Group;
  hairlineMat: THREE.MeshBasicMaterial;
  nodeMat: THREE.MeshBasicMaterial;
  okColor: THREE.Color;
};

type SceneHandle = {
  renderAt: (frame: number) => void;
  dispose: () => void;
};

function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x03060f);

  const addSoftbox = (
    w: number,
    h: number,
    color: number,
    intensity: number,
    pos: [number, number, number],
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(...pos);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
  };

  addSoftbox(14, 1.8, 0xffffff, 2.7, [0, 9.5, 2.5]);
  addSoftbox(8, 10, 0x38bdf8, 2.1, [-10, 2.5, 3]);
  addSoftbox(6, 9, 0x34d399, 1.5, [10, 2, -2]);
  addSoftbox(14, 2.2, 0xfbbf24, 1.8, [0, 1.2, -10]);
  addSoftbox(16, 16, 0x0f1e3a, 0.65, [0, -8, 0]);

  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  return rt.texture;
}

function createOpener3DEngine(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  fps: number,
  durationInFrames: number,
  silenceStart: number,
  dropFrame: number,
  themePreset: ToolVideoProps['meta']['themePreset'],
  aspect: 'landscape' | 'shorts',
): SceneHandle {
  const palette = resolve3DPalette(themePreset);
  const isShorts = aspect === 'shorts';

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
  const glCommitProbe = new Uint8Array(4);

  const scene = new THREE.Scene();
  const bgNg = new THREE.Color(0x09040a);
  const bgOk = new THREE.Color(0x02050c);
  scene.background = bgNg.clone();
  const fog = new THREE.FogExp2(0x09040a, isShorts ? 0.036 : 0.044);
  scene.fog = fog;

  const camera = new THREE.PerspectiveCamera(isShorts ? 44 : 38, width / height, 0.1, 120);
  const envTex = createStudioEnvironment(renderer);
  scene.environment = envTex;

  // Lights
  const keyLight = new THREE.DirectionalLight(0xe0f2fe, 2.1);
  keyLight.position.set(5, 9, 6);
  scene.add(keyLight);

  const rimLeft = new THREE.PointLight(0xfb7185, 14, 24, 1.6);
  rimLeft.position.set(-5.5, 3.2, 3.5);
  scene.add(rimLeft);

  const rimRight = new THREE.PointLight(0xfbbf24, 11, 22, 1.6);
  rimRight.position.set(5.5, 2.0, -4.5);
  scene.add(rimRight);

  const fillBottom = new THREE.PointLight(palette.secondary, 8, 20, 1.6);
  fillBottom.position.set(0, -1.8, 4.5);
  scene.add(fillBottom);

  // Hero Centerpiece Group (offset right-center on 16:9 so left typography breathes cleanly)
  const heroGroup = new THREE.Group();
  heroGroup.position.set(isShorts ? 0 : 1.25, isShorts ? 0.52 : 0.48, 0);
  scene.add(heroGroup);

  // 1. Custom GLSL Fluid Plasma Nucleus (morphs crimson NG -> gold charge -> cyan/emerald OK)
  const coreUniforms = {
    uTime: {value: 0},
    uPhaseMix: {value: 0}, // 0 = crimson NG, 1 = theme OK
    uCharge: {value: 0}, // 0..1 interrupt flash surge
    uPrimary: {value: new THREE.Color(palette.primary)},
    uSecondary: {value: new THREE.Color(palette.secondary)},
    uAccent: {value: new THREE.Color(palette.accent)},
  };
  const coreMat = new THREE.ShaderMaterial({
    uniforms: coreUniforms,
    vertexShader: `
      uniform float uTime;
      uniform float uCharge;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vWorldPos;
      varying float vDisp;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float noise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
              mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
              mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }
      float fbm(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.05 + vec3(1.7, 9.2, 4.3);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 p = position * 1.55 + vec3(uTime * 0.28, -uTime * 0.19, uTime * 0.16);
        float n = fbm(p);
        float ridge = clamp(1.0 - abs(n * 2.0 - 1.0), 0.0, 1.0);
        float amp = 0.13 + uCharge * 0.09;
        float disp = (n - 0.5) * amp + (ridge * ridge * ridge) * 0.055;
        vDisp = ridge;
        vec3 newPos = position + normal * disp;
        vec4 mvPos = modelViewMatrix * vec4(newPos, 1.0);
        vViewPos = -mvPos.xyz;
        vNormal = normalize(normalMatrix * normal);
        vWorldPos = newPos;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uPhaseMix;
      uniform float uCharge;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uAccent;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vWorldPos;
      varying float vDisp;

      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vViewPos);
        float fresnel = pow(clamp(1.0 - clamp(dot(N, V), 0.0, 1.0), 1e-4, 1.0), 2.8);

        vec3 obsidian = mix(vec3(0.05, 0.012, 0.024), vec3(0.015, 0.028, 0.062), uPhaseMix);
        float vein = smoothstep(0.66, 0.96, vDisp);
        float pulse = 0.5 + 0.5 * sin(vWorldPos.y * 7.0 - uTime * 3.2 + vWorldPos.x * 4.0);

        vec3 ngVein = mix(vec3(0.98, 0.32, 0.45), vec3(1.0, 0.68, 0.22), pulse);
        vec3 okVein = mix(uPrimary, uSecondary, pulse);
        vec3 activeVein = mix(ngVein, okVein, uPhaseMix);

        vec3 col = obsidian;
        col += activeVein * vein * (1.45 + uCharge * 1.1);
        col += uAccent * smoothstep(0.86, 0.99, vDisp) * (0.9 + uCharge * 1.2);
        col += mix(activeVein, vec3(1.0, 0.97, 0.92), 0.35 + uCharge * 0.45) * fresnel * (1.55 + uCharge * 1.1);

        gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(12.0)), 1.0);
      }
    `,
  });
  const innerCore = new THREE.Mesh(new THREE.SphereGeometry(0.6, 80, 80), coreMat);
  heroGroup.add(innerCore);

  // 2. Sculpted Iridescent Chrome-Obsidian Neural TorusKnot (emerges & gleams on OK Drop)
  const knotMat = new THREE.MeshPhysicalMaterial({
    color: 0x0e1d36,
    metalness: 0.94,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
    iridescence: 0.85,
    iridescenceIOR: 1.42,
    emissive: new THREE.Color(0x4c0519),
    emissiveIntensity: 0.42,
    envMapIntensity: 2.35,
  });
  const neuralKnot = new THREE.Mesh(
    new THREE.TorusKnotGeometry(0.86, 0.14, 200, 32, 2, 3),
    knotMat,
  );
  heroGroup.add(neuralKnot);

  // 3. NG Tension Containment Cage (visible in Beat 1, shatters/expands outward at dropFrame)
  const lockCageGeo = new THREE.IcosahedronGeometry(1.56, 1);
  const lockCageEdges = new THREE.EdgesGeometry(lockCageGeo, 10);
  const lockCageMat = new THREE.LineBasicMaterial({
    color: 0xfb7185,
    transparent: true,
    opacity: 0.52,
  });
  const lockCage = new THREE.LineSegments(lockCageEdges, lockCageMat);
  heroGroup.add(lockCage);

  // 4. Crystal-Clear Fresnel Optical Containment Shell
  const shellUniforms = {
    uPhaseMix: {value: 0},
    uCharge: {value: 0},
    uPrimary: {value: new THREE.Color(palette.primary)},
    uSecondary: {value: new THREE.Color(palette.secondary)},
  };
  const shellMat = new THREE.ShaderMaterial({
    uniforms: shellUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uPhaseMix;
      uniform float uCharge;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vViewPos);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float rim = pow(max(1.0 - ndotv, 1e-4), 3.5);
        float specBase = clamp(dot(reflect(-normalize(vec3(0.4, 0.8, 0.5)), N), V), 0.0, 1.0);
        float spec = specBase > 1e-4 ? pow(specBase, 46.0) : 0.0;
        vec3 ngCol = vec3(0.98, 0.36, 0.48);
        vec3 okCol = mix(uPrimary, uSecondary, 0.5 + 0.5 * N.y);
        vec3 col = mix(ngCol, okCol, uPhaseMix) * rim * (0.88 + uCharge * 0.7) + vec3(0.95, 0.98, 1.0) * spec * 0.72;
        float alpha = clamp(rim * 0.60 + spec * 0.52, 0.0, 0.8);
        gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(12.0)), alpha);
      }
    `,
  });
  const glassShell = new THREE.Mesh(new THREE.SphereGeometry(1.42, 80, 80), shellMat);
  heroGroup.add(glassShell);

  // 5. 3 Precision Machined Brushed-Titanium Gyroscope Rings with Micro-Ticks
  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0x1c2536,
    metalness: 0.96,
    roughness: 0.16,
    envMapIntensity: 2.3,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x0b111e,
    metalness: 0.9,
    roughness: 0.25,
    envMapIntensity: 1.6,
  });
  const tickMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.9,
    roughness: 0.2,
  });

  const createPrecisionRing = (
    radius: number,
    tube: number,
    okHex: number,
    tickCount: number,
  ): RingBundle => {
    const group = new THREE.Group();
    group.add(new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 24, 144), titaniumMat));
    group.add(
      new THREE.Mesh(
        new THREE.TorusGeometry(radius - tube * 1.15, tube * 0.4, 14, 112),
        darkTrimMat,
      ),
    );
    const hairlineMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xfb7185).multiplyScalar(1.8),
    });
    group.add(
      new THREE.Mesh(
        new THREE.TorusGeometry(radius + tube * 0.92, tube * 0.16, 10, 112),
        hairlineMat,
      ),
    );
    const nodeMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xfb7185).multiplyScalar(2.4),
    });
    for (let i = 0; i < tickCount; i++) {
      const a = (i / tickCount) * Math.PI * 2;
      const isMajor = i % (tickCount / 4) === 0;
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(
          isMajor ? tube * 2.1 : tube * 0.85,
          isMajor ? tube * 0.8 : tube * 0.34,
          tube * 1.35,
        ),
        isMajor ? nodeMat : tickMat,
      );
      box.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
      box.rotation.z = a;
      group.add(box);
    }
    return {group, hairlineMat, nodeMat, okColor: new THREE.Color(okHex)};
  };

  const ring1 = createPrecisionRing(1.94, 0.04, palette.primary, 36);
  const ring2 = createPrecisionRing(2.32, 0.034, palette.secondary, 40);
  const ring3 = createPrecisionRing(2.72, 0.028, palette.accent, 48);
  heroGroup.add(ring1.group, ring2.group, ring3.group);

  // 6. 6 Curved Optical-Fiber Data Conduits (ignite brightly on OK Drop)
  const conduitUniforms: Array<{
    uTime: {value: number};
    uIntensity: {value: number};
    uColor: {value: THREE.Color};
    uPhase: {value: number};
  }> = [];

  const conduitColors = [
    palette.primary,
    palette.secondary,
    palette.accent,
    palette.primary,
    palette.secondary,
    palette.accent,
  ];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 + 0.35;
    const outerR = isShorts ? 5.2 : 6.4;
    const start = new THREE.Vector3(
      heroGroup.position.x + Math.cos(angle) * outerR,
      -1.25 + (i % 2) * 1.6,
      Math.sin(angle) * outerR - 1.5,
    );
    const end = heroGroup.position.clone();
    const mid1 = start
      .clone()
      .lerp(end, 0.38)
      .add(new THREE.Vector3(0, 1.15 - (i % 2) * 0.9, 0.6));
    const mid2 = start
      .clone()
      .lerp(end, 0.72)
      .add(new THREE.Vector3(0, -0.35, 0.25));
    const curve = new THREE.CatmullRomCurve3([start, mid1, mid2, end]);
    const tubeGeo = new THREE.TubeGeometry(curve, 64, 0.016, 8, false);
    const uniforms = {
      uTime: {value: 0},
      uIntensity: {value: 0.15},
      uColor: {value: new THREE.Color(conduitColors[i])},
      uPhase: {value: i * 0.21},
    };
    const tubeMat = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        uniform vec3 uColor;
        uniform float uPhase;
        varying vec2 vUv;
        void main() {
          float p1 = fract(vUv.x * 1.4 - uTime * 0.65 + uPhase);
          float pulse1 = smoothstep(0.0, 0.12, p1) * (1.0 - smoothstep(0.12, 0.28, p1));
          float p2 = fract(vUv.x * 1.4 - uTime * 0.65 + uPhase + 0.5);
          float pulse2 = smoothstep(0.0, 0.08, p2) * (1.0 - smoothstep(0.08, 0.22, p2));
          float strength = (0.12 + pulse1 * 2.1 + pulse2 * 1.2) * uIntensity;
          float edgeFade = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
          gl_FragColor = vec4(uColor * strength * edgeFade, min(1.0, strength * 0.65 * edgeFade));
        }
      `,
    });
    scene.add(new THREE.Mesh(tubeGeo, tubeMat));
    conduitUniforms.push(uniforms);
  }

  // 7. Sleek Obsidian Studio Floor + Subtle Precision Grid + Drop-Synced Razor-Thin Shockwave
  const floorUniforms = {
    uPhaseMix: {value: 0},
    uWaveRadius: {value: 0},
    uWaveAlpha: {value: 0},
    uPrimary: {value: new THREE.Color(palette.primary)},
    uAccent: {value: new THREE.Color(palette.accent)},
  };
  const floorMat = new THREE.ShaderMaterial({
    uniforms: floorUniforms,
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
      uniform float uPhaseMix;
      uniform float uWaveRadius;
      uniform float uWaveAlpha;
      uniform vec3 uPrimary;
      uniform vec3 uAccent;
      varying vec3 vWorldPos;

      void main() {
        vec2 p = vWorldPos.xz;
        float dist = length(p);

        vec2 grid = abs(fract(p - 0.5) - 0.5) / max(fwidth(p), vec2(0.001));
        float line = 1.0 - min(min(grid.x, grid.y), 1.0);

        vec2 mGrid = abs(fract(p * 0.25 - 0.5) - 0.5) / max(fwidth(p * 0.25), vec2(0.001));
        float mLine = 1.0 - min(min(mGrid.x, mGrid.y), 1.0);

        float radialFade = exp(-dist * 0.088);
        float radar = smoothstep(0.04, 0.0, abs(fract(dist * 0.22) - 0.5)) * 0.14;
        float dWave = (dist - uWaveRadius) * 4.5;
        float wave = exp(-(dWave * dWave)) * uWaveAlpha;
        float underGlow = exp(-dist * dist * 0.14) * 0.22;

        vec3 ngGrid = vec3(0.95, 0.30, 0.44);
        vec3 activeGrid = mix(ngGrid, uPrimary, uPhaseMix);

        vec3 col = mix(vec3(0.025, 0.01, 0.02), vec3(0.012, 0.024, 0.055), uPhaseMix) * radialFade;
        col += activeGrid * line * 0.10 * radialFade;
        col += activeGrid * mLine * 0.18 * radialFade;
        col += mix(vec3(0.95, 0.45, 0.35), uAccent, uPhaseMix) * radar * radialFade;
        col += activeGrid * underGlow;
        col += mix(uPrimary, uAccent, 0.48) * wave * 1.25;

        float alpha = clamp((line * 0.24 + mLine * 0.34 + underGlow + wave + 0.16) * radialFade, 0.0, 0.9);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.75;
  scene.add(floor);

  // 8. 800 Fine Precision Starlight Motes (hard camera near-exclusion so zero lens blobs)
  const rand = mulberry32(20261219);
  const shardCount = 800;
  const shardGeo = new THREE.OctahedronGeometry(0.022, 0);
  const shardMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.72,
  });
  const shards = new THREE.InstancedMesh(shardGeo, shardMat, shardCount);
  const shardData: ShardDatum[] = [];
  const shardPalette = [
    new THREE.Color(0xcbd5e1),
    new THREE.Color(0xcbd5e1),
    new THREE.Color(palette.primary),
    new THREE.Color(palette.secondary),
    new THREE.Color(palette.accent),
  ];
  for (let i = 0; i < shardCount; i++) {
    shardData.push({
      radius: 3.6 + rand() * 13.5,
      angle: rand() * Math.PI * 2,
      y: -1.3 + rand() * 7.8,
      speed: (0.04 + rand() * 0.14) * (rand() > 0.5 ? 1 : -1),
      scale: 0.45 + rand() * 0.9,
      bobPhase: rand() * Math.PI * 2,
    });
    shards.setColorAt(i, shardPalette[Math.floor(rand() * shardPalette.length)]);
  }
  if (shards.instanceColor) {
    shards.instanceColor.needsUpdate = true;
  }
  scene.add(shards);

  // Post-processing: sanitize HDR buffer against NaN/Inf before UnrealBloomPass
  // (a single NaN/Inf pixel in HalfFloat bloom downsampling expands into a huge black rectangle)
  const sanitizeHdrPass = new ShaderPass({
    uniforms: {tDiffuse: {value: null}},
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      varying vec2 vUv;
      void main() {
        vec4 c = texture2D(tDiffuse, vUv);
        vec3 rgb = c.rgb;
        rgb.r = (rgb.r >= 0.0 && rgb.r <= 12.0) ? rgb.r : (rgb.r > 12.0 ? 12.0 : 0.0);
        rgb.g = (rgb.g >= 0.0 && rgb.g <= 12.0) ? rgb.g : (rgb.g > 12.0 ? 12.0 : 0.0);
        rgb.b = (rgb.b >= 0.0 && rgb.b <= 12.0) ? rgb.b : (rgb.b > 12.0 ? 12.0 : 0.0);
        gl_FragColor = vec4(rgb, clamp(c.a, 0.0, 1.0));
      }
    `,
  });
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(sanitizeHdrPass);
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.42, 0.34, 0.76);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  const ngColor = new THREE.Color(0xfb7185);
  const chargeColor = new THREE.Color(0xfbbf24);
  const emissiveNg = new THREE.Color(0x4c0519);
  const emissiveOk = new THREE.Color(palette.emissive);
  const rimOkLeft = new THREE.Color(palette.primary);
  const tmpColor = new THREE.Color();
  const dummy = new THREE.Object3D();

  const renderAt = (frame: number) => {
    const t = frame / fps;
    const total = Math.max(1, durationInFrames - 1);
    const u = Math.max(0, Math.min(1, frame / total));

    // Beat 1 -> Beat 2 (interrupt charge) -> Beat 3 (OK breakthrough)
    const phaseMix = smoothstep(dropFrame - 2, dropFrame + 10, frame);
    const chargeUp = smoothstep(silenceStart, dropFrame - 1, frame);
    const chargeDown = 1.0 - smoothstep(dropFrame, dropFrame + 14, frame);
    const charge = chargeUp * chargeDown;

    // Background & fog morph
    tmpColor.copy(bgNg).lerp(bgOk, phaseMix);
    scene.background = tmpColor.clone();
    fog.color.copy(tmpColor);
    rimLeft.color.copy(ngColor).lerp(rimOkLeft, phaseMix);

    // Core & shell uniforms
    coreUniforms.uTime.value = t;
    coreUniforms.uPhaseMix.value = phaseMix;
    coreUniforms.uCharge.value = charge;
    shellUniforms.uPhaseMix.value = phaseMix;
    shellUniforms.uCharge.value = charge;

    // Sculpted TorusKnot emerges on OK drop (subtle dark form during NG, luminous chrome-obsidian on OK)
    const knotScale = 0.78 + 0.24 * phaseMix + charge * 0.08;
    neuralKnot.scale.setScalar(knotScale);
    neuralKnot.rotation.y = t * (0.32 + 0.22 * phaseMix);
    neuralKnot.rotation.x = Math.sin(t * 0.38) * 0.32;
    neuralKnot.rotation.z = t * 0.16;
    knotMat.emissive.copy(emissiveNg).lerp(emissiveOk, phaseMix);
    knotMat.emissiveIntensity = 0.35 + phaseMix * 0.22 + charge * 0.55;

    // Inner core rotation
    innerCore.rotation.y = t * 0.42;
    innerCore.rotation.x = Math.sin(t * 0.5) * 0.2;

    // NG tension cage shatters/expands outward right at dropFrame
    const shatter = smoothstep(dropFrame - 1, dropFrame + 16, frame);
    lockCage.visible = shatter < 0.99;
    lockCage.scale.setScalar(1.0 + shatter * 2.4);
    lockCage.rotation.y = -t * 0.28 + charge * 0.9;
    lockCage.rotation.x = t * 0.18;
    lockCageMat.opacity = (1.0 - shatter) * (0.52 + charge * 0.4);
    lockCageMat.color.copy(ngColor).lerp(chargeColor, charge);

    // Gyroscope rings accelerate aggressively during interrupt for high-impact YouTube punch
    const spinBoost = 1.0 + charge * 4.5;
    ring1.group.rotation.set(0.55 + Math.sin(t * 0.5) * 0.18, 0.25, t * 0.62 * spinBoost);
    ring2.group.rotation.set(-0.62, 0.85 - t * 0.48 * spinBoost, 0.3 + Math.cos(t * 0.4) * 0.22);
    ring3.group.rotation.set(1.12 + t * 0.34 * spinBoost, -0.45 + Math.sin(t * 0.35) * 0.25, 0.5);

    for (const rb of [ring1, ring2, ring3]) {
      tmpColor
        .copy(ngColor)
        .lerp(rb.okColor, phaseMix)
        .lerp(chargeColor, charge * 0.7);
      rb.hairlineMat.color.copy(tmpColor).multiplyScalar(1.85 + charge * 0.9);
      rb.nodeMat.color.copy(tmpColor).multiplyScalar(2.4 + charge * 1.0);
    }

    // Optical-fiber conduits ignite on OK Drop
    const conduitPower = 0.16 + phaseMix * 0.95 + charge * 0.75;
    for (const cu of conduitUniforms) {
      cu.uTime.value = t;
      cu.uIntensity.value = conduitPower;
    }

    // Floor shockwave synced exactly to dropFrame ("ドン！")
    const dropDt = (frame - dropFrame) / fps;
    let waveR = 0;
    let waveA = 0;
    if (dropDt >= 0 && dropDt < 2.6) {
      waveR = dropDt * 8.6;
      waveA = Math.exp(-dropDt * 1.35) * smoothstep(0, 0.06, dropDt) * 1.65;
    }
    // Dynamic bloom surge right at the interrupt/OK impact drop
    const impactFlash = dropDt >= 0 && dropDt < 0.45 ? Math.exp(-dropDt * 9.0) : 0;
    bloomPass.strength = 0.48 + charge * 0.36 + impactFlash * 0.44;
    floorUniforms.uPhaseMix.value = phaseMix;
    floorUniforms.uWaveRadius.value = waveR;
    floorUniforms.uWaveAlpha.value = waveA;

    // Camera choreography:
    // Beat 1: slow tense push-in; Beat 2: kinetic snap; Beat 3: smooth wide orbital hero sweep
    const ngProgress = Math.min(1, frame / Math.max(1, silenceStart));
    const okProgress = Math.max(
      0,
      Math.min(1, (frame - dropFrame) / Math.max(1, durationInFrames - dropFrame)),
    );

    const baseZ = isShorts ? 10.6 : 7.6;
    const camX = isShorts
      ? Math.sin(okProgress * 1.2) * 1.4
      : -1.1 + ngProgress * 0.45 + phaseMix * (1.85 + Math.sin(okProgress * 1.35) * 1.45);
    const camY = isShorts
      ? 1.5 + phaseMix * 0.55
      : 1.15 + ngProgress * 0.15 + phaseMix * (0.65 - okProgress * 0.25);
    const camZ = baseZ - ngProgress * 0.95 - charge * 1.1 + phaseMix * (0.9 + okProgress * 0.85);

    // Deterministic micro camera-shake on impact drop (frames 0..8 after dropFrame)
    const shakeEnv = dropDt >= 0 && dropDt < 0.28 ? Math.exp(-dropDt * 12.0) : 0;
    const shakeX = shakeEnv * Math.sin(frame * 2.7) * 0.24;
    const shakeY = shakeEnv * Math.cos(frame * 3.3) * 0.18;

    camera.position.set(camX + shakeX, camY + shakeY, camZ - impactFlash * 0.85);
    camera.lookAt(
      heroGroup.position.x - (isShorts ? 0 : 0.62 * (1 - phaseMix * 0.25)) + shakeX * 0.35,
      heroGroup.position.y + (isShorts ? 0.15 : 0.08) + shakeY * 0.35,
      0,
    );
    const fov =
      (isShorts ? 44 : 38) -
      charge * 6.5 -
      impactFlash * 5.0 +
      phaseMix * 2.4 * Math.sin(u * Math.PI);
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    // Precision starlight motes with hard camera near-exclusion
    for (let i = 0; i < shardCount; i++) {
      const d = shardData[i];
      const a = d.angle + t * d.speed * (1.0 + charge * 1.5);
      const px = Math.cos(a) * d.radius;
      const pz = Math.sin(a) * d.radius;
      const py = d.y + Math.sin(t * 0.9 + d.bobPhase) * 0.18;

      const dx = px - camera.position.x;
      const dy = py - camera.position.y;
      const dz = pz - camera.position.z;
      const s = dx * dx + dy * dy + dz * dz < 6.5 ? 0 : d.scale;

      dummy.position.set(px, py, pz);
      dummy.rotation.set(t * 0.6 + d.bobPhase, t * 0.8 + i, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      shards.setMatrixAt(i, dummy.matrix);
    }
    shards.instanceMatrix.needsUpdate = true;

    bloomPass.strength = 0.4 + charge * 0.35;
    composer.render();
    // Force synchronous GPU completion so Remotion concurrency=12 screenshots never sample a mid-swap black frame
    const gl = renderer.getContext();
    gl.finish();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, glCommitProbe);
  };

  const dispose = () => {
    composer.dispose();
    envTex.dispose();
    renderer.dispose();
  };

  return {renderAt, dispose};
}

export const Opener3DStage: React.FC<Opener3DStageProps> = ({
  durationInFrames,
  silenceStart,
  dropFrame,
  themePreset,
  aspect = 'landscape',
}) => {
  const frame = useCurrentFrame();
  const {width, height, fps} = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SceneHandle | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const engine = createOpener3DEngine(
        canvas,
        width,
        height,
        fps,
        durationInFrames,
        silenceStart,
        dropFrame,
        themePreset,
        aspect,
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
  }, [width, height, fps, durationInFrames, silenceStart, dropFrame, themePreset, aspect]);

  useLayoutEffect(() => {
    engineRef.current?.renderAt(frame);
  }, [frame]);

  if (webglFailed) {
    return null;
  }

  return (
    <AbsoluteFill
      style={{
        pointerEvents: 'none',
        background: 'radial-gradient(ellipse at 52% 46%, #0c1c36 0%, #060d1c 62%, #03060f 100%)',
      }}
    >
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        style={{width: '100%', height: '100%', display: 'block'}}
      />
      {/* Directional readability scrim so Japanese hook text & characters always maintain broadcast contrast */}
      <AbsoluteFill
        style={{
          background:
            aspect === 'shorts'
              ? 'linear-gradient(180deg, rgba(6,8,15,0.68) 0%, rgba(6,8,15,0.22) 38%, rgba(6,8,15,0.22) 64%, rgba(6,8,15,0.74) 100%)'
              : 'linear-gradient(90deg, rgba(5,7,14,0.82) 0%, rgba(5,7,14,0.52) 48%, rgba(5,7,14,0.14) 76%, rgba(5,7,14,0.34) 100%)',
        }}
      />
    </AbsoluteFill>
  );
};
