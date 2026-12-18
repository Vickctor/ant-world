import type { Rng } from '@domain/core/Rng';
import { type ForestSapling, type ForestSpot, saplingTrunkMm } from '@domain/world/ForestLayout';
import type { PropGround } from './groundProps';
import { addStem, type PropMeshBuilder, type Rgb } from './propMesh';
import { addBall, addTube } from './propShapes';

const YOUNG_BARK: Rgb = [0.5, 0.3, 0.17];
const LEAVES: readonly Rgb[] = [
  [0.24, 0.56, 0.16],
  [0.33, 0.64, 0.18],
  [0.2, 0.46, 0.14],
  [0.42, 0.68, 0.2],
];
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

/** A young tree, leaning a little, its crown a few faceted clumps. */
export function addSapling(
  mesh: PropMeshBuilder,
  ground: PropGround,
  sapling: ForestSapling,
  rng: Rng,
): void {
  const { x, z } = sapling;
  const height = sapling.heightMm;
  const radius = saplingTrunkMm(height);
  const lean = rng.float() * Math.PI * 2;
  const tilt = height * (0.05 + rng.float() * 0.08);
  const base = ground.heightAt(x, z) - 2;
  const at = (t: number, out: number[]) => {
    out[0] = x + Math.cos(lean) * tilt * t * t;
    out[1] = base + height * t;
    out[2] = z + Math.sin(lean) * tilt * t * t;
  };
  addTube(mesh, at, (t) => radius * (1.2 - 0.6 * t), YOUNG_BARK, 4);
  const top = [x + Math.cos(lean) * tilt, base + height, z + Math.sin(lean) * tilt];
  const crown = height * (0.22 + rng.float() * 0.08);
  const clumps = 3 + Math.floor(rng.float() * 3);
  for (let i = 0; i < clumps; i++) {
    const angle = (i / clumps) * Math.PI * 2 + rng.float();
    const out = i === 0 ? 0 : crown * 0.55;
    const size = crown * (i === 0 ? 1 : 0.65 + rng.float() * 0.25);
    const centre = [
      (top[0] ?? 0) + Math.cos(angle) * out,
      (top[1] ?? 0) - (i === 0 ? -crown * 0.2 : crown * 0.25),
      (top[2] ?? 0) + Math.sin(angle) * out,
    ];
    addBall(mesh, centre, [size, size * 0.85, size], pick(LEAVES, rng));
  }
}

/** A low bush of a few leafy clumps. */
export function addBush(
  mesh: PropMeshBuilder,
  ground: PropGround,
  bush: ForestSpot,
  rng: Rng,
): void {
  const { x, z, radiusMm: radius } = bush;
  const clumps = 3 + Math.floor(rng.float() * 3);
  for (let i = 0; i < clumps; i++) {
    const angle = rng.float() * Math.PI * 2;
    const cx = x + Math.cos(angle) * radius * 0.45;
    const cz = z + Math.sin(angle) * radius * 0.45;
    const size = radius * (0.5 + rng.float() * 0.25);
    addBall(
      mesh,
      [cx, ground.heightAt(cx, cz) + size * 0.55, cz],
      [size, size * 0.8, size],
      pick(LEAVES, rng),
    );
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
