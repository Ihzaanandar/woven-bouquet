import { buildBasis, toWorld } from '../utils/math.js';

const STEM_COL = [0.46, 0.64, 0.40];
const BLOSSOM_WHITE = [0.99, 0.99, 1.0];
const BLOSSOM_CREAM = [0.96, 0.92, 0.84];

/**
 * Generates delicate branching Baby's Breath sprays with clearly connected green stems
 * and tight clusters of tiny snowy-white florets nestled between blooms.
 */
export function generateBabysBreath(collector, opts) {
  const {
    origin = [0, 0, 0],
    dir = [0, 1, 0],
    scale = 1.0,
    density = 1.0,
    roll = 0,
    partType = 4,
  } = opts;

  const basis = buildBasis(dir);
  const branches = 6;
  const stemPts = Math.max(9, Math.round(13 * density));

  for (let b = 0; b < branches; b++) {
    const bAngle = roll + (b / branches) * Math.PI * 2 + 0.25;
    const spread = (0.12 + (b % 2) * 0.09) * scale;
    const len = (0.28 + (b % 3) * 0.06) * scale;

    for (let i = 0; i < stemPts; i++) {
      const t = i / (stemPts - 1);
      const r = t * spread;
      const ly = t * len;
      const pos = toWorld(origin, basis, Math.cos(bAngle) * r, ly, Math.sin(bAngle) * r);
      collector.add(pos, basis.up, STEM_COL, 0.68, partType, 0.0, 0.9);
    }

    for (let sub = 0; sub < 2; sub++) {
      const subAngle = bAngle + (sub === 0 ? -0.45 : 0.45);
      const subR = spread * (0.85 + sub * 0.22);
      const subY = len * (0.88 + sub * 0.12);
      const tip = toWorld(origin, basis, Math.cos(subAngle) * subR, subY, Math.sin(subAngle) * subR);

      // Branchlet twig connecting stem to floret
      for (let s = 1; s <= 4; s++) {
        const ft = s / 4;
        const p = toWorld(
          origin,
          basis,
          Math.cos(bAngle) * spread * 0.6 + (Math.cos(subAngle) * subR - Math.cos(bAngle) * spread * 0.6) * ft,
          len * 0.6 + (subY - len * 0.6) * ft,
          Math.sin(bAngle) * spread * 0.6 + (Math.sin(subAngle) * subR - Math.sin(bAngle) * spread * 0.6) * ft
        );
        collector.add(p, basis.up, STEM_COL, 0.60, partType, 0.0, 0.9);
      }

      // Tight 7-voxel snowy-white round floret cluster
      const offsets = [
        [0, 0, 0],
        [0.028, 0.010, 0],
        [-0.028, 0.010, 0],
        [0, 0.010, 0.028],
        [0, 0.010, -0.028],
        [0, 0.030, 0],
        [0, -0.014, 0],
      ];
      for (let k = 0; k < offsets.length; k++) {
        const o = offsets[k];
        const p = [
          tip[0] + o[0] * scale,
          tip[1] + o[1] * scale,
          tip[2] + o[2] * scale,
        ];
        const col = k === 0 ? BLOSSOM_CREAM : BLOSSOM_WHITE;
        const norm = [o[0] || 0.05, 0.9, o[2] || 0.05];
        const nLen = Math.hypot(norm[0], norm[1], norm[2]);
        collector.add(
          p,
          [norm[0] / nLen, norm[1] / nLen, norm[2] / nLen],
          col,
          k === 0 ? 1.05 : 0.92,
          partType,
          k === 5 ? 0.45 : 0.0,
          0.95
        );
      }
    }
  }
}
