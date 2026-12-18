import { buildBasis, mixRgb, toWorld } from '../utils/math.js';

const LAVENDER_STEM = [0.44, 0.60, 0.42];
const LAVENDER_DARK = [0.54, 0.30, 0.88];
const LAVENDER_LIGHT = [0.80, 0.60, 1.0];

/**
 * Generates a slender Lavender stalk with tiered violet flower whorls.
 */
export function generateLavender(collector, opts) {
  const {
    origin = [0, 0, 0],
    dir = [0, 1, 0],
    scale = 1.0,
    density = 1.0,
    roll = 0,
    partType = 4, // accent
  } = opts;

  const basis = buildBasis(dir);
  const stalkLen = 1.05 * scale;
  const stemSteps = Math.max(16, Math.round(24 * density));

  for (let i = 0; i < stemSteps; i++) {
    const t = i / (stemSteps - 1);
    const bend = Math.pow(t, 1.8) * 0.08 * scale;
    const pos = toWorld(
      origin,
      basis,
      Math.cos(roll) * bend,
      t * stalkLen,
      Math.sin(roll) * bend
    );
    collector.add(pos, basis.right, LAVENDER_STEM, 0.7, partType, 0.0, 1.15);
  }

  // Tiered flower whorls along upper 45% of stalk
  const whorls = 9;
  for (let w = 0; w < whorls; w++) {
    const u = w / (whorls - 1);
    const t = 0.52 + u * 0.48;
    const bend = Math.pow(t, 1.8) * 0.08 * scale;
    const whorlCenter = toWorld(
      origin,
      basis,
      Math.cos(roll) * bend,
      t * stalkLen,
      Math.sin(roll) * bend
    );

    const budsInWhorl = u > 0.8 ? 4 : 6;
    const ringR = (0.045 - 0.02 * u) * scale;

    for (let b = 0; b < budsInWhorl; b++) {
      const a = (b / budsInWhorl) * Math.PI * 2 + w * 0.55;
      const col = mixRgb(LAVENDER_DARK, LAVENDER_LIGHT, (b % 2) * 0.45 + u * 0.45);
      for (let k = 0; k < 3; k++) {
        const lift = k * 0.018 * scale;
        const r = ringR * (1.0 - k * 0.25);
        const pos = toWorld(
          whorlCenter,
          basis,
          Math.cos(a) * r,
          lift,
          Math.sin(a) * r
        );
        const norm = toWorld([0, 0, 0], basis, Math.cos(a), 0.35, Math.sin(a));
        collector.add(pos, norm, col, 0.82, partType, 0.0, 1.25);
      }
    }
  }
}
