import { BufferGeometry, Float32BufferAttribute, Uint32BufferAttribute } from '@view3d/gfx/three';
import type { ForestModelId, ModelShapes } from './ForestModels';

/** One copy of a model on the forest's ground (mm, radians). */
export interface ModelCopy {
  readonly id: ForestModelId;
  readonly x: number;
  readonly z: number;
  /** The model's +x axis points along (cos yaw, sin yaw) in (x, z). */
  readonly yaw: number;
  /** Along the model's own x, y (up) and z. */
  readonly scale: readonly [number, number, number];
  /** How deep it is set into the ground. */
  readonly sinkMm: number;
  /** A trunk is drawn out up to here; the others keep their height. */
  readonly topMm?: number;
  /** A plant out of its fruit's season: its fruit is left out. */
  readonly bare?: boolean;
}

/** Up to here a trunk keeps its shape (model mm); above it is stretched to `topMm`. */
const FOOT_MM = 300;
/** A trunk model's height (assets-src/recipes/forest_trees.py). */
const TRUNK_MODEL_MM = 800;
/** The shared palette's rows, and those of the plants themselves; the others are fruit's. */
const PALETTE_ROWS = 16;
const PLANT_ROWS = { first: 2, last: 6 } as const;

type Height = (x: number, z: number) => number;

/**
 * Bakes the copies into one mesh at level of detail `lod` (M7-03a, ADR-0108): each turned, sized
 * and laid on the ground vertex by vertex, so roots, logs and leaves follow its slopes. Null when
 * there is nothing to draw.
 */
export function bakeModels(
  copies: readonly ModelCopy[],
  lod: number,
  models: ModelShapes,
  heightAt: Height,
): BufferGeometry | null {
  const parts: { copy: ModelCopy; source: BufferGeometry }[] = [];
  let vertices = 0;
  let indices = 0;
  for (const copy of copies) {
    const source = models.shape(copy.id, lod);
    if (!source) continue;
    parts.push({ copy, source });
    vertices += source.getAttribute('position').count;
    indices += source.getIndex()?.count ?? source.getAttribute('position').count;
  }
  if (vertices === 0) return null;
  const out = {
    position: new Float32Array(vertices * 3),
    normal: new Float32Array(vertices * 3),
    uv: new Float32Array(vertices * 2),
    index: new Uint32Array(indices),
  };
  let v = 0;
  let i = 0;
  for (const { copy, source } of parts) {
    const count = source.getAttribute('position').count;
    writeVertices(copy, source, heightAt, out, v);
    i = writeIndices(copy, source, out.index, i, v);
    v += count;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(out.position, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(out.normal, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(out.uv, 2));
  geometry.setIndex(new Uint32BufferAttribute(out.index.subarray(0, i), 1));
  geometry.computeBoundingSphere();
  return geometry;
}

/** Writes a copy's triangles from `at`, without its fruit when it is bare; gives the next place. */
function writeIndices(
  { bare = false }: ModelCopy,
  source: BufferGeometry,
  out: Uint32Array,
  at: number,
  firstVertex: number,
): number {
  const index = source.getIndex();
  const uv = source.getAttribute('uv');
  const count = index?.count ?? source.getAttribute('position').count;
  let i = at;
  for (let k = 0; k < count; k += 3) {
    if (bare && isFruit(uv.getY(index ? index.getX(k) : k))) continue;
    for (let c = k; c < k + 3; c++) out[i++] = firstVertex + (index ? index.getX(c) : c);
  }
  return i;
}

/** Whether a face painted from the palette at height `v` is a fruit's (forest_bushes.py). */
function isFruit(v: number): boolean {
  const row = Math.floor(v * PALETTE_ROWS);
  return row < PLANT_ROWS.first || row > PLANT_ROWS.last;
}

interface Baked {
  readonly position: Float32Array;
  readonly normal: Float32Array;
  readonly uv: Float32Array;
}

function writeVertices(
  copy: ModelCopy,
  source: BufferGeometry,
  heightAt: Height,
  out: Baked,
  from: number,
): void {
  const position = source.getAttribute('position');
  const normal = source.getAttribute('normal');
  const uv = source.getAttribute('uv');
  const [sx, sy, sz] = copy.scale;
  const cos = Math.cos(copy.yaw);
  const sin = Math.sin(copy.yaw);
  for (let k = 0; k < position.count; k++) {
    const o = (from + k) * 3;
    const lx = position.getX(k) * sx;
    const lz = position.getZ(k) * sz;
    const x = copy.x + lx * cos - lz * sin;
    const z = copy.z + lx * sin + lz * cos;
    out.position[o] = x;
    out.position[o + 1] = heightAt(x, z) - copy.sinkMm + raised(position.getY(k), sy, copy.topMm);
    out.position[o + 2] = z;
    // A stretched shape's normal shrinks where the shape grows.
    const nx = normal.getX(k) / sx;
    const ny = normal.getY(k) / sy;
    const nz = normal.getZ(k) / sz;
    const length = Math.hypot(nx, ny, nz) || 1;
    out.normal[o] = (nx * cos - nz * sin) / length;
    out.normal[o + 1] = ny / length;
    out.normal[o + 2] = (nx * sin + nz * cos) / length;
    out.uv[(from + k) * 2] = uv.getX(k);
    out.uv[(from + k) * 2 + 1] = uv.getY(k);
  }
}

/** A model height `y` in the game: scaled, and a trunk's stem drawn out to `topMm`. */
function raised(y: number, scale: number, topMm: number | undefined): number {
  if (topMm === undefined || y <= FOOT_MM) return y * scale;
  const foot = FOOT_MM * scale;
  return foot + ((y - FOOT_MM) / (TRUNK_MODEL_MM - FOOT_MM)) * (topMm - foot);
}
