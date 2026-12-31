import { ANTLION_PIT } from '@content/balance/ambush';
import { CLEARING_DETAIL } from '@content/clearingDetail';
import type { GardenGround } from '@domain/world/GardenGround';
import type { GroundObstacle } from '@domain/world/SurfaceNav';

/** A pit is dug in soil with less than this of lawn, mound or mud on it: no tuft grows in it. */
const LOOSE = { lawn: 0.06, mound: 0.04, bank: 0.02 } as const;
/** So much free ground round its rim (mm). */
const ROOM_MM = 6;
/** The roots and the fallen leaves round a tree and a bush reach so far beyond it (mm). */
const LITTER_MM = { trunk: 90, bush: 25 } as const;
/** A fallen leaf of the garden's own, from its middle (mm). */
const LEAF_MM = 26;
/** A root is taken as circles this far apart along it (mm). */
const ROOT_STEP_MM = 18;

/** Half a sitting toad's width, and a little. */
const TOAD_ROOM_MM = 36;

/** The rim's four sides. */
const RIM = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** Whether the soil at a place is bare, dry and loose, with room for an antlion's pit (MV-04). */
export function looseSoil(ground: GardenGround): (x: number, z: number) => boolean {
  const room = ANTLION_PIT.radiusMm + ROOM_MM;
  const covered = coveredSpots(ground);
  return (x, z) => {
    if (Math.max(Math.abs(x), Math.abs(z)) > ground.halfMm - room) return false;
    if (ground.mound(x, z) > LOOSE.mound) return false;
    if (RIM.some(([ox, oz]) => ground.lawn(x + ox * room, z + oz * room) > LOOSE.lawn))
      return false;
    if (ground.bank(x, z) > LOOSE.bank) return false;
    return covered.every((o) => Math.hypot(o.x - x, o.z - z) > o.radius + room);
  };
}

/** Whether a toad has room to sit at a place (MV-05): on dry ground, clear of all that stands there. */
export function sittingRoom(ground: GardenGround): (x: number, z: number) => boolean {
  const { obstacles, halfMm } = ground;
  return (x, z) => {
    if (Math.max(Math.abs(x), Math.abs(z)) > halfMm - TOAD_ROOM_MM) return false;
    if (ground.mound(x, z) > LOOSE.mound) return false;
    return obstacles.every((o) => Math.hypot(o.x - x, o.z - z) > o.radius + TOAD_ROOM_MM);
  };
}

/** What lies or stands on the ground, as circles: a pit under a leaf or a root is not seen. */
function coveredSpots({ obstacles, blueprint, forest }: GardenGround): GroundObstacle[] {
  const spots = [...obstacles];
  const add = (
    things: readonly { readonly x: number; readonly z: number; readonly radiusMm: number }[],
    beyondMm: number,
  ) => {
    for (const { x, z, radiusMm } of things) spots.push({ x, z, radius: radiusMm + beyondMm });
  };
  for (const { x, z, scale } of blueprint.leaves) spots.push({ x, z, radius: LEAF_MM * scale });
  if (!forest) return spots;
  add(forest.trunks, LITTER_MM.trunk);
  add(forest.bushes, LITTER_MM.bush);
  for (const things of [forest.flowerClumps, forest.ferns, forest.moss, forest.mushrooms]) {
    add(things, 0);
  }
  for (const { x, z, yaw, lengthMm, radiusMm } of CLEARING_DETAIL.roots) {
    for (let along = 0; along <= lengthMm; along += ROOT_STEP_MM) {
      const [rx, rz] = [x + Math.cos(yaw) * along, z + Math.sin(yaw) * along];
      // It winds: the further along, the further aside it may lie.
      spots.push({ x: rx, z: rz, radius: radiusMm + 4 + along * 0.15 });
    }
  }
  return spots;
}
