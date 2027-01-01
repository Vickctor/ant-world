import type { Locomotion } from '../../agents/Locomotion';
import { ROUTE_ARRIVED, ROUTE_BLOCKED, type RouteFollower } from '../../agents/RouteFollower';
import { BROOD_STAGES } from '../../colony/Brood';
import { BroodChambers } from '../../colony/BroodChambers';
import type { Rng } from '../../core/Rng';
import { REGION_NEST, type RegionId } from '../../world/Region';
import type { StoredFood } from '../../world/Zone';
import {
  type AntAgents,
  CARRY_PROTEIN,
  CARRY_STRIDE,
  CARRY_SUGAR,
  carriedStage,
  STATE_IDLE,
  STATE_MOVING,
  STATE_RESTING,
  STATE_WORKING,
  STEP_RETURN,
  STEP_TO_STORE,
  STEP_WANDER,
  TASK_CLEAN,
  TASK_HAUL,
  TASK_NEST,
  TASK_RALLY,
  TASK_TEND,
} from '../AntAgents';
import type { JobBoard } from '../JobBoard';
import type { BrainBalance, BrainContext } from './BrainContext';
import type { Errand } from './Errand';
import type { LaborPlaces } from './LaborPlaces';
import type { Pantry } from './Pantry';

export interface BrainKitParts {
  readonly agents: AntAgents;
  readonly moves: Locomotion;
  readonly route: RouteFollower;
  readonly jobs: JobBoard;
  readonly places: LaborPlaces;
  readonly balance: BrainBalance;
  readonly rng: Rng;
  /** The brood chambers' room (M3-02c); none: no limit. */
  readonly chambers?: BroodChambers | null;
  /** The store chamber the loads go to (M3-02c); none: any of them. */
  readonly pantry?: Pantry | null;
}

/**
 * What every errand of the brain does alike (M2-02b): setting off, resting, starting work,
 * going home with the load, giving up. Every random choice draws from the game's saved `npc`
 * stream, in the same order as before the brain was split, so the saves go on as they did.
 */
export class BrainKit {
  readonly agents: AntAgents;
  readonly moves: Locomotion;
  readonly route: RouteFollower;
  readonly jobs: JobBoard;
  readonly places: LaborPlaces;
  readonly balance: BrainBalance;
  readonly rng: Rng;
  readonly chambers: BroodChambers;
  readonly #pantry: Pantry | null;
  readonly #walked = new Uint8Array(1);

  constructor(parts: BrainKitParts) {
    const { home, store, queen, patrol } = parts.places;
    for (const [name, list] of Object.entries({ home, store, queen, patrol })) {
      if (list.length === 0) throw new RangeError(`The colony has no ${name} places`);
    }
    this.agents = parts.agents;
    this.moves = parts.moves;
    this.route = parts.route;
    this.jobs = parts.jobs;
    this.places = parts.places;
    this.balance = parts.balance;
    this.rng = parts.rng;
    this.chambers = parts.chambers ?? BroodChambers.unlimited();
    this.#pantry = parts.pantry ?? null;
  }

  /** One of `list`, drawn at random. */
  pick(list: readonly number[]): number {
    return list[this.rng.int(list.length)] ?? 0;
  }

  /** Sets off on `step` for cell `cell` of `region`. */
  goTo(i: number, step: number, region: RegionId, cell: number): void {
    this.agents.step[i] = step;
    this.agents.state[i] = STATE_MOVING;
    this.route.setGoal(i, region, cell, this.rng.int(1 << 16));
  }

  /** Strolls to one of `spots` in the nest. */
  wander(i: number, spots: readonly number[]): void {
    this.goTo(i, STEP_WANDER, REGION_NEST, this.pick(spots));
  }

  /** Home with what it carries, to the nearest store chamber with room. */
  toStore(i: number): void {
    const floor = this.#pantry?.floor(mostlyOf(this.agents, i)) ?? this.places.store;
    this.goTo(i, STEP_TO_STORE, REGION_NEST, this.pick(floor));
  }

