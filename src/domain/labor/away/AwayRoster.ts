import type { NestDoors } from '../../nest/NestDoors';
import { trailKnowledge } from '../../projects/upgradeEffects';
import type { DepotStore } from '../../works/DepotStore';
import { type FoodItem, isMaterialKind } from '../../world/FoodItem';
import type { CrewPlan } from '../CrewPlan';
import type { DemandPlanner } from '../DemandPlanner';
import { keptIn } from '../dryWays';
import type { Job } from '../JobBoard';
import type { LaborAllocator } from '../LaborAllocator';
import { WORK_INDEX, WORK_KINDS, WORK_OF_JOB } from '../WorkKind';
import { type AwayStep, type Spot, WorkCounts } from './AwayStep';
import type { AwayTrips } from './AwayTrips';
import { reachAlong } from './awayTrails';

/** How the jobs are chosen (content/balance/labor.ts). */
export interface RosterBalance {
  /** Job choice: how much distance counts, and a gather mark's pull (M1-08). */
  readonly distanceScaleMm: number;
  readonly gatherBoost: number;
  /** How much longer the ants' ways are than the straight line (`AwayTrips`). */
  readonly detour: number;
}

/** The garden's places the jobs are about. */
export interface RosterPlaces {
  readonly entrance: Spot;
  /** The nest's ways out (M8-04); without them the entrance alone. */
  readonly doors?: Pick<NestDoors, 'awayMm'> | null;
  readonly plants: readonly Spot[];
  readonly midden: Spot | null;
  /** How much longer a way takes among ferns and moss than on plain litter (M7-04). */
  readonly areas?: { slowness(ax: number, az: number, bx: number, bz: number): number } | null;
}

/**
 * Who works where while the colony is away (M2-05, ADR-0037), as the allocator would send them:
 * of the `cap` workers outside, the split's scouts scout (M2-07f, ADR-0046); its quotas bound
 * each work; a job takes as many as its places keep busy (an ant holds its place going there
 * and working, not carrying home: `slots × trip ÷ hold`), the best scoring food first
 * (`demand ÷ (1 + distance)`, more in a gather mark or at a trail's end); gatherers and tenders
 * with nothing to do look round the nest (MS-04). The numbers are expected values, not whole ants.
 */
export class AwayRoster {
  readonly counts = new WorkCounts();
  /** Workers on each job of the board this step, by its place in `jobs.jobs`. */
  #perJob = new Float64Array(16);
  /** Workers a top-up gave each job: those whose food ran out early in the step. */
  #extra = new Float64Array(16);
  readonly #left = new Float64Array(WORK_KINDS.length);
  #order = new Int32Array(16);
  #score = new Float64Array(16);
  readonly #allocator: LaborAllocator;
  readonly #planner: DemandPlanner;
  readonly #trips: AwayTrips;
  readonly #balance: RosterBalance;
  readonly #places: RosterPlaces;
  readonly #depots: DepotStore | null;

  constructor(parts: {
    readonly allocator: LaborAllocator;
    readonly planner: DemandPlanner;
    readonly trips: AwayTrips;
    readonly balance: RosterBalance;
    readonly places: RosterPlaces;
    /** The depots in the garden (M8-03). */
    readonly depots?: DepotStore | null;
  }) {
    this.#allocator = parts.allocator;
    this.#planner = parts.planner;
    this.#trips = parts.trips;
    this.#balance = parts.balance;
    this.#places = parts.places;
    this.#depots = parts.depots ?? null;
  }

  /** Workers on job number `j` of the board. */
  onJob(j: number): number {
    return this.#perJob[j] ?? 0;
  }

  /** Workers a top-up gave job number `j` (`topUp`). */
  extraOn(j: number): number {
    return this.#extra[j] ?? 0;
  }

  /** How far a place lies from the nearest entrance (mm). */
  distance(spot: Spot): number {
    const { entrance, doors } = this.#places;
    if (doors) return doors.awayMm(spot.x, spot.z);
    return Math.hypot(spot.x - entrance.x, spot.z - entrance.z);
  }

