import { type BufferGeometry, IcosahedronGeometry, Vector3 } from '../gfx/three';
import { noise2, randomStream } from './noise';

/** An irregular grain about 1 mm across; `rough` 0 is a smooth pebble, 1 a crumb. */
export function buildGrain(seed: number, detail: number, rough: number): BufferGeometry {
  const geometry = new IcosahedronGeometry(0.5, detail);
  const position = geometry.getAttribute('position');
  const p = new Vector3();
  const random = randomStream(seed);
  const squash = new Vector3(0.8 + 0.4 * random(), 0.6 + 0.3 * random(), 0.8 + 0.4 * random());
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    const wide = noise2(p.x * 2.2 + p.y * 3.1, p.z * 2.2 - p.y * 1.7, seed);
    const fine = noise2(p.x * 7 + p.y * 5, p.z * 7 - p.y * 6, seed + 1);
    p.multiplyScalar(1 + (0.2 + 0.12 * rough) * wide + 0.3 * rough * fine).multiply(squash);
    position.setXYZ(i, p.x, p.y, p.z);
  }
  smoothSphere(geometry);
  return geometry;
}

/** Shares normals between the icosahedron's split corners. */
function smoothSphere(geometry: BufferGeometry): void {
  geometry.computeVertexNormals();
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const sums = new Map<string, Vector3>();
  const key = (i: number): string =>
    [position.getX(i), position.getY(i), position.getZ(i)].map((v) => v.toFixed(4)).join();
  for (let i = 0; i < position.count; i++) {
    const sum = sums.get(key(i)) ?? new Vector3();
    sum.add(new Vector3().fromBufferAttribute(normal, i));
    sums.set(key(i), sum);
  }
  for (let i = 0; i < position.count; i++) {
    const n = (sums.get(key(i)) ?? new Vector3(0, 1, 0)).clone().normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
}
