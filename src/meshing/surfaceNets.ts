/**
 * Voxels of padding around a chunk in its mesh window: one for the faces on the chunk's
 * edge, one per smoothing pass (at most two), and the occlusion reaches one further.
 */
export const MESH_PAD = 3;
/** Smoothing passes `surfaceNets` supports with `MESH_PAD`. */
export const MAX_SMOOTH_ITERATIONS = 2;
/** Bytes per vertex in `soil`: material id, depth from the cut face, occlusion, spare. */
export const SOIL_BYTES_PER_VERTEX = 4;

export interface SurfaceNetsInput {
  /** Material ids of the window, x fastest, then y, then z; 0 is air. */
  readonly material: Uint8Array;
  /** Window size: the chunk plus `MESH_PAD` voxels on every side. */
  readonly dims: readonly [number, number, number];
  /** Grid coordinates of the chunk's first voxel (the window starts `MESH_PAD` earlier). */
  readonly origin: readonly [number, number, number];
  readonly voxelMm: number;
  /** Grid z of the cut face (the slice's thickness): vertices on it are snapped flat. */
  readonly cutFaceZ: number;
  /** Smoothing passes in the slice plane, 0 to `MAX_SMOOTH_ITERATIONS`. */
  readonly smoothIterations: number;
}

/** One chunk's surface, positions in mm in grid space. */
export interface SurfaceNetsOutput {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  /** `SOIL_BYTES_PER_VERTEX` per vertex. */
  readonly soil: Uint8Array;
  readonly indices: Uint16Array;
}

/** Reusable work buffers; one per worker, so meshing a chunk allocates only its output. */
export class SurfaceNetsScratch {
  density = new Float32Array(0);
  blur = new Float32Array(0);
  vertexOf = new Int32Array(0);
  positions = new Float32Array(0);
  normals = new Float32Array(0);
  soil = new Uint8Array(0);
  indices = new Uint16Array(0);

  ensure(windowCells: number, dualCells: number, ownedVoxels: number): void {
    if (this.density.length < windowCells) {
      this.density = new Float32Array(windowCells);
      this.blur = new Float32Array(windowCells);
    }
    if (this.vertexOf.length < dualCells) {
      this.vertexOf = new Int32Array(dualCells);
      this.positions = new Float32Array(dualCells * 3);
      this.normals = new Float32Array(dualCells * 3);
      this.soil = new Uint8Array(dualCells * SOIL_BYTES_PER_VERTEX);
    }
    if (this.indices.length < ownedVoxels * 18) {
      this.indices = new Uint16Array(ownedVoxels * 18);
    }
  }
}

const ISO = 0.5;
/** Occlusion: a flat surface has half of its 4 × 4 × 4 neighbourhood open; that is full light. */
const OPEN_FOR_FULL_LIGHT = 0.5;

/**
 * Surface nets over one chunk (docs/ASSETS.md "Szelet háló"): one vertex per cell of the
 * dual grid that the surface crosses, at the mean of its edge crossings, and one quad per
 * voxel edge between soil and air. Occupancy is smoothed in the slice plane first, so the
 * walls are rounded but the back walls stay flat. Vertices on the cut face are snapped onto
 * it: a sharp, flat section with the tunnels' outlines.
 *
 * A chunk owns the edges whose first voxel lies in it; everything a vertex depends on lies
 * within `MESH_PAD`, so neighbouring chunks compute bit-identical seam vertices.
 */
