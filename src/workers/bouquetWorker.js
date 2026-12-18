import { clamp, PointCollector } from '../utils/math.js';
import { createRng } from '../utils/rng.js';
import { catmullRomPoint, LILAC_WAYPOINTS, MORPHO_WAYPOINTS } from '../utils/spline.js';
import { buildBouquet } from '../generators/bouquetLayout.js';

function assignWeaveTiming(data, rng, timing, useTwoButterflies) {
  const n = data.count;
  const origins = new Float32Array(n * 3);
  const appearTimes = new Float32Array(n);
  const travelDurs = new Float32Array(n);
  const seeds = new Float32Array(n);

  const weaveStart = timing.weaveStart;
  const weaveEnd = timing.weaveEnd;
  const weaveSpan = weaveEnd - weaveStart;

  // Time windows per partType (0=ribbon, 1=wrapper, 2=leaf, 3=flower, 4=accent)
  const windows = [
    [0.0, 0.20],   // ribbon & tie
    [0.09, 0.42],  // wrapper cone
    [0.34, 0.64],  // leaves
    [0.46, 0.87],  // main flowers
    [0.74, 0.96],  // baby's breath & lavender
  ];

  const yMin = [99, 99, 99, 99, 99];
  const yMax = [-99, -99, -99, -99, -99];
  for (let i = 0; i < n; i++) {
    const pt = clamp(Math.round(data.meta[i * 4]), 0, 4);
    const y = data.positions[i * 3 + 1];
    if (y < yMin[pt]) yMin[pt] = y;
    if (y > yMax[pt]) yMax[pt] = y;
  }

  for (let i = 0; i < n; i++) {
    const i3 = i * 3;
    const pt = clamp(Math.round(data.meta[i * 4]), 0, 4);
    const px = data.positions[i3];
    const py = data.positions[i3 + 1];
    const pz = data.positions[i3 + 2];

    const ySpan = Math.max(0.01, yMax[pt] - yMin[pt]);
    const yNorm = clamp((py - yMin[pt]) / ySpan, 0, 1);

    const [w0, w1] = windows[pt];
    const jitter = (rng() - 0.5) * 0.06;
    const tNorm = clamp(w0 + yNorm * (w1 - w0) + jitter, 0, 0.98);
    const tAppear = weaveStart + tNorm * weaveSpan;

    const pMorpho = catmullRomPoint(MORPHO_WAYPOINTS, tNorm);
    let birth = pMorpho;

    if (useTwoButterflies) {
      const pLilac = catmullRomPoint(LILAC_WAYPOINTS, tNorm);
      const dM =
        (px - pMorpho[0]) ** 2 + (py - pMorpho[1]) ** 2 + (pz - pMorpho[2]) ** 2;
      const dL =
        (px - pLilac[0]) ** 2 + (py - pLilac[1]) ** 2 + (pz - pLilac[2]) ** 2;
      birth = dL < dM ? pLilac : pMorpho;
    }

    origins[i3] = birth[0] + (rng() - 0.5) * 0.10;
    origins[i3 + 1] = birth[1] + (rng() - 0.5) * 0.10;
    origins[i3 + 2] = birth[2] + (rng() - 0.5) * 0.10;

    appearTimes[i] = tAppear;
    travelDurs[i] = 0.85 + rng() * 0.55;
    seeds[i] = rng();
  }

  return { origins, appearTimes, travelDurs, seeds };
}

self.onmessage = (e) => {
  const { seed, targetParticles, timing, presetId = 'mixed_bouquet' } = e.data;
  const rng = createRng(seed);
  const collector = new PointCollector(Math.ceil(targetParticles * 1.15));
  const density = clamp(Math.sqrt(targetParticles / 410000), 0.52, 1.06);

  self.postMessage({ type: 'progress', value: 0.05 });

  buildBouquet(collector, presetId, density, rng, (p) => {
    self.postMessage({ type: 'progress', value: p * 0.88 });
  });

  const data = collector.trim();
  const timingData = assignWeaveTiming(data, rng, timing, true);

  self.postMessage({ type: 'progress', value: 1.0 });

  self.postMessage(
    {
      type: 'done',
      payload: {
        presetId,
        count: data.count,
        positions: data.positions,
        normals: data.normals,
        colors: data.colors,
        sizes: data.sizes,
        meta: data.meta,
        ...timingData,
      },
    },
    [
      data.positions.buffer,
      data.normals.buffer,
      data.colors.buffer,
      data.sizes.buffer,
      data.meta.buffer,
      timingData.origins.buffer,
      timingData.appearTimes.buffer,
      timingData.travelDurs.buffer,
      timingData.seeds.buffer,
    ]
  );
};
