import type { Locomotion } from '../agents/Locomotion';
import { ROUTE_ARRIVED, ROUTE_BLOCKED, type RouteFollower } from '../agents/RouteFollower';
import type { Colony } from '../colony/Colony';
import type { EventSink } from '../core/DomainEvent';
import type { Rng } from '../core/Rng';
import { mg } from '../core/units';
import type { FoodItem, FoodLoad } from '../world/FoodItem';
import { REGION_NEST, REGION_SURFACE, type RegionId } from '../world/Region';
import type { SurfaceFood } from '../world/SurfaceFood';
import {
  type AntAgents,
  carryCode,
  STATE_IDLE,
  STATE_MOVING,
  STATE_RESTING,
  STATE_WORKING,
  STEP_APPROACH,
  STEP_PATROL,
  STEP_RETURN,
  STEP_TAKE,
  STEP_TO_FOOD,
  STEP_TO_STORE,
  STEP_UNLOAD,
  STEP_WANDER,
  TASK_HAUL,
  TASK_NEST,
  TASK_SCOUT,
} from './AntAgents';
import type { DemandPlanner } from './DemandPlanner';
import type { JobBoard } from './JobBoard';
import {
  type AntWhereabouts,
  CHOICE_JOB,
  CHOICE_SCOUT,
  type LaborAllocator,
} from './LaborAllocator';
import type { TripStats } from './TripStats';
import type { WorldOps } from './WorldOps';

/** The places the colony's ants walk to (cells of the regions' navigation graphs). */
export interface LaborPlaces {
  /** Chamber floors the workers wander between inside. */
  readonly home: readonly number[];
  /** The store chamber's floor, where the food goes. */
  readonly store: readonly number[];
  /** The queen's chamber. */
  readonly queen: readonly number[];
  /** Scouts' waypoints in the garden. */
  readonly patrol: readonly number[];
}

/** The garden's cells near a point (the surface navigation grid). */
export interface SurfaceCells {
  nearestWalkable(x: number, z: number, radius: number): number;
}

/** The brain's numbers (content/balance/labor.ts, colony.ts). */
export interface BrainBalance {
  readonly carry: { readonly speedFactor: number };
  readonly work: {
    readonly biteMs: number;
    readonly drinkMs: number;
    readonly unloadMs: number;
  };
  readonly scout: {
    readonly detectMm: number;
    readonly patrolWaypoints: readonly [number, number];
    readonly restMs: readonly [number, number];
  };
  readonly reachMm: number;
  readonly workerPauseMs: readonly [number, number];
  readonly queenPauseMs: readonly [number, number];
}

/** What the brain needs of the world in one tick (the system reuses one object). */
export interface BrainContext {
  colony: Colony;
  food: SurfaceFood;
  events: EventSink;
  tick: number;
  /** Motion time now, and since the last tick (ms). */
  simMs: number;
  dtMs: number;
  bioMs: number;
}

/** How far off the line from the food a worker settles at its edge (radians, either way). */
const SPREAD_RAD = 0.75;

/**
 * The colony's ants' minds (docs/ARCHITECTURE.md "NPC-hangyák", the `NpcBrain` strategy): a
 * four-state machine (idle, moving, working, resting) that carries out each task's steps. An
 * idle ant asks the allocator what to do: stay in and wander the chambers, scout the garden,
 * or haul a job's food home. A scout that comes near food nobody knows of yet takes a sample
 * home; there it posts the job (recruitment), and nestmates come out to it. The ants change
 * the world only through `WorldOps`: the stores grow only when food reaches the nest.
 *
 * Every random choice draws from the game's saved `npc` stream, so a loaded game goes on
 * exactly as one that never stopped. Allocates nothing per tick.
 */
export class NpcBrain {
  readonly #agents: AntAgents;
  readonly #moves: Locomotion;
  readonly #route: RouteFollower;
  readonly #allocator: LaborAllocator;
  readonly #planner: DemandPlanner;
  readonly #jobs: JobBoard;
  readonly #trips: TripStats;
  readonly #ops: WorldOps;
  readonly #places: LaborPlaces;
  readonly #surface: SurfaceCells;
  readonly #balance: BrainBalance;
  readonly #rng: Rng;
  readonly #walked = new Uint8Array(1);
  readonly #pos = new Float32Array(3);
  readonly #load: FoodLoad = { sugarMg: 0, proteinMg: 0 };
  readonly #where = { outside: false, x: 0, z: 0 };

