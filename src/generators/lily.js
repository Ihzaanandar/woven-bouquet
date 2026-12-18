import {
  buildBasis,
  clamp,
  computeSheetNormals,
  mixRgb,
  smoothstep,
  toWorld,
} from '../utils/math.js';

export const LILY_PALETTES = {
  stargazer: {
    throat: [0.68, 0.84, 0.42],
    midrib: [0.62, 0.06, 0.30],
    body: [0.95, 0.24, 0.56],
    edge: [1.0, 0.96, 0.98],
    spot: [0.34, 0.02, 0.13],
    filament: [0.72, 0.88, 0.52],
    anther: [0.85, 0.28, 0.06],
  },
  sunset: {
    throat: [0.78, 0.86, 0.36],
    midrib: [0.82, 0.22, 0.05],
    body: [0.98, 0.52, 0.16],
    edge: [1.0, 0.92, 0.72],
    spot: [0.55, 0.08, 0.02],
    filament: [0.80, 0.88, 0.44],
    anther: [0.72, 0.18, 0.04],
  },
};

function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Generates a Stargazer (or Sunset) Lily with 6 recurved petals,
 * 6 solid stamens + anthers, and a central pistil.
 */
export function generateLily(collector, opts) {
  const {
    origin = [0, 0, 0],
    dir = [0, 1, 0],
    scale = 1.0,
    density = 1.0,
    palette = LILY_PALETTES.stargazer,
    roll = 0,
    partType = 3,
    dewDensity = 0.045,
  } = opts;

  const basis = buildBasis(dir);
  const rows = Math.max(20, Math.round(40 * density));
  const cols = Math.max(12, Math.round(22 * density));

  for (let pIdx = 0; pIdx < 6; pIdx++) {
    const isInner = pIdx % 2 === 1;
    const baseAngle = roll + (pIdx * Math.PI) / 3;
    const cosA = Math.cos(baseAngle);
    const sinA = Math.sin(baseAngle);

    const petalLen = (isInner ? 0.92 : 1.0) * scale;
    const petalHalfW = (isInner ? 0.28 : 0.32) * scale;
    const liftAngle = isInner ? 0.44 : 0.28;

    const grid = new Array(rows * cols);
    const colors = new Array(rows * cols);
    const widths = new Float32Array(rows);
    const dews = new Float32Array(rows * cols);

    for (let r = 0; r < rows; r++) {
      const u = r / (rows - 1);
      const widthEnv =
        (0.16 + 0.84 * Math.pow(Math.sin(u * Math.PI), 0.7)) *
        (1.0 - 0.12 * Math.pow(u, 3.0));
      widths[r] = widthEnv;

      const forwardDist = u * petalLen * Math.cos(liftAngle) + 0.02 * scale;
      const archY =
        Math.sin(u * Math.PI * 0.72) * 0.21 * scale +
        u * petalLen * Math.sin(liftAngle) * 0.52 -
        Math.pow(Math.max(u - 0.48, 0), 1.85) * 0.56 * scale;

      for (let c = 0; c < cols; c++) {
        const v = (c / (cols - 1)) * 2 - 1;
        const av = Math.abs(v);
        const w = v * petalHalfW * widthEnv;

        const ribCrease = -0.026 * scale * Math.exp(-v * v * 9.0) * (1.0 - 0.5 * u);
        const cup = 0.05 * scale * (v * v) * Math.sin(u * Math.PI);
        const ruffle =
          0.013 * scale * Math.sin(u * 15.0 + pIdx * 1.7) * Math.pow(av, 1.5) * smoothstep(0.15, 0.8, u);

        const rad = forwardDist + (isInner ? 0.01 : 0.0);
        const ly = archY + ribCrease + cup + ruffle;
        const lx = cosA * rad - sinA * w;
        const lz = sinA * rad + cosA * w;

        grid[r * cols + c] = toWorld(origin, basis, lx, ly, lz);

        const edgeMask = smoothstep(0.58, 0.90, av) + smoothstep(0.84, 0.98, u) * 0.78;
        let col = mixRgb(palette.body, palette.edge, clamp(edgeMask, 0, 1));

        const midMask =
          (1.0 - smoothstep(0.0, 0.22, av)) *
          smoothstep(0.08, 0.24, u) *
          (1.0 - smoothstep(0.70, 0.92, u));
        col = mixRgb(col, palette.midrib, midMask * 0.76);

        const throatMask = 1.0 - smoothstep(0.04, 0.22, u);
        col = mixRgb(col, palette.throat, throatMask * 0.94);

        if (u > 0.14 && u < 0.74 && av < 0.66) {
          const cellU = Math.floor(u * 24);
          const cellV = Math.floor((v + 1) * 11);
          const h = hash2(cellU + pIdx * 31, cellV + pIdx * 17);
          if (h > 0.80 && av > 0.05) {
            col = mixRgb(col, palette.spot, 0.9);
          }
        }

        colors[r * cols + c] = col;
        dews[r * cols + c] = hash2(r * 1.3 + pIdx * 7, c * 1.7) < dewDensity ? 1.0 : 0.0;
      }
    }

    const normals = computeSheetNormals(grid, rows, cols, basis.up);
    for (let r = 0; r < rows; r++) {
      const wEnv = widths[r];
      // Thin out overlapping columns only at very narrow base/tip so voxel density stays uniform
      for (let c = 0; c < cols; c++) {
        if (wEnv < 0.55 && hash2(r * 3.1 + pIdx, c * 7.3) > wEnv * 1.45) continue;
        const i = r * cols + c;
        collector.add(grid[i], normals[i], colors[i], 0.92, partType, dews[i], 0.85);
      }
    }
  }

  // 6 Stamens: curved pale-green filaments + filled 3D burnt-orange anthers
  const filSteps = Math.max(10, Math.round(16 * density));
  for (let sIdx = 0; sIdx < 6; sIdx++) {
    const a = roll + (sIdx * Math.PI) / 3 + Math.PI / 6;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    const sLen = 0.54 * scale;

    for (let i = 0; i < filSteps; i++) {
      const t = i / (filSteps - 1);
      const rad = 0.025 * scale + t * 0.21 * scale + Math.pow(t, 2.0) * 0.055 * scale;
      const ly = t * sLen - 0.07 * scale * Math.pow(t, 2.4);
      const thickness = 0.012 * scale * (1.0 - 0.3 * t);

      for (let k = 0; k < 4; k++) {
        const ka = (k / 4) * Math.PI * 2;
        const pos = toWorld(
          origin,
          basis,
          cosA * rad + Math.cos(ka) * thickness,
          ly,
          sinA * rad + Math.sin(ka) * thickness
        );
        const norm = toWorld([0, 0, 0], basis, Math.cos(ka), 0.25, Math.sin(ka));
        collector.add(pos, norm, palette.filament, 0.72, partType, 0.0, 0.65);
      }
    }

    // Solid oblong anther (layered concentric shells so it never looks hollow)
    const tipR = 0.29 * scale;
    const tipY = sLen - 0.07 * scale;
    const antherLenSteps = Math.max(7, Math.round(11 * density));
    for (let j = 0; j < antherLenSteps; j++) {
      const u = j / (antherLenSteps - 1);
      const along = (u * 2 - 1) * 0.072 * scale;
      const maxThick = Math.sin(u * Math.PI) * 0.024 * scale;
      for (let shell = 0; shell < 2; shell++) {
        const r = shell === 0 ? maxThick : maxThick * 0.45;
        const ringCount = shell === 0 ? 6 : 3;
        for (let q = 0; q < ringCount; q++) {
          const qa = (q / ringCount) * Math.PI * 2;
          const lx = cosA * tipR + Math.cos(qa) * r - sinA * along * 0.65;
          const lz = sinA * tipR + Math.sin(qa) * r + cosA * along * 0.65;
          const ly = tipY + along * 0.85;
          const pos = toWorld(origin, basis, lx, ly, lz);
          const norm = toWorld([0, 0, 0], basis, Math.cos(qa), 0.35, Math.sin(qa));
          collector.add(pos, norm, palette.anther, 0.82, partType, 0.0, 0.7);
        }
      }
    }
  }

  // Central pistil
  const pistilSteps = Math.max(10, Math.round(16 * density));
  for (let i = 0; i < pistilSteps; i++) {
    const t = i / (pistilSteps - 1);
    const ly = t * 0.60 * scale;
    const isStigma = t > 0.82;
    const r = (isStigma ? 0.028 : 0.013) * scale;
    const col = isStigma ? [0.78, 0.28, 0.50] : palette.filament;
    for (let k = 0; k < 5; k++) {
      const ka = (k / 5) * Math.PI * 2;
      const pos = toWorld(origin, basis, Math.cos(ka) * r, ly, Math.sin(ka) * r);
      const norm = toWorld([0, 0, 0], basis, Math.cos(ka), 0.4, Math.sin(ka));
      collector.add(pos, norm, col, 0.76, partType, 0.0, 0.65);
    }
  }
}

