import { ENTRANCE_BALANCE } from '@content/balance/entrance';
import { PREY_BALANCE } from '@content/balance/prey';
import { WEATHER_BALANCE } from '@content/balance/weather';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { AutoSealSystem } from '@domain/entrance/AutoSealSystem';
import { EntranceWatch } from '@domain/entrance/EntranceWatch';
import { RescueDepth } from '@domain/entrance/RescueDepth';
import { RescueSystem } from '@domain/entrance/RescueSystem';
import { SealSystem } from '@domain/entrance/SealSystem';
import type { PreyMotion } from '@domain/prey/PreyMotion';
import type { SimSystem } from '@domain/sim/SimSystem';
import { REGION_SURFACE } from '@domain/world/Region';
import type { ColonyWork } from './colonyWork';
import type { RestoredWorld } from './restoreWorld';

/** How deep the rain running in reaches, for the rescue of the young (MS-07b). */
export function rescueDepth(): RescueDepth {
  const { reachVoxels, burst } = ENTRANCE_BALANCE.inflow;
  return new RescueDepth(NEST_SLICE.depthVoxels, reachVoxels, burst.reachVoxels);
}

/**
 * The nest entrance's rules, in their order: the self-closing upgrade (MS-07b) decides first,
 * then the entrance moves on (MS-07), then a rescue of the young may end (MS-07b).
 */
export function entranceSystems(
  world: RestoredWorld,
  work: ColonyWork,
  motion: PreyMotion,
): readonly SimSystem[] {
  const hourMs = WEATHER_BALANCE.slotMs;
  const watch = new EntranceWatch({
    chain: world.chain,
    awayMm: (x, z) => world.works.doors.awayMm(x, z),
    spiderNearMm: ENTRANCE_BALANCE.auto.spiderNearMm,
    gone: (prey, now) => motion.gone(prey, now),
  });
  const autoSeal = new AutoSealSystem({
    watch,
    depth: rescueDepth(),
    autoOpenMs: ENTRANCE_BALANCE.autoOpenMs,
    hourMs,
    awayStepMs: PREY_BALANCE.awayStepMs,
  });
  const rescue = new RescueSystem({ watch, times: ENTRANCE_BALANCE, hourMs });
  return [autoSeal, sealSystem(work), rescue];
}

/** The nest entrance's rule (MS-07): it waits for the workers still in the garden. */
function sealSystem(work: ColonyWork): SealSystem {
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
