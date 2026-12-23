import type { Rng } from '@domain/core/Rng';
import type { PropGround } from '../../scene/forest/groundProps';
import { addStem, type PropMeshBuilder, type Rgb } from './propMesh';
import { addBall } from './propShapes';

const STALK: Rgb = [0.32, 0.55, 0.2];
const PETALS: readonly Rgb[] = [
  [0.95, 0.85, 0.22],
  [0.36, 0.56, 0.95],
  [0.7, 0.36, 0.9],
  [0.95, 0.32, 0.25],
  [0.97, 0.95, 0.9],
  [0.98, 0.55, 0.2],
];
const FLOWER_EYE: Rgb = [0.98, 0.78, 0.18];
const STRAWBERRY_PETALS: Rgb = [0.97, 0.96, 0.92];
const STRAWBERRY_LEAF: Rgb = [0.26, 0.5, 0.18];

/** A patch of wild strawberries: low leaves and small white flowers with yellow eyes. */
export function addStrawberryPatch(
  mesh: PropMeshBuilder,
  ground: PropGround,
  x: number,
  z: number,
  rng: Rng,
): void {
  const count = 5 + Math.floor(rng.float() * 5);
  for (let i = 0; i < count; i++) {
    const fx = x + (rng.float() * 2 - 1) * 20;
    const fz = z + (rng.float() * 2 - 1) * 20;
    const base = ground.heightAt(fx, fz);
    addBall(mesh, [fx, base + 2.5, fz], [6, 2.5, 6], STRAWBERRY_LEAF);
    if (i % 2 === 1) continue;
    const height = 8 + rng.float() * 8;
    const stalkAt = (t: number, out: number[]): void => {
      out[0] = fx;
      out[1] = base + height * t;
      out[2] = fz;
    };
    addStem(mesh, stalkAt, 0.6, 0.5, STALK);
    addBlossom(mesh, [fx, base + height, fz], 3 + rng.float(), STRAWBERRY_PETALS, rng);
  }
}

/** A clump of wild flowers of one colour on thin stalks, standing over the grass. */
export function addFlowerClump(
  mesh: PropMeshBuilder,
  ground: PropGround,
  x: number,
  z: number,
  rng: Rng,
): void {
  const petals = pick(PETALS, rng);
  const count = 4 + Math.floor(rng.float() * 6);
  for (let i = 0; i < count; i++) {
    const fx = x + (rng.float() * 2 - 1) * 22;
    const fz = z + (rng.float() * 2 - 1) * 22;
    const height = 22 + rng.float() * 30;
    const base = ground.heightAt(fx, fz);
    const stalkAt = (t: number, out: number[]): void => {
      out[0] = fx;
      out[1] = base + height * t;
      out[2] = fz;
    };
    addStem(mesh, stalkAt, 0.8, 0.6, STALK);
    addBlossom(mesh, [fx, base + height, fz], 4 + rng.float() * 3, petals, rng);
  }
}

/** Five petals round a yellow eye, facing up and a little to one side. */
function addBlossom(
  mesh: PropMeshBuilder,
  centre: readonly number[],
  size: number,
  petals: Rgb,
  rng: Rng,
): void {
  const [cx = 0, cy = 0, cz = 0] = centre;
  const turn = rng.float() * Math.PI * 2;
  for (let k = 0; k < 5; k++) {
    const a = turn + (k / 5) * Math.PI * 2;
    const tip = [cx + Math.cos(a) * size, cy + size * 0.25, cz + Math.sin(a) * size];
    const left = [
      cx + Math.cos(a - 0.5) * size * 0.6,
      cy + size * 0.15,
      cz + Math.sin(a - 0.5) * size * 0.6,
    ];
    const right = [
      cx + Math.cos(a + 0.5) * size * 0.6,
      cy + size * 0.15,
      cz + Math.sin(a + 0.5) * size * 0.6,
    ];
    mesh.triangle(centre, right, tip, (c) => petals[c]);
    mesh.triangle(centre, tip, left, (c) => petals[c] * 0.92);
  }
  addBall(mesh, [cx, cy + size * 0.15, cz], [size * 0.35, size * 0.25, size * 0.35], FLOWER_EYE);
}

function pick<T>(items: readonly T[], rng: Rng): T {
  return items[Math.floor(rng.float() * items.length)] ?? (items[0] as T);
}
