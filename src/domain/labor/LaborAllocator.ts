import type { Colony } from '../colony/Colony';
import type { NeedsEvaluator } from '../colony/NeedsEvaluator';
import type { Resource } from '../colony/Stores';
import { MS_PER_DAY } from '../core/units';
import type { SpeciesProfile } from '../species/SpeciesProfile';
import type { AphidColonies } from '../world/AphidColony';
import type { FoodItem } from '../world/FoodItem';
import type { MarkRegistry } from '../world/MarkRegistry';
import type { SurfaceFood } from '../world/SurfaceFood';
import type { AntAgents } from './AntAgents';
import { TASK_CLEAN, TASK_HAUL, TASK_SCOUT, TASK_TEND } from './AntAgents';
import type { Job, JobBoard } from './JobBoard';
import { WORK_INDEX, WORK_KINDS, WORK_OF_JOB, type WorkKind } from './WorkKind';
import type { WorkShares } from './WorkShares';

/** How many of the colony's workers go out, and how a job is weighed (content/balance/labor.ts). */
export interface AllocationBalance {
  readonly outside: {
    readonly baseShare: number;
    readonly maxShare: number;
    readonly foundFloor: number;
  };
  readonly scoutShare: number;
  readonly distanceScaleMm: number;
  readonly nestDistanceMm: number;
  /** A job inside a gather mark scores this many times higher (M1-08). */
  readonly gatherBoost: number;
}

/** What an idle ant should do next. */
export const CHOICE_NEST = 0;
export const CHOICE_SCOUT = 1;
export const CHOICE_JOB = 2;
export type Choice = typeof CHOICE_NEST | typeof CHOICE_SCOUT | typeof CHOICE_JOB;

/** Where an ant is, for the distance to a job: on the surface (mm), or in the nest. */
export interface AntWhereabouts {
  readonly outside: boolean;
  readonly x: number;
  readonly z: number;
}

/**
 * What the jobs are about: the garden's food and the plants' aphids; and the player's
 * directives (M1-08), where there are any.
 */
export interface LaborWorld {
  readonly food: SurfaceFood;
  readonly aphids: AphidColonies | null;
  /** How the outside work is split; without it every work may take any place outside. */
  readonly shares?: WorkShares | null;
  /** The garden's marks: no job inside an avoid mark, a gather mark's jobs come first. */
  readonly marks?: MarkRegistry | null;
  /**
   * The weather keeps the ants in (rain, M1-09), or the midday rest (M1-12): nobody goes out,
   * nobody goes again.
   */
  readonly sheltering?: boolean;
  /** Share of the outside workers that go out now (M1-12): fewer at night; 1 without it. */
  readonly outsideShare?: number;
}

/** Where a garden plant stands (mm). */
export interface PlantPlace {
  readonly x: number;
  readonly z: number;
}

/**
 * Who does which work (docs/ARCHITECTURE.md "NPC-hangyák"). The oldest workers go out, as
 * many as the colony needs: a quarter normally, up to half when food is known and the stores
 * run low. Of those, one always scouts; an idle one takes the job with the best score,
 * `demand × affinity(age) ÷ (1 + distance)`, while it has free places: hauling food home,
 * tending a plant's aphids (honeydew answers the sugar meter only), or carrying the nest's
 * waste out to the midden (M1-10; the dirtier the nest, the more it is wanted). Without one
 * it scouts, while too few do; otherwise it stays in.
 *
 * The player's directives (M1-08, ADR-0026) bound this: of the workers outside, each work
 * takes at most its share (a work at 0% is not done at all); a job inside an avoid mark is
 * not taken, and one inside a gather mark scores `gatherBoost` times higher. Scouting finds
 * both food and aphids, so it is no work of its own and has no share.
 *
 * Everything is worked out from the model when an ant asks, so a loaded game decides exactly
 * as one that never stopped. Asked a few times a second; allocates nothing.
 */
export class LaborAllocator {
  readonly #species: SpeciesProfile;
  readonly #needs: NeedsEvaluator;
  readonly #balance: AllocationBalance;
  readonly #entrance: { readonly x: number; readonly z: number };
  readonly #plants: readonly PlantPlace[];
  readonly #midden: PlantPlace | null;
  /** Per work kind: the workers outside the shares allow, and those doing it now. */
  readonly #quota = new Int32Array(WORK_KINDS.length);
  readonly #out = new Int32Array(WORK_KINDS.length);
  #scouts = 0;
  #chosen: Job | null = null;

