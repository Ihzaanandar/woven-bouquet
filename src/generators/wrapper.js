import { computeSheetNormals, mixRgb, smoothstep, toWorld } from '../utils/math.js';

const DEFAULT_WRAPPER_PALETTE = {
  outerDark: [0.64, 0.36, 0.44],
  outerMid: [0.78, 0.50, 0.58],
  innerLight: [0.92, 0.72, 0.78],
  innerRim: [0.97, 0.84, 0.88],
};

function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Generates layered pastel-pink wrapping paper cone that hugs the flower dome
 * snugly (upper collar r ≈ 1.92) with no empty gap between flowers and paper.
 */
export function generateWrapper(collector, opts = {}) {
  const {
    density = 1.0,
    palette = DEFAULT_WRAPPER_PALETTE,
    partType = 1,
  } = opts;

  const basis = {
    right: [1, 0, 0],
    up: [0, 1, 0],
    forward: [0, 0, 1],
  };

  // 3 overlapping pleated sheets hugging the flower dome tightly 360°
  const sheets = [
    {
      aStart: -Math.PI * 0.98,
      aEnd: Math.PI * 0.16,
      rScale: 1.01,
      yTop: 1.46,
      yBottom: -1.96,
      folds: 7,
      phase: 0.4,
      isOuter: true,
    },
    {
      aStart: -Math.PI * 0.16,
      aEnd: Math.PI * 1.00,
      rScale: 1.03,
      yTop: 1.48,
      yBottom: -1.95,
      folds: 7,
      phase: 1.9,
      isOuter: true,
    },
    {
      aStart: Math.PI * 0.10,
      aEnd: Math.PI * 0.90,
      rScale: 0.98,
      yTop: 1.18,
      yBottom: -1.88,
      folds: 5,
      phase: 0.9,
      isOuter: false,
    },
  ];

  const rows = Math.max(78, Math.round(122 * density));
  const cols = Math.max(110, Math.round(180 * density));

  sheets.forEach((sheet, sIdx) => {
    const grid = new Array(rows * cols);
    const colors = new Array(rows * cols);
    const rowRadii = new Float32Array(rows);
    const waistT = 0.27;

    for (let r = 0; r < rows; r++) {
      const t = r / (rows - 1);

      let baseR;
      if (t < waistT) {
        const k = (waistT - t) / waistT;
        baseR = 0.28 + Math.pow(k, 1.35) * 0.44;
      } else {
        const k = (t - waistT) / (1.0 - waistT);
        // Sleek V-cone hugging flower dome closely (max r ≈ 1.90 at upper rim)
        baseR = 0.28 + Math.pow(k, 1.05) * 1.38 + Math.pow(k, 3.0) * 0.16;
      }
      baseR *= sheet.rScale;
      rowRadii[r] = baseR;

      for (let c = 0; c < cols; c++) {
        const u = c / (cols - 1);
        const theta = sheet.aStart + u * (sheet.aEnd - sheet.aStart);

        const arch = Math.sin(u * Math.PI);
        const topDip = (1.0 - arch) * 0.22;
        const waveHeight =
          Math.sin(u * Math.PI * sheet.folds + sheet.phase) * 0.085 * smoothstep(0.45, 1.0, t);

        const y =
          sheet.yBottom +
          t * (sheet.yTop - sheet.yBottom) -
          topDip * smoothstep(0.4, 1.0, t) +
          waveHeight;

        const pleatAmp =
          (0.055 * smoothstep(0.32, 0.95, t) + 0.042 * (1.0 - smoothstep(0.0, waistT, t))) *
          Math.sin(u * Math.PI * sheet.folds * 1.5 + sheet.phase);

        const flare = Math.pow(smoothstep(0.75, 1.0, t), 1.6) * 0.10;
        const rad = baseR + pleatAmp + flare;

        const lx = Math.cos(theta) * rad;
        const lz = Math.sin(theta) * rad;

        grid[r * cols + c] = toWorld([0, 0, 0], basis, lx, y, lz);

        const innerMix = smoothstep(0.42, 0.92, t) * (sheet.isOuter ? 0.56 : 0.90);
        const foldHighlight = 0.5 + 0.5 * Math.sin(u * Math.PI * sheet.folds * 1.5 + sheet.phase);
        let col = mixRgb(palette.outerDark, palette.outerMid, foldHighlight * 0.8 + t * 0.2);
        col = mixRgb(col, palette.innerLight, innerMix);
        if (t > 0.86) {
          col = mixRgb(col, palette.innerRim, smoothstep(0.86, 1.0, t) * 0.72);
        }
        const waistShadow = 1.0 - 0.28 * Math.exp(-Math.pow((t - waistT) * 14.0, 2.0));
        colors[r * cols + c] = [col[0] * waistShadow, col[1] * waistShadow, col[2] * waistShadow];
      }
    }

    const normals = computeSheetNormals(grid, rows, cols);
    const maxRefR = 1.95;
    for (let r = 0; r < rows; r++) {
      const keepProb = Math.min(1.0, (rowRadii[r] / maxRefR) * 1.15 + 0.18);
      for (let c = 0; c < cols; c++) {
        if (keepProb < 0.99 && hash2(r * 5.3 + sIdx * 11, c * 9.7) > keepProb) continue;
        const i = r * cols + c;
        const p = grid[i];
        if (p[0] * normals[i][0] + p[2] * normals[i][2] < 0) {
          normals[i] = [-normals[i][0], -normals[i][1], -normals[i][2]];
        }
        collector.add(p, normals[i], colors[i], 1.02, partType, 0.0, 0.16 + (sIdx === 2 ? 0.04 : 0));
      }
    }
  });
}