  /** Home with nothing to hand over (a scout's patrol ends, the rain). */
  goHome(i: number): void {
    this.goTo(i, STEP_RETURN, REGION_NEST, this.pick(this.places.store));
  }

  /** Rests for a time drawn from `range` (ms). */
  rest(i: number, range: readonly [number, number]): void {
    this.agents.state[i] = STATE_RESTING;
    this.agents.timerMs[i] = range[0] + (range[1] - range[0]) * this.rng.float();
  }

  /** Works at `step` for `ms`. */
  work(i: number, step: number, ms: number): void {
    this.agents.step[i] = step;
    this.agents.state[i] = STATE_WORKING;
    this.agents.timerMs[i] = ms;
  }

  /**
   * Walks the route one tick; arrived or blocked, it tells `errand`. Returns 1 when it walked.
   */
  follow(i: number, budget: number, ctx: BrainContext, errand: Errand): number {
    const step = this.agents.step[i] ?? STEP_WANDER;
    const status = this.walkRoute(i, budget, ctx);
    const walked = this.walked;
    if (status === ROUTE_ARRIVED) errand.arrive(i, step, ctx);
    else if (status === ROUTE_BLOCKED) errand.blocked(i, step, ctx);
    return walked;
  }

  /** Walks the route one tick; returns the follower's status (`ROUTE_*`). */
  walkRoute(i: number, budget: number, ctx: BrainContext): number {
    return this.route.walk(i, budget, this.#walked, ctx.simMs, ctx.dtMs);
  }

  /** Whether the last `walkRoute` moved the ant (1) or not (0). */
  get walked(): number {
    return this.#walked[0] ?? 0;
  }

  /**
   * A floor cell by `stage`'s pile in brood chamber `zone`, or −1 (M2-02); MS-07b: in a
   * chamber of another purpose the young were rescued into.
   */
  broodCell(zone: number, stage: number): number {
    const place = this.places.brood?.[zone] ?? this.places.rescue?.[zone];
    const cells = place?.cells[BROOD_STAGES[stage] ?? 'egg'];
    return cells && cells.length > 0 ? this.pick(cells) : -1;
  }

  /** Gives back its place on the job, keeping what the trip is about. */
  leavePlace(i: number): void {
    const job = this.jobs.byId(this.agents.job[i] ?? -1);
    if (job && job.taken > 0) this.jobs.release(job);
    this.agents.job[i] = -1;
  }

  /** Gives back its place on the job and forgets what the trip was about. */
  leaveJob(i: number): void {
    this.leavePlace(i);
    this.agents.item[i] = -1;
  }

  /**
   * Gives up the trip: what it carries still goes home (a cleaner's waste back into the
   * nest); otherwise it decides anew.
   */
  abort(i: number): void {
    const agents = this.agents;
    this.leaveJob(i);
    // A young one a nurse carries is still counted where it was picked up (M2-02).
    if (carriedStage(agents.carryKind[i] ?? 0) >= 0) agents.dropLoad(i);
    if (agents.carriedMg(i) > 0) {
      const task = agents.task[i];
      const own = task === TASK_TEND || task === TASK_CLEAN || task === TASK_RALLY;
      if (!own) agents.task[i] = TASK_HAUL;
      this.toStore(i);
      return;
    }
    agents.task[i] = TASK_NEST;
    agents.state[i] = STATE_IDLE;
    this.moves.clearTarget(i);
  }
}

/** The food ant `i` carries most of; null when neither sugar nor protein. */
function mostlyOf({ carry }: AntAgents, i: number): StoredFood | null {
  const sugar = carry[i * CARRY_STRIDE + CARRY_SUGAR] ?? 0;
  const protein = carry[i * CARRY_STRIDE + CARRY_PROTEIN] ?? 0;
  if (!(sugar > 0) && !(protein > 0)) return null;
  return sugar >= protein ? 'sugar' : 'protein';
}
