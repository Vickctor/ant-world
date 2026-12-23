import type { Colony } from '@domain/colony/Colony';
import {
  TASK_CLEAN,
  TASK_DIG,
  TASK_GUARD,
  TASK_HAUL,
  TASK_NURSE,
  TASK_SCOUT,
  TASK_SEARCH,
  TASK_TEND,
} from '@domain/labor/AntAgents';
import type { ColonyLabor } from '@domain/labor/ColonyLabor';
import { JOB_KINDS, type JobKind } from '@domain/labor/WorkKind';
import type { AphidColonies } from '@domain/world/AphidColony';
import { BARN_PLANT, barnShare } from '@domain/world/aphidBarn';
import type { SurfaceFood } from '@domain/world/SurfaceFood';
import type { AphidsInfo, BarnInfo, LaborInfo, TripInfo } from '../SimulationPort';

/** A plant the port knows no seats of. */
const NO_SEATS = new Float32Array(0);

/** The colony's work now: who does what, the jobs and the trip times (M1-06). */
export function laborInfo(labor: ColonyLabor, food: SurfaceFood | null): LaborInfo {
  const { agents, jobs, trips } = labor;
  let carrying = 0;
  let workers = 0;
  for (let i = 0; i < agents.count; i++) {
    if (agents.carriedMg(i) > 0) carrying++;
    if (agents.caste(i) === 'worker') workers++;
  }
  const tripInfo = {} as Record<JobKind, TripInfo>;
  for (const kind of JOB_KINDS) {
    tripInfo[kind] = { count: trips.trips(kind), meanMs: trips.meanTripMs(kind) };
  }
  return {
    scouts: agents.countTask(TASK_SCOUT),
    searchers: agents.countTask(TASK_SEARCH),
    haulers: agents.countTask(TASK_HAUL),
    tenders: agents.countTask(TASK_TEND),
    cleaners: agents.countTask(TASK_CLEAN),
    diggers: agents.countTask(TASK_DIG),
    guards: agents.countTask(TASK_GUARD),
    carrying,
    workers,
    nurses: agents.countTask(TASK_NURSE),
    jobs: jobs.jobs.map((job) => ({
      id: job.id,
      kind: job.kind,
      food:
        job.kind === 'haul'
          ? (food?.byId(job.target)?.kind ?? null)
          : job.kind === 'tendAphids'
            ? 'honeydew'
            : null,
      slots: job.slots,
      taken: job.taken,
    })),
    trips: tripInfo,
  };
}

/** The shell of soil round the first plant's aphids, once the ants build it (M3-02b). */
export function barnInfo(colony: Colony | null, lumps: Float32Array): BarnInfo | null {
  const share = barnShare(colony?.projects ?? null, BARN_PLANT);
  return share > 0 ? { share, lumps } : null;
}

/** What is in sight of the plants (M5-02b): its version, and whether a plant's aphids are. */
export interface AphidSight {
  readonly version: number;
  readonly seen: (plant: number, seats: Float32Array) => boolean;
}

const ALL_SEEN: AphidSight = { version: 0, seen: () => true };

/** The aphids on the garden's plants, with where they sit (M1-07). */
export function aphidsInfo(
  aphids: AphidColonies,
  seats: readonly Float32Array[],
  barn: BarnInfo | null = null,
  sight: AphidSight = ALL_SEEN,
): AphidsInfo {
  return {
    barn,
    version: aphids.version + sight.version,
    colonies: aphids.colonies.map((colony) => ({
      plant: colony.plant,
      count: colony.shown,
      eggs: Math.round(colony.eggs),
      stored: Math.round(colony.stored),
      honeydewMg: colony.honeydewMg,
      known: colony.known,
      seen: sight.seen(colony.plant, seats[colony.plant] ?? NO_SEATS),
      seats: seats[colony.plant] ?? NO_SEATS,
    })),
  };
}
