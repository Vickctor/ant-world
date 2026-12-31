import { logCircles } from '@domain/world/ForestLayout';
import type { GardenGround } from '@domain/world/GardenGround';
import { copyHash } from '@view3d/assets/bakeCopies';

/** A place one of the forest's small animals keeps to (M7-04): a blossom, or a damp spot (mm). */
export interface Home {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Its plant's seed: who lives here, and what it looks like. */
  readonly seed: number;
}

/** The homes of a piece of the forest, collected as its undergrowth is drawn. */
export interface Homes {
  /** The flower clumps' tallest blossoms. */
  readonly flowers: Home[];
  /** Moss and mushrooms, on the ground. */
  readonly damp: Home[];
  /** The ground along the fallen logs (MV-03). */
  readonly wood: Home[];
  /** The pools' middles. */
  readonly water: Home[];
  /** Bare or grassy ground with nothing in the way. */
  readonly open: Home[];
  /** Over some of that, free air. */
  readonly air: Home[];
}

export const noHomes = (): Homes => ({
  flowers: [],
  damp: [],
  wood: [],
  water: [],
  open: [],
  air: [],
});

/** The open places tried in the 2 m forest, and how much room each needs (mm). */
const TRIES = 60;
const ROOM_MM = 26;
/** Every so manieth of them has the free air too. */
const AIRY = 4;
/** Two dragonflies to a pool. */
const PER_POOL = 2;

/**
 * The places of the 2 m forest that no drawn plant marks (MV-03): along its logs, at its pools
 * and on its open ground, always the same ones, into `homes`.
 */
export function addGroundHomes(ground: GardenGround, homes: Homes): void {
  const { halfMm, forest, obstacles, blueprint } = ground;
  const at = (x: number, z: number, seed: number): Home => ({
    ...{ x, z, seed },
    y: ground.heightAt(x, z),
  });
  for (const log of forest?.logs ?? []) {
    logCircles(log, halfMm).forEach(({ x, z, radius }, k) => {
      // By turns on the one side and the other, clear of the wood.
      const side = (k % 2 === 0 ? 1 : -1) * (radius + 12);
      const [sx, sz] = [x - Math.sin(log.yaw) * side, z + Math.cos(log.yaw) * side];
      if (k % 3 === 0) homes.wood.push(at(sx, sz, log.seed + k * 101));
    });
  }
  (blueprint.pools ?? []).forEach(({ x, z, levelMm }, k) => {
    for (let n = 0; n < PER_POOL; n++) {
      homes.water.push({ x, y: levelMm, z, seed: 977 * (k + 1) + n * 61 });
    }
  });
  if (!forest) return;
  for (let k = 0; k < TRIES; k++) {
    const x = (copyHash(k, 71) * 2 - 1) * halfMm * 0.9;
    const z = (copyHash(k, 72) * 2 - 1) * halfMm * 0.9;
    const taken = obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.radius + ROOM_MM);
    if (taken) continue;
    const home = at(x, z, k * 331 + 17);
    homes.open.push(home);
    if (k % AIRY === 0) homes.air.push(home);
  }
}
