import { ENTRANCE_BALANCE } from '@content/balance/entrance';
import { PREY_BALANCE } from '@content/balance/prey';
import { WEATHER_BALANCE } from '@content/balance/weather';
import { SealSystem } from '@domain/entrance/SealSystem';
import { REGION_SURFACE } from '@domain/world/Region';
import type { ColonyWork } from './colonyLabor';

/** The nest entrance's rule (MS-07): it waits for the workers still in the garden. */
export function sealSystem(work: ColonyWork): SealSystem {
  return new SealSystem({
    times: ENTRANCE_BALANCE,
    hourMs: WEATHER_BALANCE.slotMs,
    awayStepMs: PREY_BALANCE.awayStepMs,
    outside() {
      const { agents, moves } = work.labor;
      let out = 0;
      for (let i = 0; i < agents.count; i++) {
        if (moves.region[i] === REGION_SURFACE && agents.ants[i]?.caste === 'worker') out++;
      }
      return out;
    },
  });
}
