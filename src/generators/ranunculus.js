import {
  buildBasis,
  computeSheetNormals,
  mixRgb,
  smoothstep,
  toWorld,
} from '../utils/math.js';

const RANUNCULUS_PALETTE = {
  eye: [0.64, 0.78, 0.34],
  core: [0.96, 0.44, 0.30],
  mid: [1.0, 0.70, 0.52],
  outer: [1.0, 0.86, 0.74],
};

const GOLDEN_ANGLE = 2.39996323;

/**
 * Generates a tightly layered concentric dome Peach Ranunculus.
 */
export function generateRanunculus(collector, opts) {
  const {
    origin = [0, 0, 0],
    dir = [0, 1, 0],
    scale = 1.0,
    density = 1.0,
    palette = RANUNCULUS_PALETTE,
    roll = 0,
    partType = 3,
  } = opts;

  const basis = buildBasis(dir);
  const numPetals = Math.max(26, Math.round(34 * Math.min(1.1, Math.sqrt(density))));
  const rows = Math.max(7, Math.round(10 * density));
  const cols = Math.max(15, Math.round(19 * density));

  for (let k = 0; k < numPetals; k++) {
    const q = k / (numPetals - 1);
    const baseAngle = roll + k * GOLDEN_ANGLE;
    const span = 1.15 - 0.25 * q;

    const baseR = (0.014 + 0.21 * Math.pow(q, 0.9)) * scale;
    const petalH = (0.18 + 0.09 * Math.sin(q * Math.PI * 0.9)) * scale;
    const cupFlare = (0.018 + 0.11 * Math.pow(q, 1.25)) * scale;

    const grid = new Array(rows * cols);
    const colors = new Array(rows * cols);

    for (let r = 0; r < rows; r++) {
      const s = r / (rows - 1);
      const inward = q < 0.5 ? -0.022 * scale * s * s : 0.0;
      const rad = baseR + Math.sin(s * Math.PI * 0.72) * cupFlare + inward;
      const ly = s * petalH * (1.0 - 0.16 * q) + 0.05 * scale * (1.0 - q);

      for (let c = 0; c < cols; c++) {
        const u = (c / (cols - 1)) * 2 - 1;
        const angle = baseAngle + u * span * (0.65 + 0.35 * Math.sin(s * Math.PI * 0.7));
        const pRad = rad * (1.0 - 0.04 * u * u);

        const lx = Math.cos(angle) * pRad;
        const lz = Math.sin(angle) * pRad;
        grid[r * cols + c] = toWorld(origin, basis, lx, ly, lz);

        let col = q < 0.12 ? mixRgb(palette.eye, palette.core, q / 0.12) : palette.core;
        col = mixRgb(col, palette.mid, smoothstep(0.14, 0.65, q * 0.72 + s * 0.3));
        col = mixRgb(col, palette.outer, smoothstep(0.65, 1.0, q * 0.75 + s * 0.3));
        const baseShade = 0.80 + 0.20 * smoothstep(0.0, 0.45, s);
        colors[r * cols + c] = [col[0] * baseShade, col[1] * baseShade, col[2] * baseShade];
      }
    }

    const outward = [
      Math.cos(baseAngle) * basis.right[0] + Math.sin(baseAngle) * basis.forward[0],
      Math.cos(baseAngle) * basis.right[1] + Math.sin(baseAngle) * basis.forward[1] + 0.35,
      Math.cos(baseAngle) * basis.right[2] + Math.sin(baseAngle) * basis.forward[2],
    ];
    const normals = computeSheetNormals(grid, rows, cols, outward);
    for (let i = 0; i < grid.length; i++) {
      collector.add(grid[i], normals[i], colors[i], 0.85, partType, 0.0, 0.65);
    }
  }
}
