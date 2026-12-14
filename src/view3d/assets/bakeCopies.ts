import {
  type BufferAttribute,
  BufferGeometry,
  Float32BufferAttribute,
  type InterleavedBufferAttribute,
  Uint32BufferAttribute,
} from '../gfx/three';

type Attribute = BufferAttribute | InterleavedBufferAttribute;

/** Floats per copy in a placement list: x, y, z, the turn about the up axis, the size. */
export const COPY_FLOATS = 5;

/**
 * Bakes `count` copies of `source` into one geometry, each where `placements` puts it
 * (COPY_FLOATS per copy): moved, turned about +y and sized. One draw call for a pile of small
 * props (the midden, M1-10; the brood, M2-01), rebuilt only when the pile changes.
 */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
export function bakeCopies(
  source: BufferGeometry,
  placements: Float32Array,
  count: number,
): BufferGeometry {
  const position = source.getAttribute('position');
  const normal: Attribute | undefined = source.getAttribute('normal');
  const uv: Attribute | undefined = source.getAttribute('uv');
  const index = source.getIndex();
  const vertices = position.count;
  const indices = index ? index.count : vertices;
  const outPosition = new Float32Array(vertices * count * 3);
  const outNormal = new Float32Array(vertices * count * 3);
  const outUv = uv ? new Float32Array(vertices * count * 2) : null;
  const outIndex = new Uint32Array(indices * count);
  for (let k = 0; k < count; k++) {
    const p = k * COPY_FLOATS;
    const px = placements[p] ?? 0;
    const py = placements[p + 1] ?? 0;
    const pz = placements[p + 2] ?? 0;
    const yaw = placements[p + 3] ?? 0;
    const scale = placements[p + 4] ?? 1;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const base = k * vertices;
    for (let v = 0; v < vertices; v++) {
      const o = (base + v) * 3;
      const x = position.getX(v) * scale;
      const z = position.getZ(v) * scale;
      outPosition[o] = px + cos * x + sin * z;
      outPosition[o + 1] = py + position.getY(v) * scale;
      outPosition[o + 2] = pz - sin * x + cos * z;
      if (normal) {
        const nx = normal.getX(v);
        const nz = normal.getZ(v);
        outNormal[o] = cos * nx + sin * nz;
        outNormal[o + 1] = normal.getY(v);
        outNormal[o + 2] = -sin * nx + cos * nz;
      } else {
        outNormal[o + 1] = 1;
      }
      if (uv && outUv) {
        outUv[(base + v) * 2] = uv.getX(v);
        outUv[(base + v) * 2 + 1] = uv.getY(v);
      }
    }
    for (let i = 0; i < indices; i++) {
      outIndex[k * indices + i] = base + (index ? index.getX(i) : i);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(outPosition, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(outNormal, 3));
  if (outUv) geometry.setAttribute('uv', new Float32BufferAttribute(outUv, 2));
  geometry.setIndex(new Uint32BufferAttribute(outIndex, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

/** A steady 0..1 value per copy and purpose, so a pile looks the same every time. */
export function copyHash(k: number, salt: number): number {
  const value = Math.sin(k * 12.9898 + salt * 78.233) * 43758.5453;
  return value - Math.floor(value);
}
