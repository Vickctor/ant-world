import type { Simulation } from '@domain/sim/Simulation';
import { isShown } from '@domain/world/GardenSight';
import { type EntranceInfo, entranceInfo } from './entranceInfo';
import { type PreyInfo, preyInfo } from './preyInfo';
import type { Query } from './SimulationPort';

/** A hungry bird that flies over the clearing, or hunts on it (MV-02). */
export interface BirdDanger {
  readonly id: number;
  readonly landed: boolean;
}

/** The player's alarm and the spider it is for (MS-11). */
export interface AlarmInfo {
  /** How long the alarm lasts yet (garden ms); null: there is none. */
  readonly leftMs: number | null;
  /**
   * The spider in the garden, the ants it has caught or frightened, and whether a squad has
   * driven it off: it only runs out now. Null: none is about.
   */
  readonly spider: {
    readonly id: number;
    readonly caught: number;
    readonly fleeing: boolean;
  } | null;
  /** The hungry bird about (MV-02): its visit, and whether it has landed. Null: none is. */
  readonly bird: BirdDanger | null;
}

/** The insect asked about, the alarm and the spider it is for, or the nest entrance (MS-07). */
export function gardenGuest(
  query: Extract<Query, { type: 'Prey' | 'Alarm' | 'Entrance' }>,
  sim: Simulation,
  leaveAheadMs: number,
  bird: BirdDanger | null,
): PreyInfo | AlarmInfo | EntranceInfo | null {
  if (query.type === 'Alarm') return alarmInfo(sim, bird);
  if (query.type === 'Entrance') return entranceInfo(sim);
  const { prey, sight, clock } = sim;
  const asked = prey?.byId(query.id);
  if (!asked || !isShown(sight, asked, clock.worldMs)) return null;
  return preyInfo(sim.prey, query.id, sim.clock, leaveAheadMs);
}

/** Null without a colony. */
function alarmInfo(
  { temporary, prey, clock }: Simulation,
  bird: BirdDanger | null,
): AlarmInfo | null {
  if (!temporary) return null;
  const until = temporary.alarmUntil;
  const spider = prey?.items.find(({ kind }) => kind === 'spider');
  return {
    leftMs: until === null ? null : Math.max(0, until - clock.worldMs),
    spider: spider ? { id: spider.id, caught: spider.meals, fleeing: spider.bolting } : null,
    bird,
  };
}
