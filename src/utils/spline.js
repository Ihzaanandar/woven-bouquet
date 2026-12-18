/**
 * Pure JS Centripetal/Uniform Catmull-Rom spline evaluator
 * usable identically on both main thread and Web Worker.
 */
export function catmullRomPoint(points, t) {
  const n = points.length;
  if (n === 0) return [0, 0, 0];
  if (n === 1) return [...points[0]];

  const clamped = t <= 0 ? 0 : t >= 1 ? 1 : t;
  const scaled = clamped * (n - 1);
  const idx = Math.min(Math.floor(scaled), n - 2);
  const u = scaled - idx;

  const p0 = points[Math.max(0, idx - 1)];
  const p1 = points[idx];
  const p2 = points[Math.min(n - 1, idx + 1)];
  const p3 = points[Math.min(n - 1, idx + 2)];

  const u2 = u * u;
  const u3 = u2 * u;

  const interp = (a, b, c, d) =>
    0.5 *
    (2 * b +
      (-a + c) * u +
      (2 * a - 5 * b + 4 * c - d) * u2 +
      (-a + 3 * b - 3 * c + d) * u3);

  return [
    interp(p0[0], p1[0], p2[0], p3[0]),
    interp(p0[1], p1[1], p2[1], p3[1]),
    interp(p0[2], p1[2], p2[2], p3[2]),
  ];
}

export function catmullRomTangent(points, t) {
  const eps = 0.002;
  const a = catmullRomPoint(points, Math.max(0, t - eps));
  const b = catmullRomPoint(points, Math.min(1, t + eps));
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz) || 1;
  return [dx / len, dy / len, dz / len];
}

/**
 * Flight control points for the two weaving butterflies:
 * - Blue Morpho enters from left, spirals upward around bouquet, perches on crown.
 * - Lilac-Gold enters from right, counter-spirals upward, then circles/perches on side.
 */
export const MORPHO_WAYPOINTS = [
  [-6.8, -0.9, 2.2],
  [-3.8, -1.35, 2.3],
  [-1.2, -1.45, 1.9],
  [1.6, -1.15, 1.6],
  [2.4, -0.45, -1.1],
  [-0.5, 0.2, -2.5],
  [-2.6, 0.85, -0.3],
  [-1.2, 1.45, 2.35],
  [2.1, 1.95, 1.3],
  [1.7, 2.55, -1.5],
  [-1.1, 2.85, -1.1],
  [-0.85, 2.85, 1.05],
  [0.14, 2.50, 0.52], // perch cleanly above top lily, unobstructed
];

export const LILAC_WAYPOINTS = [
  [6.8, -0.5, 2.0],
  [3.7, -1.1, 2.1],
  [1.1, -1.35, 1.8],
  [-1.7, -1.0, 1.4],
  [-2.4, -0.25, -1.2],
  [0.6, 0.35, -2.4],
  [2.5, 1.0, -0.2],
  [1.3, 1.6, 2.3],
  [-2.1, 2.1, 1.2],
  [-1.6, 2.55, -1.4],
  [1.2, 2.75, -0.9],
  [1.25, 2.48, 1.15],
  [-1.42, 1.92, 1.18], // side perch after brief idle flight
];