export function surfaceNets(
  input: SurfaceNetsInput,
  scratch: SurfaceNetsScratch = new SurfaceNetsScratch(),
): SurfaceNetsOutput {
  const [wx, wy, wz] = input.dims;
  const pad = MESH_PAD;
  const cx = wx - 2 * pad;
  const cy = wy - 2 * pad;
  const cz = wz - 2 * pad;
  if (cx < 1 || cy < 1 || cz < 1) {
    throw new RangeError(`Mesh window ${wx} × ${wy} × ${wz} holds no chunk`);
  }
  if (input.material.length < wx * wy * wz) {
    throw new RangeError('Mesh window material is smaller than its dimensions');
  }
  const iterations = Math.max(0, Math.min(MAX_SMOOTH_ITERATIONS, input.smoothIterations));
  const windowCells = wx * wy * wz;
  // Dual cells with their first corner from pad − 1 to pad + chunk − 1, per axis.
  const dx = cx + 1;
  const dy = cy + 1;
  const dz = cz + 1;
  if (dx * dy * dz > 0xffff) {
    throw new RangeError('Chunk too large for 16-bit indices');
  }
  scratch.ensure(windowCells, dx * dy * dz, cx * cy * cz);

  const material = input.material;
  const density = scratch.density;
  for (let i = 0; i < windowCells; i++) {
    density[i] = material[i] === 0 ? 0 : 1;
  }
  for (let pass = 0; pass < iterations; pass++) {
    blurAxis(density, scratch.blur, wx, wy, wz, 1);
    blurAxis(scratch.blur, density, wx, wy, wz, wx);
  }

  const vertices = buildVertices(input, scratch, dx, dy, dz);
  const indexCount = buildQuads(scratch, wx, wy, cx, cy, cz, dx, dy);
  return {
    positions: scratch.positions.slice(0, vertices * 3),
    normals: scratch.normals.slice(0, vertices * 3),
    soil: scratch.soil.slice(0, vertices * SOIL_BYTES_PER_VERTEX),
    indices: scratch.indices.slice(0, indexCount),
  };
}

/** [1 2 1] / 4 along one axis (`step` 1 = x, wx = y); the outermost layer is copied. */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
function blurAxis(
  from: Float32Array,
  to: Float32Array,
  wx: number,
  wy: number,
  wz: number,
  step: number,
): void {
  const size = step === 1 ? wx : wy;
  for (let k = 0; k < wz; k++) {
    for (let j = 0; j < wy; j++) {
      for (let i = 0; i < wx; i++) {
        const index = i + wx * (j + wy * k);
        const along = step === 1 ? i : j;
        to[index] =
          along === 0 || along === size - 1
            ? (from[index] ?? 0)
            : ((from[index - step] ?? 0) + 2 * (from[index] ?? 0) + (from[index + step] ?? 0)) *
              0.25;
      }
    }
  }
}

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity lint/complexity/noExcessiveLinesPerFunction: legacy (M2-02b, ADR-0033): split it when you next change it
function buildVertices(
  input: SurfaceNetsInput,
  scratch: SurfaceNetsScratch,
  dx: number,
  dy: number,
  dz: number,
): number {
  const [wx, wy] = input.dims;
  const [ox, oy, oz] = input.origin;
  const pad = MESH_PAD;
  const voxel = input.voxelMm;
  const cut = input.cutFaceZ;
  const slab = wx * wy;
  const d = scratch.density;
  const material = input.material;
  const { vertexOf, positions, normals, soil } = scratch;
  const corner = new Float64Array(8);
  let count = 0;

  for (let k = 0; k < dz; k++) {
    const wk = k + pad - 1;
    const gz = oz - pad + wk;
    for (let j = 0; j < dy; j++) {
      const wj = j + pad - 1;
      for (let i = 0; i < dx; i++) {
        const wi = i + pad - 1;
        const dual = i + dx * (j + dy * k);
        const base = wi + wx * (wj + wy * wk);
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
        if (solid === 0 || solid === 8) {
          vertexOf[dual] = -1;
          continue;
        }

        // Mean of the edge crossings, in the cell's unit cube.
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
        const fx = sx / crossings;
        const fy = sy / crossings;
        const fz = sz / crossings;

        const v = count++;
        vertexOf[dual] = v;
        const onCut = gz === cut - 1;
        positions[v * 3] = (ox - pad + wi + 0.5 + fx) * voxel;
        positions[v * 3 + 1] = (oy - pad + wj + 0.5 + fy) * voxel;
        positions[v * 3 + 2] = onCut ? cut * voxel : (gz + 0.5 + fz) * voxel;

        writeNormal(corner, fx, fy, fz, normals, v * 3);
        const s = v * SOIL_BYTES_PER_VERTEX;
        soil[s] = dominantMaterial(material, base, wx, slab);
        const zVoxels = onCut ? cut : gz + 0.5 + fz;
        soil[s + 1] = Math.round(Math.max(0, Math.min(1, (cut - zVoxels) / cut)) * 255);
        soil[s + 2] = occlusion(material, base, wx, slab);
        soil[s + 3] = 0;
      }
    }
  }
  return count;
}

