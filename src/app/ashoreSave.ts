import { FOOD_BALANCE } from '@content/balance/food';
import { NAVIGATION } from '@content/balance/navigation';
import type { SavedDirectives, SaveGame } from '@domain/sim/SaveGame';
import type { GardenGround } from '@domain/world/GardenGround';
import { ashore, inWater } from '@domain/world/Pools';
import { REGION_SURFACE } from '@domain/world/Region';

/** Clear of the water by this much (mm), a cell and an ant's half width: always walkable. */
const CELL_ROOM_MM = NAVIGATION.surfaceCellMm + NAVIGATION.antClearanceMm;

interface Spot {
  readonly x: number;
  readonly z: number;
}
/** An ant, an insect or a body: where it lies on the grid, and its body's place. */
interface Placed {
  readonly region: number;
  readonly cell: number;
  readonly pose: readonly number[];
}

/**
 * A save from before the garden had standing water (M9-01e, ADR-0125): whatever would lie in
 * it now is put on the nearest shore. The same save when nothing would.
 */
export function ashoreSave(save: SaveGame, ground: GardenGround): SaveGame {
  const { water } = ground;
  if (water.length === 0) return save;
  const cells = Math.round((ground.halfMm * 2) / NAVIGATION.surfaceCellMm);
  const cellAt = ({ x, z }: Spot): number => {
    const at = (v: number) => Math.floor((v + ground.halfMm) / NAVIGATION.surfaceCellMm);
    return at(x) + at(z) * cells;
  };
  const dry = <T extends Spot>(thing: T): T => {
    if (!inWater(water, thing.x, thing.z)) return thing;
    return { ...thing, ...ashore(water, thing.x, thing.z, FOOD_BALANCE.placement.clearanceMm) };
  };
  const landed = <T extends Placed>(body: T): T => {
    const [x = 0, , z = 0] = body.pose;
    if (body.region !== REGION_SURFACE) return body;
    if (!inWater(water, x, z, NAVIGATION.antClearanceMm)) return body;
    const to = ashore(water, x, z, CELL_ROOM_MM);
    const pose = [to.x, ground.heightAt(to.x, to.z), to.z, ...body.pose.slice(3)];
    return { ...body, cell: cellAt(to), pose };
  };
  const { world } = save;
  const walking = <T extends Placed>(body: T): T => {
    const on = landed(body);
    return on === body ? body : { ...on, target: -1 };
  };
  return {
    ...save,
    directives: save.directives && dryDirectives(save.directives, dry),
    world: {
      ...world,
      food: world.food && { ...world.food, items: world.food.items.map(dry) },
      marks: world.marks && { ...world.marks, marks: world.marks.marks.map(dry) },
      labor: world.labor && { ...world.labor, ants: world.labor.ants.map(walking) },
      prey: world.prey && { ...world.prey, items: world.prey.items.map(walking) },
      colony: world.colony && { ...world.colony, corpses: world.colony.corpses.map(landed) },
    },
  };
}

/** The squads' places, the guard posts and the trails' lines. */
function dryDirectives(
  directives: SavedDirectives,
  dry: <T extends Spot>(thing: T) => T,
): SavedDirectives {
  const { squads, trails, guard } = directives;
  return {
    ...directives,
    squads: squads.map(dry),
    trails: trails.map((trail) => {
      const points = [...trail.points];
      for (let k = 0; k + 1 < points.length; k += 2) {
        const { x, z } = dry({ x: points[k] ?? 0, z: points[k + 1] ?? 0 });
        points[k] = x;
        points[k + 1] = z;
      }
      return { ...trail, points };
    }),
    guard: {
      ...guard,
      posts: guard.posts.map((post) => ({ ...dry(post), watch: dry(post.watch) })),
    },
  };
}
