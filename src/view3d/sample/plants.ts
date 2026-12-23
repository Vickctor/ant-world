import { BufferAttribute, BufferGeometry } from '../gfx/three';
import { noise2 } from '../shapes/noise';

/** One blade of grass, 1 mm high (instances scale it), `bend` over its height; UV: x across. */
export function buildBlade(bend: number, segments: number): BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const across = [-1, 0, 1] as const;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const half = 0.017 * (1 - t ** 2.4) * (0.75 + 0.25 * Math.min(1, t * 6)) + 0.0004;
    const angle = bend * t ** 1.4;
    const out = (Math.sin(angle) * t) / 1.15;
    for (const side of across) {
      // The blade is folded along its middle rib.
      positions.push(side * half, t * Math.cos(angle * 0.55), out + Math.abs(side) * half * 0.45);
      uvs.push((side + 1) / 2, t);
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let k = 0; k < 2; k++) {
      const a = i * 3 + k;
      index.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
    }
  }
  return finish(positions, uvs, index);
}

export interface LeafCut {
  /** The leaf's box in the atlas: left, bottom, width, height (0–1). */
  readonly box: readonly [number, number, number, number];
  /** Length (mm) of the box's longer side. */
  readonly size: number;
  /** How much it curls up (0: flat). */
  readonly curl: number;
  readonly tone: number;
  readonly seed: number;
}

const LEAF_GRID = 18;

/** A curled leaf lying in the xz plane, its middle at the origin. */
export function buildLeaf(cut: LeafCut): BufferGeometry {
  const [left, bottom, width, height] = cut.box;
  const longer = Math.max(width, height);
  const [w, h] = [(width / longer) * cut.size, (height / longer) * cut.size];
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= LEAF_GRID; j++) {
    for (let i = 0; i <= LEAF_GRID; i++) {
      const [s, t] = [i / LEAF_GRID, j / LEAF_GRID];
      const [x, z] = [(s - 0.5) * w, (0.5 - t) * h];
      const edge = ((x / w) ** 2 + (z / h) ** 2) * 4;
      const ripple =
        noise2(x * 0.16, z * 0.16, cut.seed) + 0.5 * noise2(x * 0.4, z * 0.4, cut.seed);
      positions.push(x, cut.curl * cut.size * (0.16 * edge + 0.07 * ripple), z);
      uvs.push(left + s * width, bottom + t * height);
    }
  }
  for (let j = 0; j < LEAF_GRID; j++) {
    for (let i = 0; i < LEAF_GRID; i++) {
      const a = j * (LEAF_GRID + 1) + i;
      const b = a + LEAF_GRID + 1;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geometry = finish(positions, uvs, index);
  const tone = new Float32Array(positions.length / 3).fill(cut.tone);
  geometry.setAttribute('tone', new BufferAttribute(tone, 1));
  return geometry;
}

function finish(positions: number[], uvs: number[], index: number[]): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
