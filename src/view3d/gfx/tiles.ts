import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three/webgpu';

/** Room round a tile's triangles (mm): the mound grows, and the wind bends what stands there. */
const MARGIN_MM = 40;

/**
 * Cuts a wide, flat mesh into square tiles of `tileMm` (ADR-0151), so the camera and the shadow
 * draw only the ones they see. The tiles share the vertices of `whole`, whose attributes may
 * still be rewritten; each has triangles and a bounding sphere of its own. Dispose all or none.
 */
export function tilesOf(whole: BufferGeometry, tileMm: number): BufferGeometry[] {
  const { index } = whole;
  const at = whole.getAttribute('position');
  if (!index) throw new Error('Only an indexed mesh can be cut into tiles');
  const tileOf = (i: number): string => {
    let x = 0;
    let z = 0;
    for (let k = 0; k < 3; k++) {
      x += at.getX(index.getX(i + k)) / 3;
      z += at.getZ(index.getX(i + k)) / 3;
    }
    return `${Math.floor(x / tileMm)}/${Math.floor(z / tileMm)}`;
  };
  const corners = new Map<string, number[]>();
  for (let i = 0; i < index.count; i += 3) {
    const key = tileOf(i);
    const list = corners.get(key) ?? [];
    corners.set(key, list);
    list.push(index.getX(i), index.getX(i + 1), index.getX(i + 2));
  }
  return [...corners.values()].map((list) => tile(whole, list));
}

function tile(whole: BufferGeometry, corners: readonly number[]): BufferGeometry {
  const geometry = new BufferGeometry();
  const at = whole.getAttribute('position');
  for (const [name, attribute] of Object.entries(whole.attributes)) {
    geometry.setAttribute(name, attribute);
  }
  geometry.setIndex(new BufferAttribute(Uint32Array.from(corners), 1));
  const low = new Vector3(Infinity, Infinity, Infinity);
  const high = new Vector3(-Infinity, -Infinity, -Infinity);
  const point = new Vector3();
  for (const corner of corners) {
    point.set(at.getX(corner), at.getY(corner), at.getZ(corner));
    low.min(point);
    high.max(point);
  }
  const middle = low.clone().add(high).multiplyScalar(0.5);
  geometry.boundingSphere = new Sphere(middle, middle.distanceTo(high) + MARGIN_MM);
  return geometry;
}
