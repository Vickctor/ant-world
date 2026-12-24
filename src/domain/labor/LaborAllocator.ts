import { STAGE_EGG, STAGE_LARVA, STAGE_PUPA } from '../colony/Brood';
import type { Colony } from '../colony/Colony';
import type { NeedsEvaluator } from '../colony/NeedsEvaluator';
import type { Resource } from '../colony/Stores';
import { MS_PER_DAY } from '../core/units';
import type { NestDoors } from '../nest/NestDoors';
import { careFactor } from '../projects/upgradeEffects';
import type { SpeciesProfile } from '../species/SpeciesProfile';
import { type FoodItem, isMaterialKind } from '../world/FoodItem';
import type { AntAgents } from './AntAgents';
import {
  TASK_CLEAN,
  TASK_DIG,
  TASK_HAUL,
  TASK_SCOUT,
  TASK_SEARCH,
  TASK_TEND,
  TASKS,
} from './AntAgents';
import { CrewPlan } from './CrewPlan';
import { keptIn } from './dryWays';
import type { Job, JobBoard } from './JobBoard';
import type { AllocationBalance, AntWhereabouts, LaborWorld, PlantPlace } from './laborWorld';
import { queenNurses as queenNursesOf } from './queenNurses';
import { type SquadMembers, WorkerOrder } from './WorkerOrder';
import { WORK_INDEX, WORK_KINDS, WORK_OF_JOB, type WorkKind } from './WorkKind';
import { WorkShares } from './WorkShares';

/** What an idle ant should do next. */
export const CHOICE_NEST = 0;
export const CHOICE_SCOUT = 1;
export const CHOICE_JOB = 2;
/** Nurse the young and the queen (M2-02). */
export const CHOICE_NURSE = 3;
/** Look for food and aphids round the nest: a gatherer or tender with nothing to do (MS-04). */
export const CHOICE_SEARCH = 4;

/** The work an ant out on each task counts for, by task code; −1 for none (scouts apart). */
const WORK_OF_TASK = ((): Int8Array => {
  const table = new Int8Array(TASKS.length).fill(-1);
  table[TASK_HAUL] = WORK_INDEX.forage;
  table[TASK_TEND] = WORK_INDEX.tend;
  table[TASK_CLEAN] = WORK_INDEX.clean;
  table[TASK_DIG] = WORK_INDEX.dig;
  return table;
})();
export type Choice =
  | typeof CHOICE_NEST
  | typeof CHOICE_SCOUT
  | typeof CHOICE_JOB
  | typeof CHOICE_NURSE
  | typeof CHOICE_SEARCH;

/**
 * Who does which work (docs/ARCHITECTURE.md "NPC-hangyák"). The player splits the whole
 * colony (M2-07f, ADR-0046): `CrewPlan` says how many go out to each outside work and to
 * scout, how many nurse and how many rest; the species' age curves (`taskAffinity`) say who:
 * those keenest on the outside works (the oldest) go out, those keenest on nursing (the
 * youngest) nurse the young and the queen, the ones between rest in the nest as the reserve
 * (M2-02, ADR-0032). At night fewer go out, in rain none (M1-12); when a meter is urgent the
 * reserve goes out for its work.
 *
 * Of those outside, the scouting share scouts; an idle one takes the job with the best score,
 * `demand × affinity(age) ÷ (1 + distance)`, while it has free places and its work's quota is
 * not full: hauling food home, tending a plant's aphids (honeydew answers the sugar meter
 * only), or carrying the nest's waste out to the midden (M1-10). Gatherers and tenders with
 * nothing to do look round the nest, no farther (MS-04); cleaners with none stay in. A job
 * inside an avoid mark is not taken, and one inside a gather mark scores `gatherBoost` times
 * higher (M1-08, ADR-0026).
 *
 * Everything is worked out from the model when an ant asks, so a loaded game decides exactly
 * as one that never stopped. Asked a few times a second; allocates nothing.
 */
