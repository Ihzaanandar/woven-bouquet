export const clamp = (x, min, max) => (x < min ? min : x > max ? max : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

export function mixRgb(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

export function normalize3(v) {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

export function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function dot3(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/**
 * Builds an orthonormal 3D frame [right, up, forward] where `up` aligns with `dir`.
 */
export function buildBasis(dir) {
  const up = normalize3(dir);
  const ref = Math.abs(up[1]) < 0.92 ? [0, 1, 0] : [1, 0, 0];
  const right = normalize3(cross3(ref, up));
  const forward = normalize3(cross3(up, right));
  return { right, up, forward };
}

/**
 * Transforms a local point (lx, ly, lz) using an origin and orthonormal basis.
 */
export function toWorld(origin, basis, lx, ly, lz) {
  const { right, up, forward } = basis;
  return [
    origin[0] + right[0] * lx + up[0] * ly + forward[0] * lz,
    origin[1] + right[1] * lx + up[1] * ly + forward[1] * lz,
    origin[2] + right[2] * lx + up[2] * ly + forward[2] * lz,
  ];
}

/**
 * Computes smooth surface normals for an (rows x cols) grid of 3D positions.
 * Returns a flat array matching grid[r][c].
 */
export function computeSheetNormals(grid, rows, cols, outwardHint = null) {
  const normals = new Array(rows * cols);
  for (let r = 0; r < rows; r++) {
    const r0 = Math.max(0, r - 1);
    const r1 = Math.min(rows - 1, r + 1);
    for (let c = 0; c < cols; c++) {
      const c0 = Math.max(0, c - 1);
      const c1 = Math.min(cols - 1, c + 1);
      const pR0 = grid[r0 * cols + c];
      const pR1 = grid[r1 * cols + c];
      const pC0 = grid[r * cols + c0];
      const pC1 = grid[r * cols + c1];
      const du = [pR1[0] - pR0[0], pR1[1] - pR0[1], pR1[2] - pR0[2]];
      const dv = [pC1[0] - pC0[0], pC1[1] - pC0[1], pC1[2] - pC0[2]];
      let n = cross3(du, dv);
      const len = Math.hypot(n[0], n[1], n[2]);
      if (len < 1e-6) {
        n = outwardHint ? [...outwardHint] : [0, 1, 0];
      } else {
        n = [n[0] / len, n[1] / len, n[2] / len];
        if (outwardHint && dot3(n, outwardHint) < 0) {
          n = [-n[0], -n[1], -n[2]];
        }
      }
      normals[r * cols + c] = n;
    }
  }
  return normals;
}

/**
 * Pushes a particle into a growable PointCollector buffer.
 */
export class PointCollector {
  constructor(initialCapacity = 65536) {
    this.cap = initialCapacity;
    this.count = 0;
    this.positions = new Float32Array(this.cap * 3);
    this.normals = new Float32Array(this.cap * 3);
    this.colors = new Float32Array(this.cap * 3);
    this.sizes = new Float32Array(this.cap);
    this.meta = new Float32Array(this.cap * 4); // [partType, heightNorm, dewFactor, swayFactor]
  }

  _grow() {
    const nextCap = this.cap * 2;
    const growArr = (old, stride) => {
      const n = new Float32Array(nextCap * stride);
      n.set(old);
      return n;
    };
    this.positions = growArr(this.positions, 3);
    this.normals = growArr(this.normals, 3);
    this.colors = growArr(this.colors, 3);
    this.sizes = growArr(this.sizes, 1);
    this.meta = growArr(this.meta, 4);
    this.cap = nextCap;
  }

  add(pos, normal, color, size = 1.0, partType = 3, dew = 0.0, sway = 1.0) {
    if (this.count >= this.cap) this._grow();
    const i = this.count;
    const i3 = i * 3;
    const i4 = i * 4;
    this.positions[i3] = pos[0];
    this.positions[i3 + 1] = pos[1];
    this.positions[i3 + 2] = pos[2];

    this.normals[i3] = normal[0];
    this.normals[i3 + 1] = normal[1];
    this.normals[i3 + 2] = normal[2];

    this.colors[i3] = color[0];
    this.colors[i3 + 1] = color[1];
    this.colors[i3 + 2] = color[2];

    this.sizes[i] = size;

    this.meta[i4] = partType;
    this.meta[i4 + 1] = pos[1]; // y height for weave sorting
    this.meta[i4 + 2] = dew;
    this.meta[i4 + 3] = sway;

    this.count++;
  }

  trim() {
    const c = this.count;
    return {
      count: c,
      positions: this.positions.slice(0, c * 3),
      normals: this.normals.slice(0, c * 3),
      colors: this.colors.slice(0, c * 3),
      sizes: this.sizes.slice(0, c),
      meta: this.meta.slice(0, c * 4),
    };
  }
}
