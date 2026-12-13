import type { Colony } from '../colony/Colony';
import type { NeedsEvaluator } from '../colony/NeedsEvaluator';
import { MS_PER_DAY } from '../core/units';
import type { SpeciesProfile } from '../species/SpeciesProfile';
import type { AphidColonies } from '../world/AphidColony';
import type { FoodItem } from '../world/FoodItem';
import type { SurfaceFood } from '../world/SurfaceFood';
import type { AntAgents } from './AntAgents';
import { TASK_SCOUT } from './AntAgents';
import type { Job, JobBoard } from './JobBoard';
import { WORK_OF_JOB } from './WorkKind';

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

/** What the jobs are about: the garden's food and the plants' aphids. */
export interface LaborWorld {
  readonly food: SurfaceFood;
  readonly aphids: AphidColonies | null;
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
 * or tending a plant's aphids (honeydew answers the sugar meter only). Without one it
 * scouts, while too few do; otherwise it stays in.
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
  #chosen: Job | null = null;

  constructor(
    species: SpeciesProfile,
    needs: NeedsEvaluator,
    balance: AllocationBalance,
    entrance: { readonly x: number; readonly z: number },
    plants: readonly PlantPlace[] = [],
  ) {
    this.#species = species;
    this.#needs = needs;
    this.#balance = balance;
    this.#entrance = entrance;
    this.#plants = plants;
  }

  /** The job the last CHOICE_JOB claimed a place on. */
  get chosen(): Job | null {
    return this.#chosen;
  }

  /** How empty a meter is, 0 (full) … 1 (empty). */
  urgency(colony: Colony, kind: 'sugar' | 'protein'): number {
    return 1 - this.#needs.levelOf(colony, kind) / 100;
  }

  /** How many workers may work outside now. */
  outsideCap(colony: Colony, jobs: JobBoard): number {
    const workers = colony.population.countBy('worker');
    if (workers === 0) return 0;
    const { baseShare, maxShare, foundFloor } = this.#balance.outside;
    let push = 0;
    if (jobs.jobs.length > 0) {
      const need = Math.max(this.urgency(colony, 'sugar'), this.urgency(colony, 'protein'));
      push = Math.max(foundFloor, need);
    }
    const share = baseShare + (maxShare - baseShare) * push;
    return Math.max(1, Math.round(workers * share));
  }

  /** How many scouts the colony keeps out of `cap` workers outside. */
  scoutsWanted(cap: number, jobs: JobBoard): number {
    if (jobs.jobs.length === 0) return cap;
    return Math.max(1, Math.round(cap * this.#balance.scoutShare));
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
    const cap = this.outsideCap(colony, jobs);
    if (!this.goesOut(agents, i, cap)) return CHOICE_NEST;
    // One keeps scouting even while the others haul, so new food is still found.
    const scouts = agents.countTask(TASK_SCOUT);
    if (scouts === 0 && cap > 1) return CHOICE_SCOUT;
    const ageDays = (bioNow - (agents.bornAt[i] ?? 0)) / MS_PER_DAY;
    let best: Job | null = null;
    let bestScore = 0;
    for (const job of jobs.jobs) {
      if (job.free <= 0) continue;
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
      } else {
        const item = world.food.byId(job.target);
        if (!item || item.spoiled || item.eaten) continue;
        demand = this.demand(colony, item);
        x = item.x;
        z = item.z;
      }
      const affinity = this.#species.workAffinity(WORK_OF_JOB[job.kind], ageDays, 'worker');
      const distance = this.#distance(where, x, z);
      const score = (demand * affinity) / (1 + distance / this.#balance.distanceScaleMm);
      if (score > bestScore) {
        best = job;
        bestScore = score;
      }
    }
    if (best && jobs.claim(best)) {
      this.#chosen = best;
      return CHOICE_JOB;
    }
    if (scouts < this.scoutsWanted(cap, jobs)) return CHOICE_SCOUT;
    return CHOICE_NEST;
  }

  /** How much the colony wants a piece of food: more the emptier the meters it fills. */
  demand(colony: Colony, item: FoodItem): number {
    const total = item.leftMg;
    if (total <= 0) return 0;
    const sugar = item.sugarMg / total;
    return (
      1 + sugar * this.urgency(colony, 'sugar') + (1 - sugar) * this.urgency(colony, 'protein')
    );
  }

  #distance(where: AntWhereabouts, x: number, z: number): number {
    if (where.outside) return Math.hypot(x - where.x, z - where.z);
    return this.#balance.nestDistanceMm + Math.hypot(x - this.#entrance.x, z - this.#entrance.z);
  }
}