export class LaborAllocator {
  readonly #species: SpeciesProfile;
  readonly #needs: NeedsEvaluator;
  readonly #balance: AllocationBalance;
  readonly #entrance: { readonly x: number; readonly z: number };
  /** The nest's ways out (M8-04); null: the entrance alone. */
  readonly #doors: Pick<NestDoors, 'awayMm'> | null;
  readonly #plants: readonly PlantPlace[];
  readonly #midden: PlantPlace | null;
  /** Per work kind: the workers doing it now. */
  readonly #out = new Int32Array(WORK_KINDS.length);
  readonly #plan = new CrewPlan();
  /** The split where the game has no directives. */
  readonly #fallback: WorkShares;
  readonly #order: WorkerOrder;
  #scouts = 0;
  #searchers = 0;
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
    doors: Pick<NestDoors, 'awayMm'> | null = null,
  ) {
    this.#doors = doors;
    this.#species = species;
    this.#order = new WorkerOrder(species);
    this.#fallback = new WorkShares(balance.crew);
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
   * How many of the colony's workers do what now (M2-07f): the player's split (or the
   * default), as the day, the weather, the notes and the meters allow. The returned plan is
   * the allocator's own and changes with the next call.
   */
  crewPlan(colony: Colony, world: LaborWorld): CrewPlan {
    const plan = this.#plan;
    plan.update(colony.population.countBy('worker'), world.shares ?? this.#fallback, {
      outsideShare: world.outsideShare ?? 1,
      sheltering: world.sheltering ?? false,
      dryWays: world.dryWays ?? false,
      help: world.help ?? null,
      rally: world.rally ?? false,
      digging: world.digging ?? false,
      squads: world.squads?.size ?? 0,
    });
    return plan;
  }

  /**
   * Whether ant `i`, home from a trip of `work`, may go for another: while it is still among
   * those who go out, and that work's quota is not full without it (M1-08, M2-07f).
   */
  keeps(agents: AntAgents, i: number, work: WorkKind, colony: Colony, world: LaborWorld): boolean {
    if (world.sheltering && !world.dryWays) return false;
    // A helper from the reserve the player put in a squad leaves for it (MS-05b).
    if (world.squads?.has(agents.ids[i] ?? 0)) return false;
    const plan = this.crewPlan(colony, world);
    if (!this.goesOut(agents, i, plan.outside, world.bioMs, world.squads)) return false;
    this.#countOut(agents, i);
    const k = WORK_INDEX[work];
    return (this.#out[k] ?? 0) < plan.work(k);
  }

  /**
   * Whether ant `i` is among the `cap` workers keenest on the outside works at their age
   * (`bioNow`: biological time): with the species' rising curves, the oldest. Ties: the older,
   * then the lower id.
   */
  goesOut(
    agents: AntAgents,
    i: number,
    cap: number,
    bioNow = 0,
    squads: SquadMembers | null = null,
  ): boolean {
    return this.#order.among(agents, i, cap, bioNow, false, squads);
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
    // Careful nurses each keep up with more of the young (M5-04).
    const perNurse = larvaePerNurse * careFactor(colony.projects);
    const young = load > 0 ? Math.ceil(load / perNurse - 1e-9) : 0;
    return young + queenNursesOf(queenNurses, colony);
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
   * keenest on nursing at their age (the youngest), as many as the player's split has nurse
   * (M2-07f). Nursing goes on in rain and at night: it is inside work.
   */
  nurses(agents: AntAgents, i: number, colony: Colony, world: LaborWorld): boolean {
    if (agents.caste(i) !== 'worker') return false;
    const now = world.bioMs ?? 0;
    const plan = this.crewPlan(colony, world);
    if (this.goesOut(agents, i, plan.outside, now, world.squads)) return false;
    return this.#order.among(agents, i, plan.nurses, now, true, world.squads);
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
    const plan = this.crewPlan(colony, world);
    const { squads } = world;
    // A squad rests in the nest, whoever is the oldest or the youngest in it (MS-05b).
    if (squads?.has(agents.ids[i] ?? 0)) return CHOICE_NEST;
    if (!this.goesOut(agents, i, plan.outside, bioNow, squads)) {
      // Inside: the youngest nurse, as many as the split has (M2-02, M2-07f).
      return this.#order.among(agents, i, plan.nurses, bioNow, true, squads)
        ? CHOICE_NURSE
        : CHOICE_NEST;
    }
    this.#countOut(agents, i);
    // The scouting share keeps scouting even while the others work.
    const scouts = this.#scouts;
    if (scouts < plan.scouts) return CHOICE_SCOUT;
    const best = this.#bestJob(agents, i, where, colony, jobs, world, bioNow);
    if (best && jobs.claim(best)) {
      this.#chosen = best;
      return CHOICE_JOB;
    }
    // Gatherers and tenders with nothing to do look for their work round the nest (MS-04).
    if (world.sheltering) return CHOICE_NEST;
    return this.#searchers < this.#idle(plan) ? CHOICE_SEARCH : CHOICE_NEST;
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
    if ((this.#out[work] ?? 0) >= this.#plan.work(work)) return 0;
    if (!this.#place(job, colony, world)) return 0;
    const x = this.#jobX;
    const z = this.#jobZ;
    const marks = world.marks ?? null;
    if (marks?.covers('avoid', x, z) || keptIn(world, x, z)) return 0;
    const affinity = this.#species.workAffinity(WORK_OF_JOB[job.kind], ageDays, 'worker');
    const distance = this.#distance(where, x, z);
    const pull = world.trails?.leadingTo(x, z)?.pull(colony.projects.skills.trailPull) ?? 1;
    const score =
      (pull * this.#jobDemand * affinity) / (1 + distance / this.#balance.distanceScaleMm);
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
    } else if (job.kind === 'dig' || job.kind === 'build') {
      // Its soil is carried out to the entrance (M3-01), or taken from there (M8-02).
      at = this.#entrance;
      this.#jobDemand = this.#soilDemand(job);
    } else {
      const item = world.food.byId(job.target);
      // A rare material's job is the squad's alone (M5-05a).
      at = item && !item.spoiled && !item.eaten && !isMaterialKind(item.kind) ? item : null;
      this.#jobDemand = item ? this.demand(colony, item) : 0;
    }
    if (!at) return false;
    this.#jobX = at.x;
    this.#jobZ = at.z;
    return true;
  }

  /** The earthworks are wanted more than digging on: they are soon done (M8-02). */
  #soilDemand({ kind }: Job): number {
    return kind === 'build' ? this.#balance.build.demand : 1;
  }

  /** The gathering and tending quotas no ant fills now: they search for it near the nest. */
  #idle(plan: CrewPlan): number {
    const forage = WORK_INDEX.forage;
    const tend = WORK_INDEX.tend;
    return (
      Math.max(0, plan.work(forage) - (this.#out[forage] ?? 0)) +
      Math.max(0, plan.work(tend) - (this.#out[tend] ?? 0))
    );
  }

  /** Counts the ants working outside but ant `i`: the scouts, and the rest by their work. */
  #countOut(agents: AntAgents, i: number): void {
    this.#out.fill(0);
    let scouts = 0;
    let searchers = 0;
    for (let j = 0; j < agents.count; j++) {
      if (j === i) continue;
      const task = agents.task[j] ?? -1;
      if (task === TASK_SCOUT) scouts++;
      else if (task === TASK_SEARCH) searchers++;
      const work = WORK_OF_TASK[task] ?? -1;
      if (work >= 0) this.#out[work] = (this.#out[work] ?? 0) + 1;
    }
    this.#scouts = scouts;
    this.#searchers = searchers;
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
    const { x: ex, z: ez } = this.#entrance;
    const away = this.#doors?.awayMm(x, z) ?? Math.hypot(x - ex, z - ez);
    return this.#balance.nestDistanceMm + away;
  }
}
