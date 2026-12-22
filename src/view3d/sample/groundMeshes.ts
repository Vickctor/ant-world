import { BufferAttribute, BufferGeometry } from '../gfx/three';
import { edgeZ, gardenY, nestZ, STAGE } from './stage';

/** Spreads grid lines so they crowd around the middle, where the nest is. */
export function crowd(t: number, half: number, strength = 1.6): number {
  const s = t * 2 - 1;
  return (half * Math.sinh(s * strength)) / Math.sinh(strength);
}

function gridMesh(
  cols: number,
  rows: number,
  place: (u: number, v: number) => readonly [number, number, number],
): BufferGeometry {
  const positions = new Float32Array((cols + 1) * (rows + 1) * 3);
  const index = new Uint32Array(cols * rows * 6);
  let at = 0;
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      positions.set(place(i / cols, j / rows), at);
      at += 3;
    }
  }
  let k = 0;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i;
      const b = a + cols + 1;
      index.set([a, a + 1, b, a + 1, b + 1, b], k);
      k += 6;
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setIndex(new BufferAttribute(index, 1));
  geometry.computeVertexNormals();
  return geometry;
}

/** The garden's floor from the cut edge back; `detail` scales the grid (1: about 0.8 mm). */
export function buildGardenGround(detail: number): BufferGeometry {
  return gridMesh(Math.round(380 * detail), Math.round(280 * detail), (u, v) => {
    const x = crowd(u, STAGE.halfWidth);
    const z = edgeZ(x) * (1 - v) - STAGE.back * v ** 1.7;
    return [x, gardenY(x, v === 0 ? 0 : z), z];
  });
}

/** The cut face with the nest's hollows, from the bottom up to the garden's edge. */
export function buildNestFace(detail: number): BufferGeometry {
  return gridMesh(Math.round(520 * detail), Math.round(260 * detail), (u, v) => {
    const x = crowd(u, STAGE.halfWidth);
    const top = gardenY(x, 0);
    const y = -STAGE.depth + (top + STAGE.depth) * v;
    return [x, y, nestZ(x, y)];
  });
}
