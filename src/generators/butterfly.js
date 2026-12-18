import * as THREE from 'three';
import { clamp, mixRgb, smoothstep } from '../utils/math.js';

export const BUTTERFLY_PALETTES = {
  morpho: {
    inner: [0.18, 0.78, 1.0],
    mid: [0.07, 0.34, 0.92],
    edge: [0.04, 0.04, 0.07],
    spot: [0.96, 0.98, 1.0],
    body: [0.08, 0.09, 0.13],
    trailA: [0.22, 0.82, 1.0],
    trailB: [0.12, 0.42, 0.98],
  },
  lilac: {
    inner: [0.76, 0.48, 0.98],
    mid: [0.96, 0.46, 0.76],
    edge: [0.96, 0.78, 0.28],
    spot: [1.0, 0.92, 0.72],
    body: [0.18, 0.10, 0.20],
    trailA: [0.85, 0.56, 1.0],
    trailB: [1.0, 0.58, 0.82],
  },
};

function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Generates voxel particle geometry for a butterfly (body, antennae, 4 wings).
 * Local space: +Z = forward head, +Y = dorsal up, +/-X = right/left wings.
 */
export function createButterflyPoints(variant = 'morpho', scale = 1.0) {
  const palette = BUTTERFLY_PALETTES[variant] || BUTTERFLY_PALETTES.morpho;
  const positions = [];
  const normals = [];
  const colors = [];
  const sizes = [];
  const wingMeta = []; // x: side (-1 left, +1 right, 0 body), y: wingPart (1 fore, 2 hind, 0 body), z: radial dist

  const pushPt = (pos, norm, col, size, side, part, dist) => {
    positions.push(pos[0], pos[1], pos[2]);
    normals.push(norm[0], norm[1], norm[2]);
    colors.push(col[0], col[1], col[2]);
    sizes.push(size);
    wingMeta.push(side, part, dist);
  };

  // 1. Body (head, thorax, abdomen) along Z axis
  const bodySteps = 22;
  for (let i = 0; i < bodySteps; i++) {
    const t = i / (bodySteps - 1); // 0 tail -> 1 head
    const z = (t - 0.5) * 0.42 * scale;
    const r =
      (t > 0.82
        ? 0.026 * Math.sin(((t - 0.82) / 0.18) * Math.PI)
        : t > 0.52
        ? 0.030
        : 0.022 * Math.sin((t / 0.55) * Math.PI * 0.85)) * scale;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r * 0.85;
      pushPt([x, y, z], [Math.cos(a), Math.sin(a), 0.1], palette.body, 0.85, 0, 0, 0);
    }
  }

  // 2. Two curved antennae
  for (const side of [-1, 1]) {
    for (let i = 0; i < 11; i++) {
      const t = i / 10;
      const x = side * (0.012 + t * 0.095 + t * t * 0.03) * scale;
      const y = (0.015 + Math.sin(t * Math.PI * 0.7) * 0.085) * scale;
      const z = (0.19 + t * 0.17) * scale;
      const isClub = t > 0.88;
      pushPt(
        [x, y, z],
        [0, 1, 0.3],
        isClub ? palette.edge : palette.body,
        isClub ? 0.95 : 0.65,
        0,
        0,
        0
      );
    }
  }

  // 3. Forewings & Hindwings sampled on dense parametric wing grid
  const sampleWing = (isFore) => {
    const uSteps = isFore ? 28 : 24;
    const vSteps = isFore ? 24 : 20;

    for (const side of [-1, 1]) {
      for (let iu = 0; iu < uSteps; iu++) {
        const u = iu / (uSteps - 1); // 0 inner hinge -> 1 outer tip
        for (let iv = 0; iv < vSteps; iv++) {
          const v = iv / (vSteps - 1); // 0 trailing edge -> 1 leading edge

          // Wing silhouette shaping
          let spanX, chordZ, zCenter;
          if (isFore) {
            // Broad swept-back forewing
            const envelope = Math.pow(Math.sin(u * Math.PI * 0.88 + 0.12), 0.55);
            spanX = (0.025 + u * 0.54) * scale;
            chordZ = (0.06 + envelope * 0.32) * scale;
            zCenter = (0.04 + u * 0.14) * scale;
          } else {
            // Rounded scalloped hindwing
            const envelope = Math.sin(u * Math.PI * 0.92 + 0.08);
            const scallop = 1.0 + 0.07 * Math.sin(v * Math.PI * 4.0) * smoothstep(0.6, 1.0, u);
            spanX = (0.022 + u * 0.40 * scallop) * scale;
            chordZ = (0.05 + envelope * 0.28) * scale;
            zCenter = (-0.12 - u * 0.08) * scale;
          }

          const lx = side * spanX;
          const lz = zCenter + (v - 0.45) * chordZ;
          // Subtle natural wing camber
          const ly = Math.sin(u * Math.PI) * 0.022 * scale + (isFore ? 0.008 : -0.004) * scale;

          // Wing coloration: iridescent inner -> mid -> dark/gold edge + white tip spots
          let col = mixRgb(palette.inner, palette.mid, smoothstep(0.12, 0.72, u));

          // Vein lines (radial dark/accent veins)
          const veinWave = Math.abs(Math.sin((v - 0.5) * Math.PI * 5.0 + u * 1.4));
          if (veinWave < 0.09 && u > 0.18 && u < 0.88) {
            col = mixRgb(col, palette.edge, 0.48);
          }

          // Crisp outer margin border
          const edgeDist = Math.max(u, Math.max(1.0 - v, v) * 0.85);
          const marginMask = smoothstep(0.82, 0.95, u) + (isFore && v > 0.92 ? 0.65 : 0);
          col = mixRgb(col, palette.edge, clamp(marginMask, 0, 1));

          // White marginal spots along forewing dark border
          if (isFore && u > 0.84 && u < 0.95) {
            const spotBand = Math.sin(v * Math.PI * 5.0);
            if (spotBand > 0.86) {
              col = palette.spot;
            }
          }

          // Thin out near hinge so voxel spacing stays uniform
          if (u < 0.25 && hash2(iu * 3.1, iv * 5.7) > 0.45 + u * 2.0) continue;

          pushPt(
            [lx, ly, lz],
            [side * 0.1, 0.99, 0.05],
            col,
            0.88,
            side,
            isFore ? 1 : 2,
            u
          );
        }
      }
    }
  };

  sampleWing(true);
  sampleWing(false);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aNormal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('aColor', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
  geometry.setAttribute('aWingMeta', new THREE.Float32BufferAttribute(wingMeta, 3));

  const material = createButterflyMaterial();
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;

  return { points, material, palette };
}

function createButterflyMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute vec3 aNormal;
      attribute vec3 aColor;
      attribute float aSize;
      attribute vec3 aWingMeta; // x: side, y: wingType, z: radial u

      uniform float uFlapPhase;
      uniform float uFlapAmp;
      uniform float uPointScale;
      uniform float uViewportHeight;
      uniform float uOpacity;

      varying vec3 vColor;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying float vOpacity;

      void main() {
        vec3 p = position;
        vec3 n = aNormal;

        float side = aWingMeta.x;
        float wingType = aWingMeta.y;
        float radial = aWingMeta.z;

        if (abs(side) > 0.5) {
          // Slight phase delay on hindwings for fluid organic wingbeat
          float phaseOffset = wingType > 1.5 ? -0.35 : 0.0;
          float angle = sin(uFlapPhase + phaseOffset) * uFlapAmp + 0.18;
          // Flex slightly along outer wing span
          float flexAngle = angle * (1.0 + radial * 0.16);
          float c = cos(flexAngle * side);
          float s = sin(flexAngle * side);

          // Rotate around body Z axis
          float rx = p.x * c - p.y * s;
          float ry = p.x * s + p.y * c;
          p.x = rx;
          p.y = ry;

          float nx = n.x * c - n.y * s;
          float ny = n.x * s + n.y * c;
          n.x = nx;
          n.y = ny;
        }

        vec4 worldPos = modelMatrix * vec4(p, 1.0);
        vec4 mvPos = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPos;

        float dist = max(-mvPos.z, 0.25);
        gl_PointSize = clamp(aSize * uPointScale * (uViewportHeight / dist), 1.8, 22.0);

        vColor = aColor;
        vNormal = normalize(mat3(modelMatrix) * n);
        vWorldPos = worldPos.xyz;
        vOpacity = uOpacity;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying float vOpacity;

      void main() {
        if (vOpacity <= 0.01) discard;
        vec2 p = gl_PointCoord - 0.5;
        float box = max(abs(p.x), abs(p.y));
        if (box > 0.40) discard;

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vNormal);
        if (dot(N, V) < 0.0) N = -N;

        vec3 Lkey = normalize(vec3(-0.55, 0.85, 0.55));
        float key = max(dot(N, Lkey), 0.0) * 0.7 + 0.35;
        float irid = pow(1.0 - max(dot(N, V), 0.0), 1.6) * 0.45;

        vec3 col = vColor * (key + 0.25) + vColor * irid;
        gl_FragColor = vec4(col, vOpacity);
      }
    `,
    transparent: true,
    depthWrite: true,
    uniforms: {
      uFlapPhase: { value: 0 },
      uFlapAmp: { value: 0.78 },
      uPointScale: { value: 0.025 },
      uViewportHeight: { value: 900 },
      uOpacity: { value: 1.0 },
    },
  });
}