  /**
   * How far a place is to walk, as plain ground: along the trail there, if the ants take one
   * (MS-06), the longer the more ferns and moss lie on the way (M7-04).
   */
  reach(spot: Spot, step: AwayStep): number {
    const { areas, entrance } = this.#places;
    const slow = areas?.slowness(entrance.x, entrance.z, spot.x, spot.z) ?? 1;
    // Claws that grip feel less of it (M5-04b).
    return this.#way(spot, step) * (1 + (slow - 1) * step.colony.projects.skills.rough);
  }

  #way(spot: Spot, step: AwayStep): number {
    const straight = this.distance(spot);
    const trail = step.trails?.takenTo(spot.x, spot.z, straight);
    if (!trail) return straight;
    return reachAlong(trail, spot, this.#balance.detour, trailKnowledge(step.colony.projects));
  }

  /** A hauler's trip for `item`: home with it, or to a depot near it (M8-03). */
  haulMs(item: FoodItem, step: AwayStep): number {
    const carry = this.#planner.carryOf(item.kind);
    const ring = this.#depots?.taking(item)?.ring;
    if (!ring) return this.#trips.haulMs(carry, this.reach(item, step), step.outdoorPace);
    const way = Math.hypot(ring.x - item.x, ring.z - item.z);
    return this.#trips.depotMs(carry, way, step.outdoorPace);
  }

  /** Food was carried home `trips` times from `spot`: the trail there grows stronger (MS-06). */
  tread(spot: Spot, step: AwayStep, trips: number): void {
    const trail = step.trails?.takenTo(spot.x, spot.z, this.distance(spot));
    trail?.tread(trips * trail.lengthMm);
  }

