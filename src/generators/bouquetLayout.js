import { normalize3 } from '../utils/math.js';
import { generateLily, generateLilyBud, LILY_PALETTES } from './lily.js';
import { generateRose, ROSE_PALETTES } from './rose.js';
import { generatePeony } from './peony.js';
import { generateRanunculus } from './ranunculus.js';
import { generateTulip, TULIP_PALETTES } from './tulip.js';
import { generateCarnation, CARNATION_PALETTES } from './carnation.js';
import { generateHydrangea } from './hydrangea.js';
import { generateBabysBreath } from './babysBreath.js';
import { generateLavender } from './lavender.js';
import { generateDarkLeaf, generateEucalyptus } from './foliage.js';
import { generateWrapper } from './wrapper.js';
import { generateRibbon } from './ribbon.js';
import { generateInnerFoliageCore } from './innerCore.js';

const GOLDEN_ANGLE = 2.39996323;

const WRAPPER_PALETTES = {
  pastelPink: {
    outerDark: [0.64, 0.36, 0.44],
    outerMid: [0.78, 0.50, 0.58],
    innerLight: [0.92, 0.72, 0.78],
    innerRim: [0.97, 0.84, 0.88],
  },
  creamBlush: {
    outerDark: [0.68, 0.56, 0.52],
    outerMid: [0.84, 0.74, 0.70],
    innerLight: [0.96, 0.90, 0.86],
    innerRim: [1.0, 0.96, 0.93],
  },
  warmTerracotta: {
    outerDark: [0.58, 0.30, 0.24],
    outerMid: [0.76, 0.44, 0.36],
    innerLight: [0.93, 0.70, 0.56],
    innerRim: [0.98, 0.84, 0.72],
  },
};

function domeSlot(idx, total, domeRadius = 1.60, yMinPolar = 0.28, yMaxPolar = 1.42, centerY = 1.06) {
  const q = (idx + 0.5) / total;
  const polar = yMinPolar + q * (yMaxPolar - yMinPolar);
  const azim = idx * GOLDEN_ANGLE + 0.45;
  const nx = Math.sin(polar) * Math.cos(azim);
  const ny = Math.cos(polar);
  const nz = Math.sin(polar) * Math.sin(azim);
  return {
    origin: [nx * domeRadius, centerY + ny * domeRadius * 0.76, nz * domeRadius],
    dir: normalize3([nx, ny + 0.34, nz]),
  };
}

function spawnBloomByType(collector, type, slot, sc, density, roll, presetId) {
  if (type === 'hydrangea') {
    generateHydrangea(collector, { ...slot, scale: sc * 1.06, density, roll });
  } else if (type === 'roseDusty') {
    generateRose(collector, { ...slot, scale: sc * 1.04, density, palette: ROSE_PALETTES.dustyPink, roll });
  } else if (type === 'roseChamp') {
    generateRose(collector, { ...slot, scale: sc * 1.04, density, palette: ROSE_PALETTES.champagne, roll });
  } else if (type === 'roseSunset') {
    generateRose(collector, { ...slot, scale: sc * 1.04, density, palette: ROSE_PALETTES.sunsetOrange, roll });
  } else if (type === 'peony') {
    generatePeony(collector, { ...slot, scale: sc * 1.04, density, roll });
  } else if (type === 'ranunculus') {
    generateRanunculus(collector, { ...slot, scale: sc * 1.10, density, roll });
  } else if (type === 'tulip') {
    const pal = presetId === 'sunset' ? TULIP_PALETTES.sunsetYellow : TULIP_PALETTES.whitePink;
    generateTulip(collector, { ...slot, scale: sc * 1.02, density, palette: pal, roll });
  } else if (type === 'carnation') {
    const pal = presetId === 'sunset' ? CARNATION_PALETTES.coral : CARNATION_PALETTES.pink;
    generateCarnation(collector, { ...slot, scale: sc * 1.04, density, palette: pal, roll });
  }
}

