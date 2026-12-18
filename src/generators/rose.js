import {
  buildBasis,
  computeSheetNormals,
  mixRgb,
  smoothstep,
  toWorld,
} from '../utils/math.js';

export const ROSE_PALETTES = {
  dustyPink: {
    deep: [0.64, 0.16, 0.30],
    mid: [0.88, 0.44, 0.56],
    edge: [0.98, 0.74, 0.82],
  },
  champagne: {
    deep: [0.80, 0.58, 0.40],
    mid: [0.95, 0.83, 0.66],
    edge: [1.0, 0.96, 0.86],
  },
  sunsetOrange: {
    deep: [0.76, 0.18, 0.08],
    mid: [0.97, 0.45, 0.16],
    edge: [1.0, 0.76, 0.40],
  },
};

const GOLDEN_ANGLE = 2.39996323;

/**
 * Generates a compact, lush spiral Rose with dense velvety voxel petals
 * and gracefully rolled outer rims.
 */
export function generateRose(collector, opts) {
  const {
    origin = [0, 0, 0],
    dir = [0, 1, 0],
    scale = 1.0,
    density = 1.0,
    palette = ROSE_PALETTES.dustyPink,
    roll = 0,
    partType = 3,
    dewDensity = 0.025,
  } = opts;

  const basis = buildBasis(dir);
  const numPetals = Math.max(16, Math.round(22 * Math.min(1.15, Math.sqrt(density))));
  const rows = Math.max(11, Math.round(14 * density));
  const cols = Math.max(22, Math.round(28 * density));

  for (let k = 0; k < numPetals; k++) {
    const q = k / (numPetals - 1);
    const baseAngle = roll + k * GOLDEN_ANGLE;
    const span = (1.35 - 0.35 * q) * 0.82;

    // Compact rose radius (~0.36 * scale) so petals form a tight sculpted cup
    const baseR = (0.025 + 0.19 * Math.pow(q, 0.82)) * scale;
    const petalH = (0.24 + 0.14 * Math.sin(q * Math.PI * 0.85)) * scale;
    const flare = (0.03 + 0.17 * Math.pow(q, 1.35)) * scale;
    const curlOut = (0.015 + 0.055 * Math.pow(q, 1.1)) * scale;

    const grid = new Array(rows * cols);
    const colors = new Array(rows * cols);
    const dews = new Float32Array(rows * cols);

    for (let r = 0; r < rows; r++) {
      const s = r / (rows - 1);
      const curl = Math.pow(Math.max(s - 0.58, 0) / 0.42, 2.0) * curlOut;
      const rad = baseR + Math.sin(s * Math.PI * 0.65) * flare + curl;
      const ly = s * petalH - curl * 0.45 + 0.035 * scale * (1.0 - q);

      for (let c = 0; c < cols; c++) {
        const u = (c / (cols - 1)) * 2 - 1;
        const angle = baseAngle + u * span * (0.65 + 0.35 * Math.sin(s * Math.PI * 0.6));
        const rimNotch = 1.0 - 0.05 * u * u;
        const pRad = rad * rimNotch;

        const lx = Math.cos(angle) * pRad;
        const lz = Math.sin(angle) * pRad;
        grid[r * cols + c] = toWorld(origin, basis, lx, ly, lz);

        const coreMix = smoothstep(0.0, 0.92, q * 0.60 + s * 0.48);
        let col = mixRgb(palette.deep, palette.mid, smoothstep(0.0, 0.55, coreMix));
        col = mixRgb(col, palette.edge, smoothstep(0.55, 1.0, coreMix));

        const baseShade = 0.76 + 0.24 * smoothstep(0.0, 0.42, s);
        colors[r * cols + c] = [col[0] * baseShade, col[1] * baseShade, col[2] * baseShade];
        dews[r * cols + c] =
          s > 0.72 && Math.sin(k * 17.3 + r * 9.1 + c * 3.7) > 1.0 - dewDensity * 2.0
            ? 1.0
            : 0.0;
      }
    }

    const outward = [
      Math.cos(baseAngle) * basis.right[0] + Math.sin(baseAngle) * basis.forward[0],
      Math.cos(baseAngle) * basis.right[1] + Math.sin(baseAngle) * basis.forward[1] + 0.3,
      Math.cos(baseAngle) * basis.right[2] + Math.sin(baseAngle) * basis.forward[2],
    ];
    const normals = computeSheetNormals(grid, rows, cols, outward);

    for (let i = 0; i < rows * cols; i++) {
      collector.add(grid[i], normals[i], colors[i], 0.88, partType, dews[i], 0.75);
    }
  }
}
