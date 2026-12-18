import {
  buildBasis,
  computeSheetNormals,
  mixRgb,
  smoothstep,
  toWorld,
} from '../utils/math.js';

export const TULIP_PALETTES = {
  whitePink: {
    base: [0.97, 0.96, 0.92],
    body: [1.0, 0.96, 0.98],
    blush: [0.96, 0.42, 0.66],
  },
  sunsetYellow: {
    base: [0.96, 0.62, 0.12],
    body: [1.0, 0.86, 0.26],
    blush: [0.98, 0.36, 0.14],
  },
};

/**
 * Generates a half-bloomed cup-shaped Tulip with 6 distinct overlapping petals.
 */
export function generateTulip(collector, opts) {
  const {
    origin = [0, 0, 0],
    dir = [0, 1, 0],
    scale = 1.0,
    density = 1.0,
    palette = TULIP_PALETTES.whitePink,
    roll = 0,
    partType = 3,
    dewDensity = 0.03,
  } = opts;

  const basis = buildBasis(dir);
  const rows = Math.max(15, Math.round(24 * density));
  const cols = Math.max(12, Math.round(18 * density));

  for (let p = 0; p < 6; p++) {
    const isInner = p % 2 === 1;
    const baseAngle = roll + (p * Math.PI) / 3;
    const span = isInner ? 0.84 : 0.92;
    const rOffset = isInner ? -0.022 * scale : 0.014 * scale;
    const cupH = (isInner ? 0.62 : 0.59) * scale;

    const grid = new Array(rows * cols);
    const colors = new Array(rows * cols);
    const dews = new Float32Array(rows * cols);

    for (let r = 0; r < rows; r++) {
      const s = r / (rows - 1);
      // Classic goblet silhouette: rounded belly at s=0.45, gently opening/tapering at lip
      const gobletR =
        (0.045 + 0.19 * Math.sin(s * Math.PI * 0.82) + 0.04 * s) * scale + rOffset;
      const ly = s * cupH;
      const widthScale = Math.pow(Math.sin(s * Math.PI * 0.82 + 0.12), 0.62) * (1.0 - 0.18 * Math.pow(s, 3));

      for (let c = 0; c < cols; c++) {
        const u = (c / (cols - 1)) * 2 - 1;
        const angle = baseAngle + u * span * widthScale;
        const spoonCurve = Math.cos(u * Math.PI * 0.5) * 0.025 * scale * Math.sin(s * Math.PI);
        const rad = gobletR + spoonCurve;
        const tipPoint = -0.045 * scale * u * u * smoothstep(0.55, 1.0, s);

        const lx = Math.cos(angle) * rad;
        const lz = Math.sin(angle) * rad;
        grid[r * cols + c] = toWorld(origin, basis, lx, ly + tipPoint, lz);

        const blushMask =
          smoothstep(0.32, 0.92, s) * (0.42 + 0.58 * smoothstep(0.30, 0.92, Math.abs(u)));
        let col = mixRgb(palette.base, palette.body, smoothstep(0.05, 0.35, s));
        col = mixRgb(col, palette.blush, blushMask * 0.92);
        colors[r * cols + c] = col;
        dews[r * cols + c] =
          s > 0.6 && Math.sin(p * 19 + r * 7 + c * 11) > 1.0 - dewDensity * 2.0 ? 1.0 : 0.0;
      }
    }

    const outward = [
      Math.cos(baseAngle) * basis.right[0] + Math.sin(baseAngle) * basis.forward[0],
      Math.cos(baseAngle) * basis.right[1] + Math.sin(baseAngle) * basis.forward[1] + 0.2,
      Math.cos(baseAngle) * basis.right[2] + Math.sin(baseAngle) * basis.forward[2],
    ];
    const normals = computeSheetNormals(grid, rows, cols, outward);
    for (let i = 0; i < grid.length; i++) {
      collector.add(grid[i], normals[i], colors[i], 0.88, partType, dews[i], 0.75);
    }
  }
}