  constructor(
    species: SpeciesProfile,
    needs: NeedsEvaluator,
    balance: AllocationBalance,
    entrance: { readonly x: number; readonly z: number },
    plants: readonly PlantPlace[] = [],
    midden: PlantPlace | null = null,
  ) {
    this.#species = species;
    this.#needs = needs;
    this.#balance = balance;
    this.#entrance = entrance;
    this.#plants = plants;
    this.#midden = midden;
  }

  /** The job the last CHOICE_JOB claimed a place on. */
  get chosen(): Job | null {
    return this.#chosen;
  }

  /** How empty a store's meter is, 0 (full) … 1 (empty). */
  urgency(colony: Colony, kind: Resource): number {
    return 1 - this.#needs.levelOf(colony, kind) / 100;
  }

  /** How dirty the nest is, 0 (clean) … 1 (the cleanliness meter empty; M1-10). */
  dirtiness(colony: Colony): number {
    return 1 - this.#needs.cleanlinessOf(colony) / 100;
  }

  /** How many workers may work outside now; `share` of them at night (M1-12). */
  outsideCap(colony: Colony, jobs: JobBoard, share = 1): number {
    const workers = colony.population.countBy('worker');
    if (workers === 0) return 0;
    const { baseShare, maxShare, foundFloor } = this.#balance.outside;
    let push = 0;
    if (jobs.jobs.length > 0) {
      const need = Math.max(
        this.urgency(colony, 'sugar'),
        this.urgency(colony, 'protein'),
        this.urgency(colony, 'water'),
        this.dirtiness(colony),
      );
      push = Math.max(foundFloor, need);
    }
    const out = baseShare + (maxShare - baseShare) * push;
    return Math.max(1, Math.round(workers * out * share));
  }

