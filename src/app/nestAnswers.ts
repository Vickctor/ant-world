import { ChamberAnswers } from '@application/queries/ChamberAnswers';
import { DiggingAnswers } from '@application/queries/DiggingAnswers';
import { MoundAnswers } from '@application/queries/MoundAnswers';
import { BROOD_BALANCE } from '@content/balance/brood';
import { COLONY_ROOM } from '@content/balance/colony';
import { MOULD_BALANCE } from '@content/balance/mould';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { roomFactor } from '@domain/projects/upgradeEffects';
import { ALWAYS_SUMMER } from '@domain/time/Season';
import { chamberMm3, hollowChambers } from '@domain/world/Zone';
import { sugarPlenty } from './assembleEconomy';
import { PELLET_MM3 } from './colonyLabor';
import type { ColonyWork } from './colonyWork';
import type { RestoredWorld } from './restoreWorld';
import { CHAMBER_SCALE, chamberTurns } from './zoneFollowers';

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
  const mm3PerAnt = COLONY_ROOM.restMm3PerAnt;
  return new ChamberAnswers({
    zones: world.zones,
    hollows: hollowChambers(world.blueprint),
    turns: chamberTurns(world),
    restRoom: (zone) => {
      const mm3 = chamberMm3(zone, CHAMBER_SCALE) * roomFactor(world.colony.projects);
      return Math.floor(mm3 / mm3PerAnt);
    },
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
