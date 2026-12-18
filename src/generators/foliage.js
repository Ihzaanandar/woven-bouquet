import {
  buildBasis,
  computeSheetNormals,
  mixRgb,
  smoothstep,
  toWorld,
} from '../utils/math.js';

const EUCALYPTUS_PALETTE = {
  stem: [0.42, 0.52, 0.46],
  inner: [0.36, 0.52, 0.46],
  outer: [0.58, 0.74, 0.68],
};

const DARK_LEAF_PALETTE = {
  midrib: [0.18, 0.44, 0.22],
  body: [0.24, 0.56, 0.28],
  edge: [0.36, 0.70, 0.36],
};

/**
 * Generates an arcing silvery-sage Eucalyptus sprig with opposite round coin leaves.
 */
export function generateEucalyptus(collector, opts) {
  const {
    origin = [0, 0, 0],
    dir = [0, 1, 0],
    scale = 1.0,
    density = 1.0,
    roll = 0,
    partType = 2,
  } = opts;

  const basis = buildBasis(dir);
  const stemLen = 1.08 * scale;
  const stemSteps = Math.max(14, Math.round(22 * density));

  for (let i = 0; i < stemSteps; i++) {
    const t = i / (stemSteps - 1);
    const arc = Math.pow(t, 1.6) * 0.16 * scale;
    const pos = toWorld(origin, basis, Math.cos(roll) * arc, t * stemLen, Math.sin(roll) * arc);
    collector.add(pos, basis.right, EUCALYPTUS_PALETTE.stem, 0.72, partType, 0.0, 0.8);
  }

  // Opposite pairs of silver-dollar eucalyptus leaves
  const pairs = 6;
  const lRows = Math.max(7, Math.round(10 * density));
  const lCols = Math.max(7, Math.round(10 * density));

  for (let p = 0; p < pairs; p++) {
    const u = (p + 1) / (pairs + 1);
    const t = 0.22 + u * 0.72;
    const arc = Math.pow(t, 1.6) * 0.16 * scale;
    const nodePos = toWorld(origin, basis, Math.cos(roll) * arc, t * stemLen, Math.sin(roll) * arc);
    const leafSize = (0.145 - u * 0.05) * scale;

    for (const side of [-1, 1]) {
      const a = roll + (p % 2) * 0.65 + (side === 1 ? 0 : Math.PI);
      const leafDir = toWorld([0, 0, 0], basis, Math.cos(a) * 0.85, 0.52, Math.sin(a) * 0.85);
      const lBasis = buildBasis(leafDir);

      const grid = new Array(lRows * lCols);
      const colors = new Array(lRows * lCols);

      for (let r = 0; r < lRows; r++) {
        const sr = r / (lRows - 1);
        const rad = sr * leafSize * 1.45;
        const wSpan = Math.sin(sr * Math.PI) * leafSize * 0.82;
        for (let c = 0; c < lCols; c++) {
          const v = (c / (lCols - 1)) * 2 - 1;
          const cup = v * v * 0.018 * scale;
          const pos = toWorld(nodePos, lBasis, v * wSpan, rad, cup);
          grid[r * lCols + c] = pos;
          colors[r * lCols + c] = mixRgb(
            EUCALYPTUS_PALETTE.inner,
            EUCALYPTUS_PALETTE.outer,
            smoothstep(0.15, 0.9, sr * 0.6 + Math.abs(v) * 0.4)
          );
        }
      }
      const norms = computeSheetNormals(grid, lRows, lCols, lBasis.forward);
      for (let i = 0; i < grid.length; i++) {
        collector.add(grid[i], norms[i], colors[i], 0.85, partType, 0.0, 0.85);
      }
    }
  }
}

/**
 * Generates a pointed dark-green filler leaf (rose/lily foliage).
 */
export function generateDarkLeaf(collector, opts) {
  const {
    origin = [0, 0, 0],
    dir = [0, 1, 0],
    scale = 1.0,
    density = 1.0,
    roll = 0,
    partType = 2,
  } = opts;

  const basis = buildBasis(dir);
  const rows = Math.max(12, Math.round(20 * density));
  const cols = Math.max(8, Math.round(13 * density));

  const leafLen = 0.72 * scale;
  const leafHalfW = 0.22 * scale;

  const grid = new Array(rows * cols);
  const colors = new Array(rows * cols);

  const cosR = Math.cos(roll);
  const sinR = Math.sin(roll);

  for (let r = 0; r < rows; r++) {
    const u = r / (rows - 1);
    const widthEnv = Math.pow(Math.sin(u * Math.PI), 0.75) * (1.0 - 0.15 * u);
    const archY = Math.sin(u * Math.PI * 0.7) * 0.14 * scale - Math.pow(u, 2.0) * 0.22 * scale;
    const forward = u * leafLen;

    for (let c = 0; c < cols; c++) {
      const v = (c / (cols - 1)) * 2 - 1;
      const w = v * leafHalfW * widthEnv;
      const vFold = Math.abs(v) * 0.032 * scale;

      const lx = cosR * forward - sinR * w;
      const lz = sinR * forward + cosR * w;
      grid[r * cols + c] = toWorld(origin, basis, lx, archY + vFold, lz);

      const midMask = 1.0 - smoothstep(0.0, 0.2, Math.abs(v));
      let col = mixRgb(DARK_LEAF_PALETTE.body, DARK_LEAF_PALETTE.edge, smoothstep(0.3, 1.0, Math.abs(v)));
      col = mixRgb(col, DARK_LEAF_PALETTE.midrib, midMask * 0.65);
      colors[r * cols + c] = col;
    }
  }

  const normals = computeSheetNormals(grid, rows, cols, basis.up);
  for (let i = 0; i < grid.length; i++) {
    collector.add(grid[i], normals[i], colors[i], 0.9, partType, 0.0, 0.7);
  }
}