  /**
   * How many scouts the colony keeps out of `cap` workers outside: all of them while there
   * is no job its shares let it do.
   */
  scoutsWanted(cap: number, jobs: JobBoard, shares: WorkShares | null = null): number {
    if (!this.#anyWork(jobs, shares)) return cap;
    return Math.max(1, Math.round(cap * this.#balance.scoutShare));
  }

  /**
   * Whether ant `i`, home from a trip of `work`, may go for another: not while that work's
   * share of the workers outside is full without it (M1-08). Always, without shares.
   */
  keeps(
    agents: AntAgents,
    i: number,
    work: WorkKind,
    colony: Colony,
    jobs: JobBoard,
    world: LaborWorld,
  ): boolean {
    if (world.sheltering) return false;
    const share = world.outsideShare ?? 1;
    const shares = world.shares ?? null;
    if (!shares) return share >= 1 || this.goesOut(agents, i, this.outsideCap(colony, jobs, share));
    this.#quotas(shares, this.outsideCap(colony, jobs, share));
    this.#countOut(agents, i);
    const k = WORK_INDEX[work];
    return (this.#out[k] ?? 0) < (this.#quota[k] ?? 0);
  }

  /** Whether ant `i` is among the `cap` oldest workers (ties: the lower id). */
  goesOut(agents: AntAgents, i: number, cap: number): boolean {
    if (agents.caste(i) !== 'worker') return false;
    const born = agents.bornAt[i] ?? 0;
    const id = agents.ids[i] ?? 0;
    let older = 0;
    for (let j = 0; j < agents.count; j++) {
      if (j === i || agents.castes[j] !== agents.castes[i]) continue;
      const b = agents.bornAt[j] ?? 0;
      if (b < born || (b === born && (agents.ids[j] ?? 0) < id)) {
        older++;
        if (older >= cap) return false;
      }
    }
    return true;
  }

  /**
   * What idle ant `i` does next. On CHOICE_JOB it already holds a place on `chosen`.
   * `bioNow`: biological time, for its age.
   */
  choose(
    agents: AntAgents,
    i: number,
    where: AntWhereabouts,
    colony: Colony,
    jobs: JobBoard,
    world: LaborWorld,
    bioNow: number,
  ): Choice {
    this.#chosen = null;
    if (world.sheltering) return CHOICE_NEST;
    const cap = this.outsideCap(colony, jobs, world.outsideShare ?? 1);
    if (!this.goesOut(agents, i, cap)) return CHOICE_NEST;
    this.#countOut(agents, i);
    // One keeps scouting even while the others work, so new food and aphids are still found.
    const scouts = this.#scouts;
    if (scouts === 0 && cap > 1) return CHOICE_SCOUT;
    const shares = world.shares ?? null;
    if (shares) this.#quotas(shares, cap);
    const marks = world.marks ?? null;
    const ageDays = (bioNow - (agents.bornAt[i] ?? 0)) / MS_PER_DAY;
    let best: Job | null = null;
    let bestScore = 0;
    for (const job of jobs.jobs) {
      if (job.free <= 0) continue;
      const work = WORK_INDEX[WORK_OF_JOB[job.kind]];
      if (shares && (this.#out[work] ?? 0) >= (this.#quota[work] ?? 0)) continue;
      let demand: number;
      let x: number;
      let z: number;
      if (job.kind === 'tendAphids') {
        const plant = this.#plants[job.target];
        if (!plant || !world.aphids?.byPlant(job.target)?.known) continue;
        // Honeydew is sugar only.
        demand = 1 + this.urgency(colony, 'sugar');
        x = plant.x;
        z = plant.z;
      } else if (job.kind === 'cleanNest') {
        const midden = this.#midden;
        if (!midden) continue;
        demand = 1 + this.dirtiness(colony);
        x = midden.x;
        z = midden.z;
      } else {
        const item = world.food.byId(job.target);
        if (!item || item.spoiled || item.eaten) continue;
        demand = this.demand(colony, item);
        x = item.x;
        z = item.z;
      }
      if (marks?.covers('avoid', x, z)) continue;
      const affinity = this.#species.workAffinity(WORK_OF_JOB[job.kind], ageDays, 'worker');
      const distance = this.#distance(where, x, z);
      let score = (demand * affinity) / (1 + distance / this.#balance.distanceScaleMm);
      if (marks?.covers('gather', x, z)) score *= this.#balance.gatherBoost;
      if (score > bestScore) {
        best = job;
        bestScore = score;
      }
    }
    if (best && jobs.claim(best)) {
      this.#chosen = best;
      return CHOICE_JOB;
    }
    if (scouts < this.scoutsWanted(cap, jobs, shares)) return CHOICE_SCOUT;
    return CHOICE_NEST;
  }

  /**
   * The shares' quotas of the `cap` workers outside, less the one who always scouts (M1-10,
   * ADR-0028): the scout does none of the works, so with it counted the quotas would give out
   * more places than there are ants to go, and the work posted last (cleaning) would wait
   * for ever behind the ones already busy. A share with nothing to do stays unused
   * (ADR-0026).
   */
  #quotas(shares: WorkShares, cap: number): void {
    shares.quotas(cap > 1 ? cap - 1 : cap, this.#quota);
  }

  /** Counts the ants working outside but ant `i`: the scouts, and the rest by their work. */
  #countOut(agents: AntAgents, i: number): void {
    this.#out.fill(0);
    let scouts = 0;
    const forage = WORK_INDEX.forage;
    const tend = WORK_INDEX.tend;
    const clean = WORK_INDEX.clean;
    for (let j = 0; j < agents.count; j++) {
      if (j === i) continue;
      const task = agents.task[j];
      if (task === TASK_SCOUT) scouts++;
      else if (task === TASK_HAUL) this.#out[forage] = (this.#out[forage] ?? 0) + 1;
      else if (task === TASK_TEND) this.#out[tend] = (this.#out[tend] ?? 0) + 1;
      else if (task === TASK_CLEAN) this.#out[clean] = (this.#out[clean] ?? 0) + 1;
    }
    this.#scouts = scouts;
  }

  /** Whether a job is posted that the shares let the colony do. */
  #anyWork(jobs: JobBoard, shares: WorkShares | null): boolean {
    if (!shares) return jobs.jobs.length > 0;
    for (const job of jobs.jobs) {
      if (shares.at(WORK_INDEX[WORK_OF_JOB[job.kind]]) > 0) return true;
    }
    return false;
  }

  /** How much the colony wants a piece of food: more the emptier the meters it fills. */
  demand(colony: Colony, item: FoodItem): number {
    const total = item.leftMg;
    if (total <= 0) return 0;
    return (
      1 +
      (item.sugarMg / total) * this.urgency(colony, 'sugar') +
      (item.proteinMg / total) * this.urgency(colony, 'protein') +
      (item.waterMg / total) * this.urgency(colony, 'water')
    );
  }

  #distance(where: AntWhereabouts, x: number, z: number): number {
    if (where.outside) return Math.hypot(x - where.x, z - where.z);
    return this.#balance.nestDistanceMm + Math.hypot(x - this.#entrance.x, z - this.#entrance.z);
  }
}
