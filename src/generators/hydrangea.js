import {
  buildBasis,
  computeSheetNormals,
  mixRgb,
  smoothstep,
  toWorld,
} from '../utils/math.js';

const HYDRANGEA_PALETTE = {
  eye: [0.96, 0.98, 1.0],
  lilacBlue: [0.58, 0.62, 1.0],
  periwinkle: [0.40, 0.52, 0.98],
  violetRim: [0.76, 0.66, 1.0],
};

const GOLDEN_ANGLE = 2.39996323;

/**
 * Generates a prominent Hydrangea cluster of distinct 4-petal bluish-lilac florets.
 */
export function generateHydrangea(collector, opts) {
  const {
    origin = [0, 0, 0],
    dir = [0, 1, 0],
    scale = 1.0,
    density = 1.0,
    palette = HYDRANGEA_PALETTE,
    roll = 0,
    partType = 3,
    dewDensity = 0.025,
  } = opts;

  const clusterBasis = buildBasis(dir);
  const floretCount = 13;
  const clusterRadius = 0.34 * scale;

  const pRows = Math.max(6, Math.round(8 * density));
  const pCols = Math.max(6, Math.round(8 * density));

  for (let f = 0; f < floretCount; f++) {
    const q = (f + 0.45) / floretCount;
    const polar = Math.acos(1 - q * 0.68);
    const azim = roll + f * GOLDEN_ANGLE;

    const fx = Math.sin(polar) * Math.cos(azim);
    const fy = Math.cos(polar);
    const fz = Math.sin(polar) * Math.sin(azim);

    const fOrigin = toWorld(
      origin,
      clusterBasis,
      fx * clusterRadius,
      fy * clusterRadius * 0.72,
      fz * clusterRadius
    );
    const fDir = toWorld([0, 0, 0], clusterBasis, fx, fy + 0.3, fz);
    const fBasis = buildBasis(fDir);

    const floretScale = (0.165 + 0.02 * Math.sin(f * 3.1)) * scale;
    const tintShift = (f % 3) * 0.16;

    collector.add(fOrigin, fBasis.up, palette.eye, 0.95, partType, 0.0, 0.7);

    // 4 crisp cross-arranged rounded petals per floret
    for (let p = 0; p < 4; p++) {
      const pAngle = azim * 0.6 + (p * Math.PI) / 2;
      const cosA = Math.cos(pAngle);
      const sinA = Math.sin(pAngle);

      const grid = new Array(pRows * pCols);
      const colors = new Array(pRows * pCols);

      for (let r = 0; r < pRows; r++) {
        const u = r / (pRows - 1);
        const wEnv = Math.sin(u * Math.PI * 0.86 + 0.14);
        const rad = (0.022 + u * 0.978) * floretScale;
        const ly = Math.sin(u * Math.PI * 0.75) * 0.028 * scale - u * 0.012 * scale;

        for (let c = 0; c < pCols; c++) {
          const v = (c / (pCols - 1)) * 2 - 1;
          const w = v * floretScale * 0.56 * wEnv;
          const cup = 0.012 * scale * v * v;
          const lx = cosA * rad - sinA * w;
          const lz = sinA * rad + cosA * w;

          grid[r * pCols + c] = toWorld(fOrigin, fBasis, lx, ly + cup, lz);

          let col = mixRgb(palette.periwinkle, palette.lilacBlue, 0.3 + tintShift);
          col = mixRgb(col, palette.violetRim, smoothstep(0.45, 1.0, u) * 0.55);
          col = mixRgb(palette.eye, col, smoothstep(0.08, 0.36, u));
          colors[r * pCols + c] = col;
        }
      }

      const normals = computeSheetNormals(grid, pRows, pCols, fBasis.up);
      for (let i = 0; i < grid.length; i++) {
        const dew = f % 4 === 0 && i === grid.length - 3 ? dewDensity * 18 : 0.0;
        collector.add(grid[i], normals[i], colors[i], 0.88, partType, dew > 0.3 ? 1.0 : 0.0, 0.75);
      }
    }
  }
}
