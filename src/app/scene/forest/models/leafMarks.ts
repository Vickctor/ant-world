import { PALETTE_CELLS, SURFACES, type Surface } from '@view3d/gfx/realistic/surfaceTable';
import type { BufferGeometry } from '@view3d/gfx/three';

/** The cells of living leaves, by row × 16 + column. */
const LEAF_CELLS: ReadonlySet<number> = new Set(
  Object.values<Surface>(SURFACES)
    .filter(({ plant, through }) => plant > 0 && through > 0)
    .map(({ cell: [column, row] }) => row * PALETTE_CELLS + column),
);
/** A leaf's number: never 0, that is what is no leaf. */
const SMALLEST = 0.004;

const known = new WeakMap<BufferGeometry, Float32Array>();

/**
 * A number per vertex of `shape` (MR-05): the same for all of one leaf, evenly spread over
 * 0.004 … 1 between them, and 0 on wood and fruit. What hangs together is one leaf.
 */
export function leafMarks(shape: BufferGeometry): Float32Array {
  const made = known.get(shape) ?? markLeaves(shape);
  known.set(shape, made);
  return made;
}

function markLeaves(shape: BufferGeometry): Float32Array {
  const uv = shape.getAttribute('uv');
  const parts = connected(shape);
  const out = new Float32Array(uv.count);
  for (let v = 0; v < uv.count; v++) {
    const cell =
      Math.floor(uv.getY(v) * PALETTE_CELLS) * PALETTE_CELLS +
      Math.floor(uv.getX(v) * PALETTE_CELLS);
    if (LEAF_CELLS.has(cell)) out[v] = numberOf(parts[v] ?? 0);
  }
  return out;
}

/** The lowest vertex each vertex hangs together with, over the triangles' edges. */
function connected(shape: BufferGeometry): Uint32Array {
  const index = shape.getIndex();
  const vertices = shape.getAttribute('position').count;
  const parent = Uint32Array.from({ length: vertices }, (_, k) => k);
  const root = (of: number): number => {
    let v = of;
    while (parent[v] !== v) {
      parent[v] = parent[parent[v] ?? 0] ?? 0;
      v = parent[v] ?? 0;
    }
    return v;
  };
  const corners = index?.count ?? vertices;
  const at = (k: number) => root(index?.getX(k) ?? k);
  for (let k = 0; k + 2 < corners; k += 3) {
    const [a, b, c] = [at(k), at(k + 1), at(k + 2)];
    const low = Math.min(a, b, c);
    parent[a] = low;
    parent[b] = low;
    parent[c] = low;
  }
  for (let v = 0; v < vertices; v++) parent[v] = root(v);
  return parent;
}

/** The golden ratio's steps: neighbours in the file fall far apart in time. */
function numberOf(part: number): number {
  return SMALLEST + (1 - SMALLEST) * ((part * 0.6180339887) % 1);
}
