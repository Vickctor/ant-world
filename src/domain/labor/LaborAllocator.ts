import { STAGE_EGG, STAGE_LARVA, STAGE_PUPA } from '../colony/Brood';
import type { Colony } from '../colony/Colony';
import type { NeedsEvaluator } from '../colony/NeedsEvaluator';
import type { Resource } from '../colony/Stores';
import { MS_PER_DAY } from '../core/units';
import type { SpeciesProfile } from '../species/SpeciesProfile';
import type { FoodItem } from '../world/FoodItem';
import type { AntAgents } from './AntAgents';
import { TASK_CLEAN, TASK_HAUL, TASK_SCOUT, TASK_TEND } from './AntAgents';
import type { Job, JobBoard } from './JobBoard';
import type { AllocationBalance, AntWhereabouts, LaborWorld, PlantPlace } from './laborWorld';
import { WorkerOrder } from './WorkerOrder';
import { WORK_INDEX, WORK_KINDS, WORK_OF_JOB, type WorkKind } from './WorkKind';
import type { WorkShares } from './WorkShares';

/** What an idle ant should do next. */
export const CHOICE_NEST = 0;
export const CHOICE_SCOUT = 1;
export const CHOICE_JOB = 2;
/** Nurse the young and the queen (M2-02). */
export const CHOICE_NURSE = 3;
export type Choice =
  typeof CHOICE_NEST | typeof CHOICE_SCOUT | typeof CHOICE_JOB | typeof CHOICE_NURSE;

