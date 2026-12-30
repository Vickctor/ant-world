import { ChamberAnswers } from '@application/queries/ChamberAnswers';
import { DiggingAnswers } from '@application/queries/DiggingAnswers';
import { MoundAnswers } from '@application/queries/MoundAnswers';
import { BROOD_BALANCE } from '@content/balance/brood';
import { MOULD_BALANCE } from '@content/balance/mould';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { depthToY } from '@domain/soil/NestBlueprint';
import { ALWAYS_SUMMER } from '@domain/time/Season';
import { sugarPlenty } from './assembleEconomy';
import { PELLET_MM3 } from './colonyLabor';
import type { ColonyWork } from './colonyWork';
import type { RestoredWorld } from './restoreWorld';
/** What the port answers about the nest itself: its digging, its chambers and its mound. */
export function nestAnswers(world: RestoredWorld, work: ColonyWork) {
  return {
    digging: diggingAnswers(world, work),
    chambers: chamberAnswers(world),
    mound: new MoundAnswers(world.mound),
  };
}

/** The player's marked digging, for the panel and the slice's outlines (M3-01). */
function diggingAnswers(world: RestoredWorld, work: ColonyWork): DiggingAnswers {
  return new DiggingAnswers({
    digging: world.digging,
    plan: work.dig,
    grid: world.nest,
    depthVoxels: NEST_SLICE.chamberDepthVoxels,
    pelletMm3: PELLET_MM3,
  });
}

/** The nest's chambers and their room, for their cards (M3-02c). */
function chamberAnswers(world: RestoredWorld): ChamberAnswers {
  const { blueprint } = world;
  const resting = blueprint.chambers.filter((chamber) => chamber.purpose === null);
  return new ChamberAnswers({
    zones: world.zones,
    resting: resting.map(({ centre, radii }) => ({
      x: centre[0],
      y: depthToY(blueprint, centre[1]),
      radiusX: radii[0],
      radiusY: radii[1],
    })),
    ...world.rooms,
    fillingFrom: BROOD_BALANCE.room.crowdedFrom,
    topVoxel: NEST_SLICE.depthVoxels - 1,
    voxelMm: NEST_SLICE.voxelMm,
    soil: world.state.season ?? ALWAYS_SUMMER,
    clock: world.state.clock,
    mould: MOULD_BALANCE,
    plenty: sugarPlenty(world),
  });
}