/** The corners of each cube edge (bit 0 = x, bit 1 = y, bit 2 = z). */
const EDGE_A = Uint8Array.of(0, 2, 4, 6, 0, 1, 4, 5, 0, 1, 2, 3);
const EDGE_B = Uint8Array.of(1, 3, 5, 7, 2, 3, 6, 7, 4, 5, 6, 7);

/** Minus the trilinear density gradient: points from the soil into the air. */
function writeNormal(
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
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
function dominantMaterial(material: Uint8Array, base: number, wx: number, slab: number): number {
  let best = 0;
  let bestCount = 0;
  for (let c = 0; c < 8; c++) {
    const id = material[base + (c & 1) + ((c >> 1) & 1) * wx + ((c >> 2) & 1) * slab] ?? 0;
    if (id === 0) continue;
    let n = 0;
    for (let e = 0; e < 8; e++) {
      if ((material[base + (e & 1) + ((e >> 1) & 1) * wx + ((e >> 2) & 1) * slab] ?? 0) === id) n++;
    }
    if (n > bestCount) {
      best = id;
      bestCount = n;
    }
  }
  if (best !== 0) {
    return best;
  }
  // Smoothing can put the surface where all eight voxels are air: take a neighbour's soil.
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
function occlusion(material: Uint8Array, base: number, wx: number, slab: number): number {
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

/**
 * One quad per owned voxel edge whose ends differ (soil on one side, air on the other),
 * joining the four dual cells around it, counter-clockwise seen from the air side.
 */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
function buildQuads(
  scratch: SurfaceNetsScratch,
  wx: number,
  wy: number,
  cx: number,
  cy: number,
  cz: number,
  dx: number,
  dy: number,
): number {
  const pad = MESH_PAD;
  const slab = wx * wy;
  const d = scratch.density;
  const vertexOf = scratch.vertexOf;
  const indices = scratch.indices;
  // Per axis a: the window stride of a, and of the cyclic next axes b and c (dual-grid
  // strides too), so that b × c = a and the quad (b−,c−) (b,c−) (b,c) (b−,c) faces +a.
  const windowStride = [1, wx, slab];
  const dualStride = [1, dx, dx * dy];
  let n = 0;

  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3;
    const c = (a + 2) % 3;
    const step = windowStride[a] ?? 1;
    const db = dualStride[b] ?? 1;
    const dc = dualStride[c] ?? 1;
    for (let k = 0; k < cz; k++) {
      for (let j = 0; j < cy; j++) {
        for (let i = 0; i < cx; i++) {
          const w = i + pad + wx * (j + pad + wy * (k + pad));
          const from = (d[w] ?? 0) > ISO;
          if (from === (d[w + step] ?? 0) > ISO) continue;
          // The dual cell whose first corner is this voxel: (i, j, k) + 1 in dual indices.
          const own = i + 1 + dx * (j + 1 + dy * (k + 1));
          const q0 = vertexOf[own - db - dc] ?? 0;
          const q1 = vertexOf[own - dc] ?? 0;
          const q2 = vertexOf[own] ?? 0;
          const q3 = vertexOf[own - db] ?? 0;
          if (from) {
            indices[n++] = q0;
            indices[n++] = q1;
            indices[n++] = q2;
            indices[n++] = q0;
            indices[n++] = q2;
            indices[n++] = q3;
          } else {
            indices[n++] = q0;
            indices[n++] = q2;
            indices[n++] = q1;
            indices[n++] = q0;
            indices[n++] = q3;
            indices[n++] = q2;
          }
        }
      }
    }
  }
  return n;
}