/**
 * Who does which work (docs/ARCHITECTURE.md "NPC-hangyák"). The species' age curves
 * (`taskAffinity`) order the workers: those keenest on the outside works (the oldest) go out,
 * as many as the colony needs: a quarter normally, up to half when food is known and the
 * stores run low. Those keenest on nursing (the youngest) nurse the young and the queen, as
 * many as they want (M2-02, ADR-0032); the ones between rest in the nest, a reserve the
 * colony draws on as its needs grow. Of those outside, one always scouts; an idle one takes
 * the job with the best score,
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
  readonly #order: WorkerOrder;
  #scouts = 0;
  #chosen: Job | null = null;
  /** Where the job `#place` looked at is (mm), and how much the colony wants it. */
  #jobX = 0;
  #jobZ = 0;
  #jobDemand = 0;

  constructor(
    species: SpeciesProfile,
    needs: NeedsEvaluator,
    balance: AllocationBalance,
    entrance: { readonly x: number; readonly z: number },
    plants: readonly PlantPlace[] = [],
    midden: PlantPlace | null = null,
  ) {
    this.#species = species;
    this.#order = new WorkerOrder(species);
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

  /**
   * How many workers may work outside now; `share` of them at night (M1-12). A `rally` (a
   * decision note's answer, M2-06b) sends out as many as ever may.
   */
  outsideCap(colony: Colony, jobs: JobBoard, share = 1, rally = false): number {
    const workers = colony.population.countBy('worker');
    if (workers === 0) return 0;
    const { baseShare, maxShare, foundFloor } = this.#balance.outside;
    let push = 0;
    if (rally) push = 1;
    else if (jobs.jobs.length > 0) {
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

  /** The outside cap in `world` (night, rally). */
  #capIn(colony: Colony, jobs: JobBoard, world: LaborWorld): number {
    return this.outsideCap(colony, jobs, world.outsideShare ?? 1, world.rally ?? false);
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
    if (!shares) {
      return share >= 1 || this.goesOut(agents, i, this.#capIn(colony, jobs, world), world.bioMs);
    }
    this.#quotas(shares, this.#capIn(colony, jobs, world));
    this.#countOut(agents, i);
    const k = WORK_INDEX[work];
    return (this.#out[k] ?? 0) < (this.#quota[k] ?? 0);
  }

  /**
   * Whether ant `i` is among the `cap` workers keenest on the outside works at their age
   * (`bioNow`: biological time): with the species' rising curves, the oldest. Ties: the older,
   * then the lower id.
   */
  goesOut(agents: AntAgents, i: number, cap: number, bioNow = 0): boolean {
    return this.#order.among(agents, i, cap, bioNow, false);
  }

  /**
   * How many nurses the young and the queen want (M2-02): one per `larvaePerNurse` larvae,
   * an egg or a pupa counting as a share of one, and the queen's own.
   */
  nursesWanted(colony: Colony): number {
    const { larvaePerNurse, eggCare, pupaCare, queenNurses } = this.#balance.nurse;
    const brood = colony.brood;
    const load =
      brood.count(STAGE_EGG) * eggCare +
      brood.count(STAGE_LARVA) +
      brood.count(STAGE_PUPA) * pupaCare;
    const young = load > 0 ? Math.ceil(load / larvaePerNurse - 1e-9) : 0;
    return young + (colony.queen ? queenNurses : 0);
  }

  /**
   * Whether worker `i` is of nursing age (M2-02): keen on nursing at least `awakeFrom` at its
   * age. Nurses tend the young around the clock, with no daily rhythm; only the foragers keep
   * the day's rest (Sharma et al. 2004, Camponotus; the same is known of honeybee nurses).
   */
  keepsAwake(agents: AntAgents, i: number, bioNow: number): boolean {
    if (agents.caste(i) !== 'worker') return false;
    const keen = this.#order.keenness(agents.bornAt[i] ?? 0, bioNow, true);
    return keen >= this.#balance.nurse.awakeFrom;
  }

  /**
   * Whether ant `i` nurses now (M2-02): a worker that does not go out, among the workers
   * keenest on nursing at their age (the youngest), as many as are wanted. Nursing goes on in
   * rain and at night: it is inside work.
   */
  nurses(agents: AntAgents, i: number, colony: Colony, jobs: JobBoard, world: LaborWorld): boolean {
    if (agents.caste(i) !== 'worker') return false;
    const now = world.bioMs ?? 0;
    if (!world.sheltering && this.goesOut(agents, i, this.#capIn(colony, jobs, world), now)) {
      return false;
    }
    return this.#order.among(agents, i, this.nursesWanted(colony), now, true);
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
    const cap = this.#capIn(colony, jobs, world);
    if (world.sheltering || !this.goesOut(agents, i, cap, bioNow)) {
      // Inside: the youngest nurse while the young and the queen want them (M2-02).
      return this.#order.among(agents, i, this.nursesWanted(colony), bioNow, true)
        ? CHOICE_NURSE
        : CHOICE_NEST;
    }
    this.#countOut(agents, i);
    // One keeps scouting even while the others work, so new food and aphids are still found.
    const scouts = this.#scouts;
    if (scouts === 0 && cap > 1) return CHOICE_SCOUT;
    const shares = world.shares ?? null;
    if (shares) this.#quotas(shares, cap);
    const best = this.#bestJob(agents, i, where, colony, jobs, world, bioNow);
    if (best && jobs.claim(best)) {
      this.#chosen = best;
      return CHOICE_JOB;
    }
    if (scouts < this.scoutsWanted(cap, jobs, shares)) return CHOICE_SCOUT;
    return CHOICE_NEST;
  }

  /**
   * The job with the best score for ant `i`, `demand × affinity(age) ÷ (1 + distance)`, a
   * gather mark's raised: of those with free places that the quotas leave room for and that
   * no avoid mark covers; null for none.
   */
  #bestJob(
    agents: AntAgents,
    i: number,
    where: AntWhereabouts,
    colony: Colony,
    jobs: JobBoard,
    world: LaborWorld,
    bioNow: number,
  ): Job | null {
    const ageDays = (bioNow - (agents.bornAt[i] ?? 0)) / MS_PER_DAY;
    let best: Job | null = null;
    let bestScore = 0;
    for (const job of jobs.jobs) {
      const score = this.#score(job, where, colony, world, ageDays);
      if (score > bestScore) {
        best = job;
        bestScore = score;
      }
    }
    return best;
  }

  /** How good `job` is for an ant of `ageDays` at `where`; 0 when it may not take it. */
  #score(
    job: Job,
    where: AntWhereabouts,
    colony: Colony,
    world: LaborWorld,
    ageDays: number,
  ): number {
    if (job.free <= 0) return 0;
    const work = WORK_INDEX[WORK_OF_JOB[job.kind]];
    if (world.shares && (this.#out[work] ?? 0) >= (this.#quota[work] ?? 0)) return 0;
    if (!this.#place(job, colony, world)) return 0;
    const x = this.#jobX;
    const z = this.#jobZ;
    const marks = world.marks ?? null;
    if (marks?.covers('avoid', x, z)) return 0;
    const affinity = this.#species.workAffinity(WORK_OF_JOB[job.kind], ageDays, 'worker');
    const distance = this.#distance(where, x, z);
    const score = (this.#jobDemand * affinity) / (1 + distance / this.#balance.distanceScaleMm);
    return marks?.covers('gather', x, z) ? score * this.#balance.gatherBoost : score;
  }

  /**
   * Where `job` is and how much the colony wants it, into `#jobX`, `#jobZ`, `#jobDemand`;
   * false when it cannot be worked (aphids not yet found, no midden, the food gone).
   */
  #place(job: Job, colony: Colony, world: LaborWorld): boolean {
    let at: { readonly x: number; readonly z: number } | null;
    if (job.kind === 'tendAphids') {
      at = world.aphids?.byPlant(job.target)?.known ? (this.#plants[job.target] ?? null) : null;
      // Honeydew is sugar only.
      this.#jobDemand = 1 + this.urgency(colony, 'sugar');
    } else if (job.kind === 'cleanNest') {
      at = this.#midden;
      this.#jobDemand = 1 + this.dirtiness(colony);
    } else {
      const item = world.food.byId(job.target);
      at = item && !item.spoiled && !item.eaten ? item : null;
      this.#jobDemand = item ? this.demand(colony, item) : 0;
    }
    if (!at) return false;
    this.#jobX = at.x;
    this.#jobZ = at.z;
    return true;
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
