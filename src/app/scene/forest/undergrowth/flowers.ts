import type { Rng } from '@domain/core/Rng';
import type { SurfaceName } from '@view3d/gfx/realistic/surfaceTable';
import type { Vec3 } from './meshMath';
import type { PlantDraw } from './PlantDraw';
import { leafAt, lump, type Planted, stalk } from './shapes';

const TURN = Math.PI * 2;
/** How far the strongest wind bends a flower, per mm of its height. */
const FLOWER_BEND = 0.09;
const PETALS: readonly SurfaceName[] = [
  'petal_yellow',
  'petal_blue',
  'petal_violet',
  'petal_red',
  'petal_white',
  'petal_orange',
];

/** A patch of wild strawberries: leaves in threes, and small white flowers with yellow eyes. */
export function addStrawberryPatch({ mesh, ground, x, z, seed, rng }: Planted): void {
  const base = ground.heightAt(x, z);
  const count = 7 + rng.int(6);
  for (let i = 0; i < count; i++) {
    const [px, pz] = [x + (rng.float() * 2 - 1) * 20, z + (rng.float() * 2 - 1) * 20];
    const foot: Vec3 = [px, ground.heightAt(px, pz), pz];
    const flowers = i % 3 === 0;
    const height = flowers ? 10 + rng.float() * 8 : 4 + rng.float() * 6;
    const bow = [rng.float() * 3 - 1.5, rng.float() * 3 - 1.5] as const;
    const top: Vec3 = [px + bow[0], foot[1] + height, pz + bow[1]];
    // Its leaves stay green under the snow, its flowers go.
    mesh.plant(flowers ? 'flower' : 'always', seed, base, FLOWER_BEND);
    stalk(mesh, foot, top, 0.45, 'stalk', bow);
    if (flowers) {
      addBlossom(mesh, top, 3.4 + rng.float(), 'petal_white', rng);
      continue;
    }
    const yaw = rng.float() * TURN;
    for (let k = -1; k <= 1; k++) {
      const length = 9 + rng.float() * 3;
      leafAt(mesh, {
        foot: top,
        yaw: yaw + k * 1.35,
        pitch: 0.2,
        length,
        width: length * 0.8,
        slot: i % 2 === 0 ? 'foliage_berry' : 'plant_green',
        kind: 'oval',
        column: i % 2,
      });
    }
  }
}

/**
 * A clump of wild flowers of one colour on thin stalks, standing over the grass. Returns its
 * tallest blossom's place, where a butterfly sits (M7-04).
 */
export function addFlowerClump({ mesh, ground, x, z, seed, rng }: Planted): Vec3 {
  mesh.plant('flower', seed, ground.heightAt(x, z), FLOWER_BEND);
  let tallest: Vec3 = [x, Number.NEGATIVE_INFINITY, z];
  const petals = PETALS[rng.int(PETALS.length)] ?? 'petal_white';
  const count = 4 + rng.int(6);
  for (let i = 0; i < count; i++) {
    const [px, pz] = [x + (rng.float() * 2 - 1) * 22, z + (rng.float() * 2 - 1) * 22];
    const foot: Vec3 = [px, ground.heightAt(px, pz), pz];
    const height = 22 + rng.float() * 30;
    const lean = rng.float() * TURN;
    const [dx, dz] = [Math.cos(lean) * height * 0.12, Math.sin(lean) * height * 0.12];
    const top: Vec3 = [px + dx, foot[1] + height, pz + dz];
    stalk(mesh, foot, top, 0.7, 'stalk', [-dx * 0.6, -dz * 0.6]);
    addBlossom(mesh, top, 5.5 + rng.float() * 3, petals, rng);
    if (top[1] > tallest[1]) tallest = top;
    for (let k = 0; k < 4; k++) {
      const length = 14 + rng.float() * 8;
      leafAt(mesh, {
        foot: [px, foot[1] + (k > 1 ? height * 0.35 : 0), pz],
        yaw: lean + k * 1.9,
        pitch: 0.9,
        length: k > 1 ? length * 0.6 : length,
        width: length * 0.22,
        droop: 0.55,
        slot: 'plant_green',
        kind: 'lance',
        column: k % 2,
      });
    }
  }
  return tallest;
}

/** Petals round a yellow eye, facing up and a little to one side. */
function addBlossom(
  mesh: PlantDraw,
  centre: Vec3,
  size: number,
  petals: SurfaceName,
  rng: Rng,
): void {
  const count = 5 + rng.int(3);
  const turn = rng.float() * TURN;
  for (let k = 0; k < count; k++) {
    leafAt(mesh, {
      foot: centre,
      yaw: turn + (k / count) * TURN,
      pitch: 0.45 + rng.float() * 0.2,
      length: size,
      width: (size * 4.4) / count,
      droop: 0.45,
      fold: 0.2,
      slot: petals,
      kind: 'petal',
      column: k % 2,
    });
  }
  lump(
    mesh,
    [centre[0], centre[1] + size * 0.12, centre[2]],
    [size * 0.24, size * 0.17, size * 0.24],
    'dandelion_deep',
    1,
  );
}