  constructor(parts: {
    readonly agents: AntAgents;
    readonly moves: Locomotion;
    readonly route: RouteFollower;
    readonly allocator: LaborAllocator;
    readonly planner: DemandPlanner;
    readonly jobs: JobBoard;
    readonly trips: TripStats;
    readonly ops: WorldOps;
    readonly places: LaborPlaces;
    readonly surface: SurfaceCells;
    readonly balance: BrainBalance;
    readonly rng: Rng;
  }) {
    for (const [name, list] of Object.entries(parts.places)) {
      if (list.length === 0) throw new RangeError(`The colony has no ${name} places`);
    }
    this.#agents = parts.agents;
    this.#moves = parts.moves;
    this.#route = parts.route;
    this.#allocator = parts.allocator;
    this.#planner = parts.planner;
    this.#jobs = parts.jobs;
    this.#trips = parts.trips;
    this.#ops = parts.ops;
    this.#places = parts.places;
    this.#surface = parts.surface;
    this.#balance = parts.balance;
    this.#rng = parts.rng;
  }

  /** Runs ant `i` for one tick; returns 1 when it walked (for its animation). */
  think(i: number, ctx: BrainContext): number {
    const agents = this.#agents;
    this.#route.keepOnGround(i);
    let walking = 0;
    switch (agents.state[i]) {
      case STATE_IDLE:
        this.#decide(i, ctx);
        break;
      case STATE_RESTING:
        if (this.#countDown(i, ctx.dtMs)) agents.state[i] = STATE_IDLE;
        break;
      case STATE_WORKING:
        this.#faceWork(i, ctx);
        if (this.#countDown(i, ctx.dtMs)) this.#finishWork(i, ctx);
        break;
      default:
        walking = this.#walk(i, ctx);
    }
    const working = agents.state[i] === STATE_WORKING;
    this.#moves.orient(i, ctx.dtMs / 1_000, walking === 1 || working);
    return walking;
  }

  /** Puts a new ant to rest where it stands; it decides on its first tick. */
  start(i: number): void {
    const agents = this.#agents;
    agents.task[i] = TASK_NEST;
    agents.step[i] = STEP_WANDER;
    agents.state[i] = STATE_IDLE;
    agents.timerMs[i] = 0;
  }

  // --- deciding -------------------------------------------------------------------------

  #decide(i: number, ctx: BrainContext): void {
    const agents = this.#agents;
    if (agents.caste(i) === 'queen') {
      this.#wander(i, this.#places.queen);
      return;
    }
    const where = this.#whereabouts(i);
    const choice = this.#allocator.choose(
      agents,
      i,
      where,
      ctx.colony,
      this.#jobs,
      ctx.food,
      ctx.bioMs,
    );
    const job = this.#allocator.chosen;
    if (choice === CHOICE_JOB && job) {
      agents.task[i] = TASK_HAUL;
      agents.job[i] = job.id;
      agents.item[i] = job.target;
      agents.tripStart[i] = ctx.simMs;
      this.#goToFood(i, ctx);
    } else if (choice === CHOICE_SCOUT) {
      agents.task[i] = TASK_SCOUT;
      const [least, most] = this.#balance.scout.patrolWaypoints;
      agents.patrolLeft[i] = least + this.#rng.int(most - least + 1);
      this.#patrolOn(i);
    } else {
      agents.task[i] = TASK_NEST;
      this.#wander(i, this.#places.home);
    }
  }

