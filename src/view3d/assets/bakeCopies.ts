import {
  type BufferAttribute,
  BufferGeometry,
  Float32BufferAttribute,
  type InterleavedBufferAttribute,
  Uint32BufferAttribute,
} from '../gfx/three';

export type Attribute = BufferAttribute | InterleavedBufferAttribute;

/** Floats per copy in a placement list: x, y, z, the turn about the up axis, the size. */
export const COPY_FLOATS = 5;

/**
 * Bakes `count` copies of `source` into one geometry, each where `placements` puts it
 * (COPY_FLOATS per copy): moved, turned about +y and sized. One draw call for a pile of small
 * props (the midden, M1-10; the brood, M2-01), rebuilt only when the pile changes.
 */
export function bakeCopies(
  source: BufferGeometry,
  placements: ArrayLike<number>,
  count: number,
): BufferGeometry {
  const from: Source = {
    position: source.getAttribute('position'),
    normal: source.getAttribute('normal') ?? null,
    uv: source.getAttribute('uv') ?? null,
  };
  const vertices = from.position.count;
  const out: Baked = {
    position: new Float32Array(vertices * count * 3),
    normal: new Float32Array(vertices * count * 3),
    uv: new Float32Array(from.uv ? vertices * count * 2 : 0),
  };
  for (let k = 0; k < count; k++) {
    writeShape(from, placements, k * COPY_FLOATS, out, k * vertices);
    if (from.uv) writeUvs(from.uv, out.uv, k * vertices);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(out.position, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(out.normal, 3));
  if (from.uv) geometry.setAttribute('uv', new Float32BufferAttribute(out.uv, 2));
  geometry.setIndex(copiedIndex(source, vertices, count));
  geometry.computeBoundingSphere();
  return geometry;
}

interface Source {
  readonly position: Attribute;
  readonly normal: Attribute | null;
  readonly uv: Attribute | null;
}

interface Baked {
  readonly position: Float32Array;
  readonly normal: Float32Array;
  readonly uv: Float32Array;
}

/** One copy's positions and normals, by the placement at `p`, from vertex `first` on. */
function writeShape(
  { position, normal }: Source,
  placements: ArrayLike<number>,
  p: number,
  out: Baked,
  first: number,
): void {
  const yaw = placements[p + 3] ?? 0;
  const scale = placements[p + 4] ?? 1;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  for (let v = 0; v < position.count; v++) {
    const o = (first + v) * 3;
    const x = position.getX(v) * scale;
    const z = position.getZ(v) * scale;
    out.position[o] = (placements[p] ?? 0) + cos * x + sin * z;
    out.position[o + 1] = (placements[p + 1] ?? 0) + position.getY(v) * scale;
    out.position[o + 2] = (placements[p + 2] ?? 0) - sin * x + cos * z;
    const nx = normal?.getX(v) ?? 0;
    const nz = normal?.getZ(v) ?? 0;
    out.normal[o] = cos * nx + sin * nz;
    out.normal[o + 1] = normal?.getY(v) ?? 1;
    out.normal[o + 2] = -sin * nx + cos * nz;
  }
}

function writeUvs(uv: Attribute, out: Float32Array, first: number): void {
  for (let v = 0; v < uv.count; v++) {
    out[(first + v) * 2] = uv.getX(v);
    out[(first + v) * 2 + 1] = uv.getY(v);
  }
}

/** The source's triangles once for every copy. */
export function copiedIndex(
  source: BufferGeometry,
  vertices: number,
  count: number,
): Uint32BufferAttribute {
  const index = source.getIndex();
  const corners = index?.count ?? vertices;
  const out = new Uint32Array(corners * count);
  for (let k = 0; k < count; k++) {
    for (let i = 0; i < corners; i++) {
      out[k * corners + i] = k * vertices + (index?.getX(i) ?? i);
    }
  }
  return new Uint32BufferAttribute(out, 1);
}

/** A steady 0..1 value per copy and purpose, so a pile looks the same every time. */
export function copyHash(k: number, salt: number): number {
  const value = Math.sin(k * 12.9898 + salt * 78.233) * 43758.5453;
  return value - Math.floor(value);
}