/**
 * Closed Stargazer Lily bud with 3-ribbed teardrop profile.
 */
export function generateLilyBud(collector, opts) {
  const {
    origin = [0, 0, 0],
    dir = [0, 1, 0],
    scale = 1.0,
    density = 1.0,
    palette = LILY_PALETTES.stargazer,
    partType = 3,
  } = opts;

  const basis = buildBasis(dir);
  const rows = Math.max(14, Math.round(24 * density));
  const cols = Math.max(14, Math.round(22 * density));
  const budLen = 0.74 * scale;
  const maxR = 0.105 * scale;

  const grid = new Array(rows * cols);
  const colors = new Array(rows * cols);

  for (let r = 0; r < rows; r++) {
    const u = r / (rows - 1);
    const profile = Math.pow(Math.sin(u * Math.PI), 0.78) * (1.0 - 0.22 * u);
    const ly = u * budLen;

    for (let c = 0; c < cols; c++) {
      const theta = (c / (cols - 1)) * Math.PI * 2;
      const rib = 1.0 + 0.18 * Math.cos(3 * theta);
      const rad = maxR * profile * rib;
      const lx = Math.cos(theta) * rad;
      const lz = Math.sin(theta) * rad;
      grid[r * cols + c] = toWorld(origin, basis, lx, ly, lz);

      let col = mixRgb(palette.throat, palette.body, smoothstep(0.14, 0.62, u));
      col = mixRgb(col, palette.edge, smoothstep(0.80, 0.98, u) * 0.82);
      colors[r * cols + c] = col;
    }
  }

  const normals = computeSheetNormals(grid, rows, cols, basis.up);
  for (let i = 0; i < rows * cols; i++) {
    collector.add(grid[i], normals[i], colors[i], 0.88, partType, 0.0, 0.8);
  }
}
