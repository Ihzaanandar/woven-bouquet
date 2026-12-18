import * as THREE from 'three';

const GOLDEN_ANGLE = 2.39996323;

/**
 * Adds dense voxel-textured foliage/moss filler inside the dome crevices
 * so peering between blooms reveals organic dark-green voxel texture instead of void.
 */
export function generateInnerFoliageCore(collector, opts = {}) {
  const { density = 1.0, partType = 2 } = opts;
  const center = [0, 1.12, 0];
  const layers = [
    { count: Math.round(1350 * density), rMin: 0.72, rMax: 1.25, yScale: 0.65 },
    { count: Math.round(650 * density), rMin: 0.35, rMax: 0.78, yScale: 0.68 },
  ];

  for (const layer of layers) {
    for (let i = 0; i < layer.count; i++) {
      const q = (i + 0.5) / layer.count;
      const polar = Math.acos(1 - q * 1.38);
      const azim = i * GOLDEN_ANGLE;
      const r = layer.rMin + ((i * 0.6180339) % 1) * (layer.rMax - layer.rMin);

      const nx = Math.sin(polar) * Math.cos(azim);
      const ny = Math.cos(polar);
      const nz = Math.sin(polar) * Math.sin(azim);

      const pos = [
        center[0] + nx * r,
        center[1] + ny * r * layer.yScale,
        center[2] + nz * r,
      ];
      const shade = 0.64 + 0.36 * ((i * 0.37) % 1);
      const col = [0.14 * shade, 0.34 * shade, 0.16 * shade];
      collector.add(pos, [nx, ny, nz], col, 1.16, partType, 0.0, 0.35);
    }
  }
}

/**
 * Creates a lightweight opaque backing mesh tucked just inside the tighter wrapper cone
 * and deep dome core so background never bleeds through stitch seams.
 */
export function createOcclusionCore(config) {
  const material = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying float vWorldY;
      varying vec3 vColor;
      attribute vec3 aFillColor;

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldY = wp.y;
        vColor = aFillColor;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uRevealY;
      uniform float uUnravel;
      varying float vWorldY;
      varying vec3 vColor;

      void main() {
        if (vWorldY > uRevealY || uUnravel > 0.38) discard;
        float fade = 1.0 - smoothstep(0.05, 0.38, uUnravel);
        gl_FragColor = vec4(vColor * fade, 1.0);
      }
    `,
    side: THREE.DoubleSide,
    depthWrite: true,
    depthTest: true,
    uniforms: {
      uRevealY: { value: -2.5 },
      uUnravel: { value: 0.0 },
    },
  });

  // 1. Tighter inner wrapper occlusion cone matching new sleek wrapper radius
  const coneSegs = 40;
  const coneRings = 26;
  const waistT = 0.27;
  const conePos = [];
  const coneCol = [];
  const coneIdx = [];

  for (let r = 0; r <= coneRings; r++) {
    const t = r / coneRings;
    let baseR;
    if (t < waistT) {
      const k = (waistT - t) / waistT;
      baseR = 0.25 + Math.pow(k, 1.35) * 0.40;
    } else {
      const k = (t - waistT) / (1.0 - waistT);
      baseR = 0.25 + Math.pow(k, 1.05) * 1.32 + Math.pow(k, 3.0) * 0.14;
    }
    const y = -1.90 + t * (1.22 - -1.90);
    // Warm shaded mauve-plum inner tone matching wrapper fabric
    const shade = 0.72 + 0.28 * (1.0 - t);
    const cr = 0.18 * shade;
    const cg = 0.09 * shade;
    const cb = 0.13 * shade;

    for (let c = 0; c <= coneSegs; c++) {
      const theta = (c / coneSegs) * Math.PI * 2;
      conePos.push(Math.cos(theta) * baseR, y, Math.sin(theta) * baseR);
      coneCol.push(cr, cg, cb);
    }
  }

  for (let r = 0; r < coneRings; r++) {
    for (let c = 0; c < coneSegs; c++) {
      const a = r * (coneSegs + 1) + c;
      const b = a + coneSegs + 1;
      coneIdx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }

  const coneGeo = new THREE.BufferGeometry();
  coneGeo.setAttribute('position', new THREE.Float32BufferAttribute(conePos, 3));
  coneGeo.setAttribute('aFillColor', new THREE.Float32BufferAttribute(coneCol, 3));
  coneGeo.setIndex(coneIdx);

  // 2. Deep recessed core sphere tucked well inside the overflowing flower dome
  const sphereGeo = new THREE.SphereGeometry(0.86, 24, 18);
  sphereGeo.scale(1.05, 0.70, 1.05);
  sphereGeo.translate(0, 1.05, 0);
  const sCount = sphereGeo.attributes.position.count;
  const sCol = new Float32Array(sCount * 3);
  for (let i = 0; i < sCount; i++) {
    sCol[i * 3] = 0.018;
    sCol[i * 3 + 1] = 0.032;
    sCol[i * 3 + 2] = 0.020;
  }
  sphereGeo.setAttribute('aFillColor', new THREE.BufferAttribute(sCol, 3));

  const group = new THREE.Group();
  group.add(new THREE.Mesh(coneGeo, material));
  group.add(new THREE.Mesh(sphereGeo, material));

  return {
    group,
    material,
    update(t, unravel) {
      const { weaveStart, weaveEnd } = config.TIMING;
      const p = Math.max(0, Math.min(1, (t - (weaveStart + 0.9)) / (weaveEnd - weaveStart - 1.2)));
      material.uniforms.uRevealY.value = -2.2 + p * 4.8;
      material.uniforms.uUnravel.value = unravel;
    },
  };
}