export function buildBouquet(collector, presetId, density, rng, onProgress) {
  const wrapPal =
    presetId === 'sunset'
      ? WRAPPER_PALETTES.warmTerracotta
      : presetId === 'pastel_garden'
      ? WRAPPER_PALETTES.creamBlush
      : WRAPPER_PALETTES.pastelPink;

  // 1. Ribbon & Tie (bottom)
  generateRibbon(collector, { density: density * 1.12 });
  onProgress(0.14);

  // 2. Layered Wrapper Cone hugging the dome + Inner Foliage Core
  generateWrapper(collector, { density, palette: wrapPal });
  generateInnerFoliageCore(collector, { density });
  onProgress(0.28);

  // 3. Overflowing Perimeter Foliage tucked snugly inside the wrapper rim
  const leafCount = 24;
  for (let i = 0; i < leafCount; i++) {
    const a = (i / leafCount) * Math.PI * 2 + 0.12;
    const r = 1.44 + (i % 2) * 0.12;
    const origin = [Math.cos(a) * r, 1.16 + (i % 3) * 0.08, Math.sin(a) * r];
    const dir = normalize3([Math.cos(a) * 0.88, 0.56, Math.sin(a) * 0.88]);
    if (i % 2 === 0) {
      generateDarkLeaf(collector, {
        origin,
        dir,
        scale: 1.02 + (rng() - 0.5) * 0.12,
        density,
        roll: a,
      });
    } else {
      generateEucalyptus(collector, {
        origin: [Math.cos(a) * (r * 0.96), 1.08, Math.sin(a) * (r * 0.96)],
        dir: normalize3([Math.cos(a) * 0.88, 0.80, Math.sin(a) * 0.88]),
        scale: 0.98 + (rng() - 0.5) * 0.12,
        density,
        roll: a + 0.4,
      });
    }
  }
  onProgress(0.42);

  // 4. Hero Crown Blooms
  const lilyPalette = presetId === 'sunset' ? LILY_PALETTES.sunset : LILY_PALETTES.stargazer;

  if (presetId !== 'pastel_garden') {
    const heroLilies = [
      { origin: [0.06, 2.08, 0.22], dir: [0.04, 0.92, 0.36], scale: 1.06, roll: 0.25 },
      { origin: [-0.94, 1.80, 0.62], dir: [-0.54, 0.70, 0.46], scale: 0.98, roll: 0.85 },
      { origin: [0.96, 1.82, 0.52], dir: [0.56, 0.72, 0.40], scale: 0.98, roll: 1.4 },
      { origin: [-0.08, 1.78, -0.88], dir: [-0.05, 0.74, -0.66], scale: 0.96, roll: 0.5 },
      { origin: [0.48, 1.28, 1.36], dir: [0.30, 0.42, 0.85], scale: 0.90, roll: 1.9 },
    ];
    heroLilies.forEach((l) => {
      generateLily(collector, {
        ...l,
        density: density * 1.04,
        palette: lilyPalette,
      });
    });

    const buds = [
      { origin: [-0.48, 2.12, -0.24], dir: [-0.28, 0.92, -0.15], scale: 0.92 },
      { origin: [0.58, 2.10, -0.18], dir: [0.32, 0.90, -0.12], scale: 0.90 },
      { origin: [-0.38, 2.08, 0.68], dir: [-0.26, 0.84, 0.46], scale: 0.86 },
    ];
    buds.forEach((b) => generateLilyBud(collector, { ...b, density, palette: lilyPalette }));
  } else {
    const pastelCrown = [
      { type: 'peony', origin: [0.02, 2.08, 0.18], dir: [0.02, 0.95, 0.28], scale: 1.12 },
      { type: 'peony', origin: [-0.84, 1.84, 0.58], dir: [-0.48, 0.76, 0.44], scale: 1.02 },
      { type: 'hydrangea', origin: [0.88, 1.86, 0.50], dir: [0.52, 0.74, 0.42], scale: 1.10 },
      { type: 'tulip', origin: [-0.24, 1.92, -0.72], dir: [-0.18, 0.82, -0.54], scale: 1.02 },
      { type: 'tulip', origin: [0.46, 1.94, -0.62], dir: [0.32, 0.82, -0.46], scale: 1.00 },
    ];
    pastelCrown.forEach((c, idx) => {
      spawnBloomByType(collector, c.type, c, c.scale, density, idx, presetId);
    });
  }
  onProgress(0.58);

  // 5. Lush Showcase & Full-Width Dome Fill (reaching snugly to wrapper rim)
  if (presetId === 'mixed_bouquet') {
    const showcase = [
      { type: 'hydrangea', origin: [-0.60, 1.32, 1.34], dir: [-0.38, 0.45, 0.80], scale: 1.10 },
      { type: 'hydrangea', origin: [1.02, 1.38, -0.82], dir: [0.64, 0.50, -0.58], scale: 1.08 },
      { type: 'roseDusty', origin: [0.02, 1.20, 1.44], dir: [0.02, 0.34, 0.94], scale: 1.06 },
      { type: 'roseChamp', origin: [0.62, 1.10, 1.34], dir: [0.42, 0.26, 0.86], scale: 1.06 },
      { type: 'peony', origin: [1.06, 1.30, 0.94], dir: [0.64, 0.45, 0.62], scale: 1.06 },
      { type: 'ranunculus', origin: [-0.44, 1.68, 1.12], dir: [-0.30, 0.66, 0.68], scale: 1.08 },
      { type: 'tulip', origin: [0.72, 1.58, 1.02], dir: [0.46, 0.60, 0.64], scale: 1.00 },
      { type: 'carnation', origin: [-1.02, 1.12, 1.16], dir: [-0.60, 0.26, 0.76], scale: 1.08 },
    ];
    showcase.forEach((s, idx) => {
      spawnBloomByType(collector, s.type, s, s.scale, density, idx * 1.15, presetId);
    });
  }

  // Main upper-to-mid spherical dome fill (wide radius ~1.58)
  const mainTypes =
    presetId === 'stargazer_rose'
      ? ['roseDusty', 'roseChamp', 'roseDusty', 'roseChamp', 'peony']
      : presetId === 'pastel_garden'
      ? ['peony', 'ranunculus', 'hydrangea', 'tulip', 'roseChamp']
      : presetId === 'sunset'
      ? ['roseSunset', 'tulip', 'ranunculus', 'carnation']
      : ['roseDusty', 'roseChamp', 'peony', 'ranunculus', 'tulip', 'carnation', 'hydrangea'];

  const ringCount = 26;
  for (let i = 0; i < ringCount; i++) {
    const slot = domeSlot(i, ringCount, 1.56, 0.36, 1.34, 1.08);
    const roll = i * 1.37 + rng() * 0.5;
    const sc = 0.96 + (rng() - 0.5) * 0.12;
    const type = mainTypes[i % mainTypes.length];
    spawnBloomByType(collector, type, slot, sc, density, roll, presetId);
  }

  // Dedicated outer-collar ring resting directly against the pastel wrapper rim (16 blooms 360°)
  const collarCount = 16;
  for (let i = 0; i < collarCount; i++) {
    const a = (i / collarCount) * Math.PI * 2 + 0.22;
    const r = 1.56 + (i % 2) * 0.08;
    const slot = {
      origin: [Math.cos(a) * r, 1.06 + (i % 2) * 0.08, Math.sin(a) * r],
      dir: normalize3([Math.cos(a) * 0.78, 0.62, Math.sin(a) * 0.78]),
    };
    const sc = 0.96 + (rng() - 0.5) * 0.10;
    const type = mainTypes[(i * 3) % mainTypes.length];
    spawnBloomByType(collector, type, slot, sc, density * 0.95, a * 1.4, presetId);
  }
  onProgress(0.84);

  // 6. Airy Baby's Breath Sprigs tucked cleanly between blooms & along outer collar
  const bbCount = 18;
  for (let i = 0; i < bbCount; i++) {
    const slot = domeSlot(i, bbCount, 1.54, 0.42, 1.36, 1.08);
    generateBabysBreath(collector, {
      origin: slot.origin,
      dir: slot.dir,
      scale: 0.84 + (rng() - 0.5) * 0.12,
      density,
      roll: i * 1.9,
    });
  }

  // 7. Towering Violet Lavender Stalks along the outer bouquet rim
  if (presetId !== 'sunset') {
    const lavCount = 12;
    for (let i = 0; i < lavCount; i++) {
      const a = (i / lavCount) * Math.PI * 2 + 0.35;
      const r = 1.58;
      generateLavender(collector, {
        origin: [Math.cos(a) * r, 1.04, Math.sin(a) * r],
        dir: normalize3([Math.cos(a) * 0.44, 0.89, Math.sin(a) * 0.44]),
        scale: 1.02 + (rng() - 0.5) * 0.12,
        density,
        roll: a,
      });
    }
  }

  onProgress(0.92);
}