  #wander(i: number, spots: readonly number[]): void {
    const agents = this.#agents;
    agents.step[i] = STEP_WANDER;
    agents.state[i] = STATE_MOVING;
    this.#route.setGoal(i, REGION_NEST, this.#pick(spots), this.#rng.int(1 << 16));
  }

  #patrolOn(i: number): void {
    const agents = this.#agents;
    agents.step[i] = STEP_PATROL;
    agents.state[i] = STATE_MOVING;
    this.#route.setGoal(i, REGION_SURFACE, this.#pick(this.#places.patrol), this.#rng.int(1 << 16));
  }

  // --- walking --------------------------------------------------------------------------

  #walk(i: number, ctx: BrainContext): number {
    const agents = this.#agents;
    const moves = this.#moves;
    const step = agents.step[i] ?? STEP_WANDER;
    const loaded = (agents.carryKind[i] ?? 0) !== 0 || agents.carriedMg(i) > 0;
    const budget =
      (moves.speed[i] ?? 0) * (loaded ? this.#balance.carry.speedFactor : 1) * (ctx.dtMs / 1_000);
    if ((step === STEP_TO_FOOD || step === STEP_APPROACH) && !this.#stillWanted(i, ctx)) {
      this.#abort(i);
      return 0;
    }
    if (step === STEP_APPROACH) {
      if (moves.hasTarget(i)) moves.move(i, budget);
      if (!moves.hasTarget(i)) this.#startWork(i, STEP_TAKE, ctx);
      return 1;
    }
    const status = this.#route.walk(i, budget, this.#walked);
    const walked = this.#walked[0] ?? 0;
    if (step === STEP_PATROL && moves.region[i] === REGION_SURFACE && this.#look(i, ctx)) {
      return walked;
    }
    if (status === ROUTE_ARRIVED) this.#arrive(i, ctx);
    else if (status === ROUTE_BLOCKED) this.#blocked(i, ctx);
    return walked;
  }

  #arrive(i: number, ctx: BrainContext): void {
    const agents = this.#agents;
    switch (agents.step[i]) {
      case STEP_WANDER:
        this.#rest(
          i,
          agents.caste(i) === 'queen' ? this.#balance.queenPauseMs : this.#balance.workerPauseMs,
        );
        break;
      case STEP_PATROL: {
        const left = (agents.patrolLeft[i] ?? 1) - 1;
        agents.patrolLeft[i] = Math.max(0, left);
        if (left > 0) this.#patrolOn(i);
        else this.#goHome(i);
        break;
      }
      case STEP_RETURN:
        this.#rest(i, this.#balance.scout.restMs);
        break;
      case STEP_TO_FOOD:
        this.#approach(i, ctx);
        break;
      case STEP_TO_STORE:
        this.#startWork(i, STEP_UNLOAD, ctx);
        break;
      default:
        agents.state[i] = STATE_IDLE;
    }
  }

  /** No way to the goal: a scout tries another waypoint, others give up. */
  #blocked(i: number, ctx: BrainContext): void {
    const agents = this.#agents;
    if (agents.step[i] === STEP_PATROL) this.#patrolOn(i);
    else if (agents.step[i] === STEP_TO_STORE) this.#unload(i, ctx);
    else this.#abort(i);
  }

  #goHome(i: number): void {
    const agents = this.#agents;
    agents.step[i] = STEP_RETURN;
    agents.state[i] = STATE_MOVING;
    this.#route.setGoal(i, REGION_NEST, this.#pick(this.#places.store), this.#rng.int(1 << 16));
  }

  #rest(i: number, range: readonly [number, number]): void {
    const agents = this.#agents;
    agents.state[i] = STATE_RESTING;
    agents.timerMs[i] = range[0] + (range[1] - range[0]) * this.#rng.float();
  }

  /** A scout on patrol notices food nobody knows of yet; true when it turned to it. */
  #look(i: number, ctx: BrainContext): boolean {
    this.#moves.position(i, this.#pos, 0);
    const x = this.#pos[0] ?? 0;
    const z = this.#pos[2] ?? 0;
    let found: FoodItem | null = null;
    let nearest = Number.POSITIVE_INFINITY;
    for (const item of ctx.food.items) {
      if (item.spoiled || item.eaten || this.#jobs.find('haul', item.id)) continue;
      const distance = Math.hypot(item.x - x, item.z - z) - this.#planner.radiusOf(item);
      if (distance <= this.#balance.scout.detectMm && distance < nearest) {
        found = item;
        nearest = distance;
      }
    }
    if (!found) return false;
    const agents = this.#agents;
    agents.item[i] = found.id;
    agents.tripStart[i] = ctx.simMs;
    this.#goToFood(i, ctx);
    return true;
  }

  // --- at the food ----------------------------------------------------------------------

  #goToFood(i: number, ctx: BrainContext): void {
    const agents = this.#agents;
    const item = ctx.food.byId(agents.item[i] ?? -1);
    if (!item) {
      this.#abort(i);
      return;
    }
    const radius = this.#planner.radiusOf(item);
    const cell = this.#surface.nearestWalkable(item.x, item.z, 2 + Math.ceil(radius / 5));
    if (cell < 0) {
      this.#abort(i);
      return;
    }
    agents.step[i] = STEP_TO_FOOD;
    agents.state[i] = STATE_MOVING;
    // Within reach of its edge, plus a little room to step to a place of its own there.
    this.#route.setGoalNear(
      i,
      REGION_SURFACE,
      cell,
      item.x,
      item.z,
      radius + this.#balance.reachMm + 4,
      this.#rng.int(1 << 16),
    );
  }

  /** Near the food: steps to a place at its edge, on the near side, a little apart. */
  #approach(i: number, ctx: BrainContext): void {
    const agents = this.#agents;
    const item = ctx.food.byId(agents.item[i] ?? -1);
    if (!item) {
      this.#abort(i);
      return;
    }
    this.#moves.position(i, this.#pos, 0);
    const along = Math.atan2((this.#pos[2] ?? 0) - item.z, (this.#pos[0] ?? 0) - item.x);
    const angle = along + (this.#rng.float() * 2 - 1) * SPREAD_RAD;
    const distance = this.#planner.radiusOf(item) + this.#balance.reachMm;
    const x = item.x + Math.cos(angle) * distance;
    const z = item.z + Math.sin(angle) * distance;
    const cell = this.#surface.nearestWalkable(x, z, 1);
    agents.step[i] = STEP_APPROACH;
    if (cell >= 0) this.#moves.aimAt(i, cell, x, z);
  }

  #startWork(i: number, step: number, ctx: BrainContext): void {
    const agents = this.#agents;
    agents.step[i] = step;
    agents.state[i] = STATE_WORKING;
    const work = this.#balance.work;
    if (step === STEP_UNLOAD) {
      agents.timerMs[i] = work.unloadMs;
      return;
    }
    const item = ctx.food.byId(agents.item[i] ?? -1);
    // Drinking a crop full takes longer than cutting off a bite.
    agents.timerMs[i] =
      item && this.#planner.carryOf(item.kind) === 'crop' ? work.drinkMs : work.biteMs;
  }

  #faceWork(i: number, ctx: BrainContext): void {
    const agents = this.#agents;
    if (agents.step[i] !== STEP_TAKE) return;
    const item = ctx.food.byId(agents.item[i] ?? -1);
    if (item) this.#moves.face(i, item.x, item.z);
  }

  #finishWork(i: number, ctx: BrainContext): void {
    const agents = this.#agents;
    if (agents.step[i] === STEP_UNLOAD) {
      this.#unload(i, ctx);
      return;
    }
    const item = ctx.food.byId(agents.item[i] ?? -1);
    if (!item || !this.#stillWanted(i, ctx)) {
      this.#abort(i);
      return;
    }
    const kind = item.kind;
    const taken = this.#ops.takeFood(
      item.id,
      this.#planner.freshLoadMg(kind),
      this.#load,
      ctx.events,
    );
    if (taken <= 0) {
      this.#abort(i);
      return;
    }
    agents.carryKind[i] = carryCode(kind);
    agents.carry[i * 2] = this.#load.sugarMg;
    agents.carry[i * 2 + 1] = this.#load.proteinMg;
    // Loaded, it frees its place at the food; it asks for one again when it is back.
    const job = this.#jobs.byId(agents.job[i] ?? -1);
    if (job && job.taken > 0) this.#jobs.release(job);
    agents.job[i] = -1;
    this.#toStore(i);
  }

  #toStore(i: number): void {
    const agents = this.#agents;
    agents.step[i] = STEP_TO_STORE;
    agents.state[i] = STATE_MOVING;
    this.#route.setGoal(i, REGION_NEST, this.#pick(this.#places.store), this.#rng.int(1 << 16));
  }

  // --- at home --------------------------------------------------------------------------

  /** Hands the food over: only now does it count in the stores. */
  #unload(i: number, ctx: BrainContext): void {
    const agents = this.#agents;
    const sugar = agents.carry[i * 2] ?? 0;
    const protein = agents.carry[i * 2 + 1] ?? 0;
    this.#ops.depositToStore('sugar', mg(sugar));
    this.#ops.depositToStore('protein', mg(protein));
    const brought = sugar + protein > 0;
    agents.dropLoad(i);
    if (brought) this.#trips.record('haul', Math.max(0, ctx.simMs - (agents.tripStart[i] ?? 0)));

    const item = ctx.food.byId(agents.item[i] ?? -1);
    const usable = item !== null && !item.spoiled && !item.eaten;
    if (agents.task[i] === TASK_SCOUT && item && usable) {
      this.#recruit(i, item, ctx);
      return;
    }
    const job = item && usable ? this.#jobs.find('haul', item.id) : null;
    // With nobody scouting it goes back to the allocator, which sends one out again.
    const scouting = agents.countTask(TASK_SCOUT) > 0;
    if (agents.task[i] === TASK_HAUL && scouting && job && this.#jobs.claim(job)) {
      // Another trip to the same food, while it has a place free.
      agents.job[i] = job.id;
      agents.tripStart[i] = ctx.simMs;
      this.#goToFood(i, ctx);
      return;
    }
    this.#leaveJob(i);
    agents.state[i] = STATE_IDLE;
  }

  /** The scout's news: the colony now knows the food, and the scout leads the way back. */
  #recruit(i: number, item: FoodItem, ctx: BrainContext): void {
    const agents = this.#agents;
    let job = this.#jobs.find('haul', item.id);
    if (!job) {
      job = this.#jobs.post('haul', item.id, this.#planner.slotsFor(item));
      ctx.events.emit({ type: 'FoodFound', id: item.id, kind: item.kind });
    }
    if (this.#jobs.claim(job)) {
      agents.task[i] = TASK_HAUL;
      agents.job[i] = job.id;
      agents.tripStart[i] = ctx.simMs;
      this.#goToFood(i, ctx);
      return;
    }
    agents.task[i] = TASK_NEST;
    agents.item[i] = -1;
    agents.state[i] = STATE_IDLE;
  }

  // --- giving up ------------------------------------------------------------------------

  /** Whether the food an ant goes for (or works at) is still there and still its job. */
  #stillWanted(i: number, ctx: BrainContext): boolean {
    const agents = this.#agents;
    const item = ctx.food.byId(agents.item[i] ?? -1);
    if (!item || item.spoiled || item.eaten) return false;
    return agents.task[i] !== TASK_HAUL || this.#jobs.byId(agents.job[i] ?? -1) !== null;
  }

  /** Gives up the trip: what it carries still goes home; otherwise it decides anew. */
  #abort(i: number): void {
    const agents = this.#agents;
    this.#leaveJob(i);
    if (agents.carriedMg(i) > 0) {
      agents.task[i] = TASK_HAUL;
      this.#toStore(i);
      return;
    }
    agents.task[i] = TASK_NEST;
    agents.state[i] = STATE_IDLE;
    this.#moves.target[i] = -1;
  }

  #leaveJob(i: number): void {
    const agents = this.#agents;
    const job = this.#jobs.byId(agents.job[i] ?? -1);
    if (job && job.taken > 0) this.#jobs.release(job);
    agents.job[i] = -1;
    agents.item[i] = -1;
  }

  // --- helpers --------------------------------------------------------------------------

  #countDown(i: number, dtMs: number): boolean {
    const agents = this.#agents;
    const left = (agents.timerMs[i] ?? 0) - dtMs;
    agents.timerMs[i] = Math.max(0, left);
    return left <= 0;
  }

  #whereabouts(i: number): AntWhereabouts {
    const where = this.#where;
    where.outside = (this.#moves.region[i] as RegionId) !== REGION_NEST;
    this.#moves.position(i, this.#pos, 0);
    where.x = this.#pos[0] ?? 0;
    where.z = this.#pos[2] ?? 0;
    return where;
  }

  #pick(list: readonly number[]): number {
    return list[this.#rng.int(list.length)] ?? 0;
  }
}
