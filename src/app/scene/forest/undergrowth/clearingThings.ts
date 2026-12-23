import { CLEARING_DETAIL } from '@content/clearingDetail';
import type { Rng } from '@domain/core/Rng';
import { SeededRng } from '@domain/core/SeededRng';
import type { GardenGround } from '@domain/world/GardenGround';
import type { PropGround } from '../groundProps';
import {
  addBark,
  addClover,
  addPebble,
  addPlantain,
  addRoot,
  addRush,
  addShoot,
  addTwig,
} from './groundThings';
import type { PlantMesh } from './PlantMesh';
import { addMoss, type Planted } from './shapes';

/** Tries for a free place before a thing is left out. */
const TRIES = 30;
/** The herbs grow where the lawn covers this much of the ground at the most. */
const HERB_LAWN = 0.8;

/** What a kind of thing asks of its place. */
interface Place {
  /** Its reach: clear of stones and plants by so much (mm). */
  readonly reachMm: number;
  /** May it lie in the nest's yard, or in the gully? */
  readonly yard?: boolean;
  readonly gully?: boolean;
}

/**
 * Draws the clearing's small things (M9-01d) into `mesh`: herbs, seedlings, twigs, bark, roots
 * and stones, the same in every game.
 */
export function addClearingThings(mesh: PlantMesh, props: PropGround, ground: GardenGround): void {
  const { counts, seed, roots, gravel } = CLEARING_DETAIL;
  const rng = new SeededRng(seed);
  const planted = (x: number, z: number): Planted => {
    const own = rng.int(0x7fffffff);
    return { mesh, ground: props, x, z, seed: own, rng: new SeededRng(own) };
  };
  const many = (count: number, place: Place, add: (thing: Planted) => void): void => {
    for (let k = 0; k < count; k++) {
      const spot = freeSpot(ground, place, rng);
      if (spot) add(planted(spot[0], spot[1]));
    }
  };
  many(counts.plantain, { reachMm: 16 }, addPlantain);
  many(counts.clover, { reachMm: 14 }, addClover);
  many(counts.shoot, { reachMm: 3, gully: true }, addShoot);
  many(counts.twig, { reachMm: 5, gully: true }, addTwig);
  many(counts.bark, { reachMm: 4, yard: true, gully: true }, addBark);
  many(counts.pebble, { reachMm: 1, yard: true, gully: true }, (thing) =>
    addPebble(thing, pebbleMm(rng)),
  );
  for (const { x, z, yaw, lengthMm, radiusMm } of roots) {
    addRoot(planted(x, z), yaw, lengthMm, radiusMm);
  }
  for (const { x, z, radiusMm, stones } of gravel) {
    strew(ground, stones, x, z, 0, radiusMm, rng, (px, pz) =>
      addPebble(planted(px, pz), pebbleMm(rng)),
    );
  }
  const { bank } = CLEARING_DETAIL;
  const onBank = (count: number, reachMm: number, add: (thing: Planted) => void): void => {
    for (let k = 0; k < count; k++) {
      const spot = bankSpot(ground, reachMm, rng);
      if (spot) add(planted(spot[0], spot[1]));
    }
  };
  onBank(bank.rushes, 3, addRush);
  onBank(bank.moss, 5, (thing) => addMoss(thing, bank.mossShare));
  onBank(bank.pebbles, 0, (thing) => addPebble(thing, pebbleMm(rng) * 1.2));
  const { perStone, radii } = CLEARING_DETAIL.chips;
  for (const stone of ground.blueprint.stones) {
    strew(
      ground,
      perStone,
      stone.x,
      stone.z,
      stone.radiusMm,
      stone.radiusMm * radii,
      rng,
      (px, pz) => addPebble(planted(px, pz), pebbleMm(rng) * 1.3),
    );
  }
}

/** Many small stones and a few big ones (mm). */
function pebbleMm(rng: Rng): number {
  return 0.7 + 3.4 * rng.float() ** 3;
}

/** Calls `put` at `count` places round (x, z), from `fromMm` to `toMm`, thickest inside. */
function strew(
  ground: GardenGround,
  count: number,
  x: number,
  z: number,
  fromMm: number,
  toMm: number,
  rng: Rng,
  put: (x: number, z: number) => void,
): void {
  for (let k = 0; k < count; k++) {
    const angle = rng.float() * Math.PI * 2;
    const far = fromMm + (toMm - fromMm) * rng.float() ** 1.2;
    const [px, pz] = [x + Math.cos(angle) * far, z + Math.sin(angle) * far];
    if (isClear(ground, px, pz, 0)) put(px, pz);
  }
}

function freeSpot(ground: GardenGround, place: Place, rng: Rng): readonly [number, number] | null {
  const half = (ground.blueprint.forest?.patchMm ?? ground.halfMm * 2) / 2;
  for (let k = 0; k < TRIES; k++) {
    const x = (rng.float() * 2 - 1) * half;
    const z = (rng.float() * 2 - 1) * half;
    if (ground.inForest(x, z) || ground.lawn(x, z) > HERB_LAWN) continue;
    if (!place.gully && ground.gully(x, z) > 0.05) continue;
    if (!place.yard && inYard(ground, x, z)) continue;
    if (isClear(ground, x, z, place.reachMm)) return [x, z];
  }
  return null;
}

/** A place on the pool's bank, on dry ground. */
function bankSpot(
  ground: GardenGround,
  reachMm: number,
  rng: Rng,
): readonly [number, number] | null {
  const { from, to } = CLEARING_DETAIL.bank;
  for (const pool of ground.blueprint.pools ?? []) {
    for (let k = 0; k < TRIES; k++) {
      const x = pool.x + (rng.float() * 2 - 1) * pool.radiusMm * 1.3;
      const z = pool.z + (rng.float() * 2 - 1) * pool.radiusMm * 1.3;
      const near = ground.bank(x, z);
      if (near >= from && near <= to && isClear(ground, x, z, reachMm)) return [x, z];
    }
  }
  return null;
}

function inYard(ground: GardenGround, x: number, z: number): boolean {
  const { entrance } = ground.blueprint;
  return Math.hypot(x - entrance.x, z - entrance.z) < CLEARING_DETAIL.yardMm;
}

/** Whether a thing reaching `reachMm` round (x, z) misses the mound, the midden and the obstacles. */
function isClear(ground: GardenGround, x: number, z: number, reachMm: number): boolean {
  const { entrance: e, midden } = ground.blueprint;
  const room = reachMm + CLEARING_DETAIL.clearMm;
  if (Math.hypot(x - e.x, z - e.z) < e.moundRadiusMm + e.moundWidthMm + room) return false;
  if (Math.hypot(x - midden.x, z - midden.z) < midden.radiusMm + room) return false;
  return ground.obstacles.every((o) => Math.hypot(x - o.x, z - o.z) >= o.radius + reachMm);
}
