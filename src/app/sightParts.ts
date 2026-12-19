import { AWAY_BALANCE } from '@content/balance/away';
import { LABOR_BALANCE } from '@content/balance/labor';
import { PREY_BALANCE } from '@content/balance/prey';
import { ColonyAntsNear } from '@domain/prey/AntsNear';
import { SightSystem } from '@domain/world/SightSystem';
import type { ColonyWork } from './colonyLabor';
import type { RestoredWorld } from './restoreWorld';

/** Follows what the colony's ants see of the garden (MS-04). */
export function sightSystem(world: RestoredWorld, work: ColonyWork): SightSystem {
  return new SightSystem({
    balance: {
      ...AWAY_BALANCE.find,
      nearMm: LABOR_BALANCE.scout.nearMm,
      awayStepMs: PREY_BALANCE.awayStepMs,
    },
    entrance: world.ground.blueprint.entrance,
    ants: new ColonyAntsNear(work.labor, work.far?.region ?? -1),
    away: work.away.labor.roster.counts,
  });
}