  /** Sends `cap` workers out to the board's jobs, as the crew plan lets them. */
  plan(step: AwayStep, cap: number, crew: CrewPlan): void {
    const counts = this.counts;
    // The step's every trip by the ants' skills now (M5-04b).
    this.#trips.skills = step.colony.projects.skills;
    counts.clear();
    const jobs = step.jobs.jobs;
    this.#fit(jobs.length);
    this.#perJob.fill(0);
    this.#extra.fill(0);
    if (cap <= 0) return;
    const scouts = Math.min(crew.scouts, cap);
    for (let k = 0; k < WORK_KINDS.length; k++) this.#left[k] = crew.work(k);
    let free = cap - scouts;
    const ranked = this.#byScore(step);
    for (let r = 0; r < ranked; r++) {
      const j = this.#order[r] ?? 0;
      const job = jobs[j];
      if (!job) continue;
      const k = WORK_INDEX[WORK_OF_JOB[job.kind]];
      const busy = Math.min(free, this.#left[k] ?? 0, this.#keepsBusy(job, step));
      if (!(busy > 0)) continue;
      this.#perJob[j] = busy;
      this.#left[k] = (this.#left[k] ?? 0) - busy;
      free -= busy;
      counts.set(job.kind, counts.of(job.kind) + busy);
    }
    // Gatherers and tenders with nothing to do look for their work round the nest (MS-04).
    const idle = (this.#left[WORK_INDEX.forage] ?? 0) + (this.#left[WORK_INDEX.tend] ?? 0);
    counts.scouts = scouts;
    counts.searchers = step.sheltering ? 0 : Math.min(free, idle);
  }

  /**
   * `spare` haulers' time freed when their food ran out early in the step: like the walking
   * ants, they go on to the next best food that has room for them.
   */
  topUp(step: AwayStep, spare: number): void {
    this.#extra.fill(0);
    const jobs = step.jobs.jobs;
    const ranked = this.#byScore(step);
    let left = spare;
    for (let r = 0; r < ranked && left > 0; r++) {
      const j = this.#order[r] ?? 0;
      const job = jobs[j];
      if (job?.kind !== 'haul') continue;
      const add = Math.min(left, this.#keepsBusy(job, step) - (this.#perJob[j] ?? 0));
      if (!(add > 0)) continue;
      this.#extra[j] = add;
      this.#perJob[j] = (this.#perJob[j] ?? 0) + add;
      left -= add;
    }
  }

  /**
   * Ranks the board's usable jobs into `#order`, best first: how much the colony wants each,
   * over its distance. Returns how many there are.
   */
  #byScore(step: AwayStep): number {
    const jobs = step.jobs.jobs;
    let n = 0;
    for (let j = 0; j < jobs.length; j++) {
      const job = jobs[j];
      const score = job ? this.#worth(job, step) : 0;
      if (!(score > 0)) continue;
      // Insertion: the board holds a few jobs.
      let at = n;
      while (at > 0 && (this.#score[at - 1] ?? 0) < score) {
        this.#score[at] = this.#score[at - 1] ?? 0;
        this.#order[at] = this.#order[at - 1] ?? 0;
        at--;
      }
      this.#score[at] = score;
      this.#order[at] = j;
      n++;
    }
    return n;
  }

  /** How much the colony wants `job` now, over its distance; 0: it cannot be done. */
  #worth(job: Job, step: AwayStep): number {
    // The diggers' job is in the nest (M3-03): posted only while there is a front to dig.
    if (job.kind === 'dig' || job.kind === 'build') return 1;
    const spot = this.#spotOf(job, step);
    if (!spot || step.marks?.covers('avoid', spot.x, spot.z)) return 0;
    if (keptIn(step, spot.x, spot.z)) return 0;
    const demand = this.#demand(job, step);
    if (!(demand > 0)) return 0;
    const { skills } = step.colony.projects;
    const gather = step.marks?.covers('gather', spot.x, spot.z) ? this.#balance.gatherBoost : 1;
    const pull = gather * (step.trails?.leadingTo(spot.x, spot.z)?.pull(skills.trailPull) ?? 1);
    return (demand * pull) / (1 + this.distance(spot) / this.#balance.distanceScaleMm);
  }

  /** How many ants the places on `job` keep busy: its places × trip ÷ the part held. */
  #keepsBusy(job: Job, step: AwayStep): number {
    // A digger holds its place the whole trip, as live (`AwayTrips.digMs`).
    if (job.kind === 'dig' || job.kind === 'build') return job.slots;
    const spot = this.#spotOf(job, step);
    if (!spot) return 0;
    const trips = this.#trips;
    const d = this.reach(spot, step);
    let tripMs = 0;
    if (job.kind === 'tendAphids') tripMs = trips.tendMs(d, step.outdoorPace);
    else if (job.kind === 'cleanNest') tripMs = trips.cleanMs(d, step.outdoorPace);
    else {
      const item = step.food.byId(job.target);
      if (!item) return 0;
      tripMs = this.haulMs(item, step);
    }
    return trips.holdMs > 0 ? (job.slots * tripMs) / trips.holdMs : 0;
  }

  #demand(job: Job, step: AwayStep): number {
    const allocator = this.#allocator;
    if (job.kind === 'tendAphids') return 1 + allocator.urgency(step.colony, 'sugar');
    if (job.kind === 'cleanNest') return 1 + allocator.dirtiness(step.colony);
    const item = step.food.byId(job.target);
    if (!item || item.spoiled || item.eaten) return 0;
    return allocator.demand(step.colony, item);
  }

  /** Where `job` takes its ants: its food, its plant, or the midden (digging has no place). */
  #spotOf(job: Job, step: AwayStep): Spot | null {
    if (job.kind === 'dig' || job.kind === 'build') return null;
    if (job.kind === 'tendAphids') {
      return step.aphids?.byPlant(job.target)?.known
        ? (this.#places.plants[job.target] ?? null)
        : null;
    }
    if (job.kind === 'cleanNest') return this.#places.midden;
    // A rare material is the squads' alone, and squads do no work while away (M5-05a).
    const item = step.food.byId(job.target);
    return item && isMaterialKind(item.kind) ? null : item;
  }

  #fit(jobs: number): void {
    if (jobs <= this.#perJob.length) return;
    const size = Math.max(jobs, this.#perJob.length * 2);
    this.#perJob = new Float64Array(size);
    this.#extra = new Float64Array(size);
    this.#order = new Int32Array(size);
    this.#score = new Float64Array(size);
  }
}
