/** Density threshold between air and soil. */
export const ISO = 0.5;
/** Occlusion: a flat surface has half of its 4 × 4 × 4 neighbourhood open; that is full light. */
const OPEN_FOR_FULL_LIGHT = 0.5;

/** The corners of each cube edge (bit 0 = x, bit 1 = y, bit 2 = z). */
const EDGE_A = Uint8Array.of(0, 2, 4, 6, 0, 1, 4, 5, 0, 1, 2, 3);
const EDGE_B = Uint8Array.of(1, 3, 5, 7, 2, 3, 6, 7, 4, 5, 6, 7);

/**
 * Copies the densities of the dual cell whose first corner is window index `base` into
 * `corner` (bit 0 = x, bit 1 = y, bit 2 = z) and returns how many of them are soil.
 */
export function loadCorners(
  d: Float32Array,
  base: number,
  wx: number,
  slab: number,
  corner: Float64Array,
): number {
  corner[0] = d[base] ?? 0;
  corner[1] = d[base + 1] ?? 0;
  corner[2] = d[base + wx] ?? 0;
  corner[3] = d[base + wx + 1] ?? 0;
  corner[4] = d[base + slab] ?? 0;
  corner[5] = d[base + slab + 1] ?? 0;
  corner[6] = d[base + slab + wx] ?? 0;
  corner[7] = d[base + slab + wx + 1] ?? 0;
  let solid = 0;
  for (let c = 0; c < 8; c++) {
    if ((corner[c] ?? 0) > ISO) solid++;
  }
  return solid;
}

/** Mean of the edge crossings in the cell's unit cube, written to `out` as x, y, z. */
export function edgeCrossingMean(corner: Float64Array, out: Float64Array): void {
  let sx = 0;
  let sy = 0;
  let sz = 0;
  let crossings = 0;
  for (let e = 0; e < 12; e++) {
    const a = EDGE_A[e] ?? 0;
    const b = EDGE_B[e] ?? 0;
    const da = corner[a] ?? 0;
    const db = corner[b] ?? 0;
    if (da > ISO === db > ISO) continue;
    const t = (ISO - da) / (db - da);
    sx += (a & 1) + ((b & 1) - (a & 1)) * t;
    sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
    sz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t;
    crossings++;
  }
  out[0] = sx / crossings;
  out[1] = sy / crossings;
  out[2] = sz / crossings;
}

/** Minus the trilinear density gradient: points from the soil into the air. */
export function writeNormal(
  c: Float64Array,
  fx: number,
  fy: number,
  fz: number,
  out: Float32Array,
  o: number,
): void {
  const c0 = c[0] ?? 0;
  const c1 = c[1] ?? 0;
  const c2 = c[2] ?? 0;
  const c3 = c[3] ?? 0;
  const c4 = c[4] ?? 0;
  const c5 = c[5] ?? 0;
  const c6 = c[6] ?? 0;
  const c7 = c[7] ?? 0;
  const gx =
    (1 - fy) * (1 - fz) * (c1 - c0) +
    fy * (1 - fz) * (c3 - c2) +
    (1 - fy) * fz * (c5 - c4) +
    fy * fz * (c7 - c6);
  const gy =
    (1 - fx) * (1 - fz) * (c2 - c0) +
    fx * (1 - fz) * (c3 - c1) +
    (1 - fx) * fz * (c6 - c4) +
    fx * fz * (c7 - c5);
  const gz =
    (1 - fx) * (1 - fy) * (c4 - c0) +
    fx * (1 - fy) * (c5 - c1) +
    (1 - fx) * fy * (c6 - c2) +
    fx * fy * (c7 - c3);
  const length = Math.hypot(gx, gy, gz);
  if (length < 1e-9) {
    out[o] = 0;
    out[o + 1] = 0;
    out[o + 2] = 1;
    return;
  }
  out[o] = -gx / length;
  out[o + 1] = -gy / length;
  out[o + 2] = -gz / length;
}

/** The most common soil among the cell's eight voxels; the nearest soil if all are air. */
export function dominantMaterial(
  material: Uint8Array,
  base: number,
  wx: number,
  slab: number,
): number {
  const best = majorityMaterial(material, base, wx, slab);
  if (best !== 0) {
    return best;
  }
  // Smoothing can put the surface where all eight voxels are air: take a neighbour's soil.
  return nearestSoil(material, base, wx, slab);
}

/** The most common soil among the cell's eight voxels (the first on a tie), 0 if none. */
function majorityMaterial(material: Uint8Array, base: number, wx: number, slab: number): number {
  let best = 0;
  let bestCount = 0;
  for (let c = 0; c < 8; c++) {
    const id = material[base + (c & 1) + ((c >> 1) & 1) * wx + ((c >> 2) & 1) * slab] ?? 0;
    if (id === 0) continue;
    const n = cornersWith(material, base, wx, slab, id);
    if (n > bestCount) {
      best = id;
      bestCount = n;
    }
  }
  return best;
}

/** How many of the cell's eight voxels hold material `id`. */
function cornersWith(
  material: Uint8Array,
  base: number,
  wx: number,
  slab: number,
  id: number,
): number {
  let n = 0;
  for (let e = 0; e < 8; e++) {
    if ((material[base + (e & 1) + ((e >> 1) & 1) * wx + ((e >> 2) & 1) * slab] ?? 0) === id) n++;
  }
  return n;
}

/** The first soil in the 4 × 4 × 4 voxels around the cell, z slowest; 1 if all are air. */
function nearestSoil(material: Uint8Array, base: number, wx: number, slab: number): number {
  for (let k = -1; k <= 2; k++) {
    for (let j = -1; j <= 2; j++) {
      for (let i = -1; i <= 2; i++) {
        const id = material[base + i + j * wx + k * slab] ?? 0;
        if (id !== 0) return id;
      }
    }
  }
  return 1;
}

/** Ambient occlusion from the open share of the 4 × 4 × 4 voxels around the cell (0–255). */
export function occlusion(material: Uint8Array, base: number, wx: number, slab: number): number {
  let open = 0;
  for (let k = -1; k <= 2; k++) {
    for (let j = -1; j <= 2; j++) {
      const row = base + j * wx + k * slab;
      for (let i = -1; i <= 2; i++) {
        if ((material[row + i] ?? 1) === 0) open++;
      }
    }
  }
  return Math.round(Math.min(1, open / 64 / OPEN_FOR_FULL_LIGHT) * 255);
}
