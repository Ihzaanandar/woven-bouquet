import {
  buildBasis,
  computeSheetNormals,
  mixRgb,
  smoothstep,
  toWorld,
} from '../utils/math.js';

const PEONY_PALETTE = {
  centerGold: [0.98, 0.82, 0.32],
  inner: [0.96, 0.56, 0.72],
  mid: [0.99, 0.76, 0.86],
  outer: [1.0, 0.91, 0.95],
};

const GOLDEN_ANGLE = 2.39996323;

/**
 * Generates a full, puffy pale-pink Peony with dense ruffled petals and golden center.
 */
export function generatePeony(collector, opts) {
  const {
    origin = [0, 0, 0],
    dir = [0, 1, 0],
    scale = 1.0,
    density = 1.0,
    palette = PEONY_PALETTE,
    roll = 0,
    partType = 3,
    dewDensity = 0.03,
  } = opts;

  const basis = buildBasis(dir);

  // Visible warm golden stamen cluster at the peony center
  const stamenCount = Math.round(42 * density);
  for (let i = 0; i < stamenCount; i++) {
    const a = i * GOLDEN_ANGLE;
    const r = Math.sqrt(i / stamenCount) * 0.095 * scale;
    const pos = toWorld(origin, basis, Math.cos(a) * r, 0.25 * scale, Math.sin(a) * r);
    collector.add(pos, basis.up, palette.centerGold, 0.85, partType, 0.0, 0.6);
  }

  const numPetals = Math.max(18, Math.round(24 * Math.min(1.15, Math.sqrt(density))));
  const rows = Math.max(10, Math.round(13 * density));
  const cols = Math.max(20, Math.round(26 * density));

  for (let k = 0; k < numPetals; k++) {
    const q = k / (numPetals - 1);
    const baseAngle = roll + k * GOLDEN_ANGLE;
    const span = 1.25 - 0.28 * q;

    const baseR = (0.065 + 0.19 * Math.pow(q, 0.78)) * scale;
    const petalH = (0.25 + 0.12 * Math.sin(q * Math.PI)) * scale;
    const bowlFlare = (0.06 + 0.22 * Math.pow(q, 1.15)) * scale;

    const grid = new Array(rows * cols);
    const colors = new Array(rows * cols);
    const dews = new Float32Array(rows * cols);

    for (let r = 0; r < rows; r++) {
      const s = r / (rows - 1);
      const rad = baseR + Math.sin(s * Math.PI * 0.78) * bowlFlare;
      const wave =
        Math.sin(s * 5.0 + k * 2.1) * 0.018 * scale * smoothstep(0.35, 1.0, s);
      const ly = s * petalH * (1.0 - 0.22 * q) + 0.04 * scale;

      for (let c = 0; c < cols; c++) {
        const u = (c / (cols - 1)) * 2 - 1;
        const angle = baseAngle + u * span * (0.60 + 0.40 * Math.sin(s * Math.PI * 0.65));
        const ruffle = Math.sin(u * Math.PI * 3.5 + k * 1.7) * 0.025 * scale * smoothstep(0.35, 1.0, s);
        const pRad = rad * (1.0 - 0.04 * u * u) + wave;

        const lx = Math.cos(angle) * pRad;
        const lz = Math.sin(angle) * pRad;
        grid[r * cols + c] = toWorld(origin, basis, lx, ly + ruffle, lz);

        let col = mixRgb(palette.inner, palette.mid, smoothstep(0.0, 0.62, q * 0.58 + s * 0.46));
        col = mixRgb(col, palette.outer, smoothstep(0.62, 1.0, q * 0.55 + s * 0.5));
        const depthShade = 0.80 + 0.20 * smoothstep(0.0, 0.45, s);
        colors[r * cols + c] = [col[0] * depthShade, col[1] * depthShade, col[2] * depthShade];
        dews[r * cols + c] =
          s > 0.72 && Math.sin(k * 13.1 + r * 5.3 + c * 7.7) > 1.0 - dewDensity * 2.2
            ? 1.0
            : 0.0;
      }
    }

    const outward = [
      Math.cos(baseAngle) * basis.right[0] + Math.sin(baseAngle) * basis.forward[0],
      Math.cos(baseAngle) * basis.right[1] + Math.sin(baseAngle) * basis.forward[1] + 0.4,
      Math.cos(baseAngle) * basis.right[2] + Math.sin(baseAngle) * basis.forward[2],
    ];
    const normals = computeSheetNormals(grid, rows, cols, outward);
    for (let i = 0; i < grid.length; i++) {
      collector.add(grid[i], normals[i], colors[i], 0.88, partType, dews[i], 0.75);
    }
  }
}
