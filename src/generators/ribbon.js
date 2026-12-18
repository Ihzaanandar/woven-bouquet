import { computeSheetNormals, mixRgb, toWorld } from '../utils/math.js';

const RIBBON_PALETTE = {
  highlight: [0.99, 0.95, 0.97],
  mid: [0.95, 0.80, 0.86],
  shadow: [0.80, 0.56, 0.66],
};

/**
 * Generates the white-pink satin tie around the wrapper waist,
 * a central butterfly bow (2 puffed loops + knot), and 2 dangling tails.
 */
export function generateRibbon(collector, opts = {}) {
  const { density = 1.0, palette = RIBBON_PALETTE, partType = 0 } = opts;

  const waistY = -1.03;
  const waistR = 0.30;
  const basis = { right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, 1] };

  // 1. Waist band wrapping around the cinched wrapper
  const bandRows = Math.max(8, Math.round(12 * density));
  const bandCols = Math.max(36, Math.round(58 * density));
  const bandGrid = new Array(bandRows * bandCols);
  const bandColsArr = new Array(bandRows * bandCols);

  for (let r = 0; r < bandRows; r++) {
    const v = r / (bandRows - 1) - 0.5;
    const ly = waistY + v * 0.14;
    const bulge = Math.cos(v * Math.PI) * 0.025;
    for (let c = 0; c < bandCols; c++) {
      const theta = (c / (bandCols - 1)) * Math.PI * 2;
      const rad = waistR + bulge;
      bandGrid[r * bandCols + c] = [Math.cos(theta) * rad, ly, Math.sin(theta) * rad];
      const sheen = Math.pow(Math.sin(theta * 2.0 + 0.5) * 0.5 + 0.5, 1.5);
      bandColsArr[r * bandCols + c] = mixRgb(palette.mid, palette.highlight, sheen * 0.7);
    }
  }
  const bandNorms = computeSheetNormals(bandGrid, bandRows, bandCols);
  for (let i = 0; i < bandGrid.length; i++) {
    const p = bandGrid[i];
    const n = p[0] * bandNorms[i][0] + p[2] * bandNorms[i][2] < 0
      ? [-bandNorms[i][0], -bandNorms[i][1], -bandNorms[i][2]]
      : bandNorms[i];
    collector.add(p, n, bandColsArr[i], 0.92, partType, 0.0, 0.05);
  }

  // 2. Central knot facing front (+Z)
  const knotCenter = [0, waistY + 0.01, waistR + 0.05];
  const kRows = Math.max(8, Math.round(12 * density));
  const kCols = Math.max(12, Math.round(18 * density));
  for (let r = 0; r < kRows; r++) {
    const u = (r / (kRows - 1)) * Math.PI;
    for (let c = 0; c < kCols; c++) {
      const v = (c / (kCols - 1)) * Math.PI * 2;
      const lx = Math.sin(u) * Math.cos(v) * 0.085;
      const ly = Math.cos(u) * 0.075;
      const lz = Math.sin(u) * Math.sin(v) * 0.065;
      const pos = [knotCenter[0] + lx, knotCenter[1] + ly, knotCenter[2] + lz];
      const norm = [lx, ly, lz];
      const len = Math.hypot(norm[0], norm[1], norm[2]) || 1;
      const col = mixRgb(palette.mid, palette.highlight, Math.sin(u) * 0.75);
      collector.add(
        pos,
        [norm[0] / len, norm[1] / len, norm[2] / len],
        col,
        0.9,
        partType,
        0.0,
        0.05
      );
    }
  }

  // 3. Two puffed bow loops (left and right)
  const loopRows = Math.max(22, Math.round(32 * density));
  const loopCols = Math.max(12, Math.round(18 * density));
  for (const side of [-1, 1]) {
    const grid = new Array(loopRows * loopCols);
    const cols = new Array(loopRows * loopCols);

    for (let r = 0; r < loopRows; r++) {
      const t = r / (loopRows - 1); // 0 -> 1 around full closed loop
      const phi = t * Math.PI * 2;
      // Figure-8 / teardrop bow loop profile
      const loopW = 0.44 * Math.sin(phi * 0.5);
      const lxCenter = side * (0.04 + loopW * 0.95);
      const lyCenter = waistY + 0.03 + Math.sin(phi) * 0.13 + Math.sin(phi * 0.5) * 0.04;
      const lzCenter = waistR + 0.06 + Math.sin(phi * 0.5) * 0.09;

      for (let c = 0; c < loopCols; c++) {
        const w = c / (loopCols - 1) - 0.5;
        const ribbonW = 0.13 * (0.55 + 0.45 * Math.sin(phi * 0.5));
        const pos = [
          lxCenter,
          lyCenter + w * ribbonW,
          lzCenter + Math.cos(phi) * w * 0.035,
        ];
        grid[r * loopCols + c] = pos;
        const shade = 0.45 + 0.55 * Math.sin(phi * 0.5);
        cols[r * loopCols + c] = mixRgb(palette.shadow, palette.highlight, shade);
      }
    }

    const norms = computeSheetNormals(grid, loopRows, loopCols, [0, 0.3, 1]);
    for (let i = 0; i < grid.length; i++) {
      collector.add(grid[i], norms[i], cols[i], 0.9, partType, 0.0, 0.12);
    }
  }

  // 4. Two draping trailing tails hanging gracefully downward
  const tailRows = Math.max(18, Math.round(30 * density));
  const tailCols = Math.max(7, Math.round(11 * density));
  for (const side of [-1, 1]) {
    const grid = new Array(tailRows * tailCols);
    const cols = new Array(tailRows * tailCols);
    const tailLen = side === -1 ? 0.72 : 0.64;

    for (let r = 0; r < tailRows; r++) {
      const t = r / (tailRows - 1);
      const lxCenter = side * (0.04 + t * 0.25 + Math.sin(t * 4.2) * 0.04);
      const lyCenter = waistY - 0.02 - t * tailLen;
      const lzCenter = waistR + 0.06 + Math.sin(t * 3.1) * 0.06 + t * 0.08;

      for (let c = 0; c < tailCols; c++) {
        const w = c / (tailCols - 1) - 0.5;
        // V-notch cut at the bottom of the ribbon tail
        const vCut = t > 0.88 ? (1.0 - Math.abs(w) * 2.0) * 0.06 : 0;
        const width = 0.105 * (0.7 + 0.3 * t);
        const pos = toWorld(
          [lxCenter, lyCenter + vCut, lzCenter],
          basis,
          w * width,
          0,
          Math.sin(t * 5.0) * w * 0.02
        );
        grid[r * tailCols + c] = pos;
        const sheen = 0.5 + 0.5 * Math.cos(t * 6.0 + side);
        cols[r * tailCols + c] = mixRgb(palette.mid, palette.highlight, sheen * 0.75);
      }
    }

    const norms = computeSheetNormals(grid, tailRows, tailCols, [0, 0.1, 1]);
    for (let i = 0; i < grid.length; i++) {
      collector.add(grid[i], norms[i], cols[i], 0.9, partType, 0.0, 0.35);
    }
  }
}
