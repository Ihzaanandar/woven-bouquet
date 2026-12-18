import {
  buildBasis,
  computeSheetNormals,
  mixRgb,
  smoothstep,
  toWorld,
} from '../utils/math.js';

export const CARNATION_PALETTES = {
  pink: {
    deep: [0.78, 0.12, 0.36],
    mid: [0.98, 0.30, 0.56],
    rim: [1.0, 0.90, 0.95],
  },
  coral: {
    deep: [0.78, 0.18, 0.10],
    mid: [0.99, 0.46, 0.34],
    rim: [1.0, 0.88, 0.74],
  },
};

/**
 * Generates a ruffled Carnation with dense continuous serrated/zig-zag margins.
 */
export function generateCarnation(collector, opts) {
  const {
    origin = [0, 0, 0],
    dir = [0, 1, 0],
    scale = 1.0,
    density = 1.0,
    palette = CARNATION_PALETTES.pink,
    roll = 0,
    partType = 3,
  } = opts;

  const basis = buildBasis(dir);
  const tiers = 5;
  const rows = Math.max(8, Math.round(11 * density));
  const colsBase = Math.max(54, Math.round(76 * density));

  for (let t = 0; t < tiers; t++) {
    const q = t / (tiers - 1);
    const cols = Math.round(colsBase * (0.55 + 0.55 * q));
    const grid = new Array(rows * cols);
    const colors = new Array(rows * cols);

    const baseR = (0.03 + q * 0.16) * scale;
    const flareR = (0.06 + q * 0.12) * scale;
    const tierH = (0.25 - q * 0.07) * scale;
    const teethCount = 12 + t * 4;

    for (let r = 0; r < rows; r++) {
      const s = r / (rows - 1);
      for (let c = 0; c < cols; c++) {
        const theta = roll + (c / cols) * Math.PI * 2 + t * 0.6;
        const serration =
          Math.abs(Math.sin(theta * teethCount)) * 0.072 * scale * smoothstep(0.45, 1.0, s);
        const pleat = Math.sin(theta * (6 + t * 3)) * 0.032 * scale * smoothstep(0.25, 1.0, s);

        const rad = baseR + s * flareR + pleat;
        const ly = s * tierH + serration + 0.04 * scale;

        const lx = Math.cos(theta) * rad;
        const lz = Math.sin(theta) * rad;
        grid[r * cols + c] = toWorld(origin, basis, lx, ly, lz);

        let col = mixRgb(palette.deep, palette.mid, smoothstep(0.0, 0.70, s * 0.7 + q * 0.3));
        col = mixRgb(col, palette.rim, smoothstep(0.76, 1.0, s) * 0.90);
        colors[r * cols + c] = col;
      }
    }

    const normals = computeSheetNormals(grid, rows, cols, basis.up);
    for (let i = 0; i < grid.length; i++) {
      collector.add(grid[i], normals[i], colors[i], 0.86, partType, 0.0, 0.75);
    }
  }
}
