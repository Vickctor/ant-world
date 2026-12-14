import type { Locomotion } from '../agents/Locomotion';
import { ROUTE_ARRIVED, ROUTE_BLOCKED, type RouteFollower } from '../agents/RouteFollower';
import { BROOD_STAGES, type BroodStage, STAGE_EGG, STAGE_LARVA, STAGE_PUPA } from '../colony/Brood';
import type { Colony } from '../colony/Colony';
import type { EventSink } from '../core/DomainEvent';
import type { Rng } from '../core/Rng';
import { mg } from '../core/units';
import { ANCHOR_FLOATS } from '../nav/NavGraph';
import type { AphidColonies } from '../world/AphidColony';
import type { FoodItem, FoodLoad } from '../world/FoodItem';
import type { MarkRegistry } from '../world/MarkRegistry';
import { REGION_NEST, REGION_SURFACE, type RegionId } from '../world/Region';
import type { SurfaceFood } from '../world/SurfaceFood';
import {
  type AntAgents,
  broodCarryCode,
  CARRY_PROTEIN,
  CARRY_STRIDE,
  CARRY_SUGAR,
  CARRY_WASTE,
  CARRY_WASTE_CODE,
  CARRY_WATER,
  carriedStage,
  carryCode,
  STATE_IDLE,
  STATE_MOVING,
  STATE_RESTING,
  STATE_WORKING,
  STEP_APPROACH,
  STEP_CARRY_BROOD,
  STEP_DOZE,
  STEP_DROP_BROOD,
  STEP_DUMP,
  STEP_FEED,
  STEP_FEED_QUEEN,
  STEP_FETCH_BROOD,
  STEP_FILL,
  STEP_PATROL,
  STEP_PICK_BROOD,
  STEP_PICK_WASTE,
  STEP_RETURN,
  STEP_TAKE,
  STEP_TEND,
  STEP_TO_APHIDS,
  STEP_TO_BROOD,
  STEP_TO_FOOD,
  STEP_TO_MIDDEN,
  STEP_TO_PANTRY,
  STEP_TO_QUEEN,
  STEP_TO_STORE,
  STEP_TO_WASTE,
  STEP_UNLOAD,
  STEP_WANDER,
  TASK_CLEAN,
  TASK_HAUL,
  TASK_NEST,
  TASK_NURSE,
  TASK_SCOUT,
  TASK_TEND,
} from './AntAgents';
import type { DemandPlanner } from './DemandPlanner';
import type { JobBoard } from './JobBoard';
import {
  type AntWhereabouts,
  CHOICE_JOB,
  CHOICE_NURSE,
  CHOICE_SCOUT,
  type LaborAllocator,
} from './LaborAllocator';
import type { TripStats } from './TripStats';
import type { WorkShares } from './WorkShares';
import type { WorldOps } from './WorldOps';

/** A garden plant the ants climb to its aphids (M1-07). */
export interface PlantPlaces {
  /** Its navigation region. */
  readonly region: RegionId;
  /** Its centre on the ground, and how far its rosette reaches (mm). */
  readonly x: number;
  readonly z: number;
  readonly reachMm: number;
  /** Cells beside the aphids. */
  readonly aphidCells: readonly number[];
}

/** The midden on the garden (M1-10): its centre (mm) and the cells the cleaners drop at. */
export interface MiddenPlaces {
  readonly x: number;
  readonly z: number;
  readonly cells: readonly number[];
}

/**
 * A brood chamber's floor where the young lie (M2-02): cells by each stage's pile (its place
 * along the chamber, `BROOD_BALANCE.pileAt`).
 */
export interface BroodPlaces {
  readonly cells: Readonly<Record<BroodStage, readonly number[]>>;
}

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
  /** The garden's plants, by their index in the blueprint. */
  readonly plants: readonly PlantPlaces[];
  /** Where the waste goes; null without one (the measurement scene, older tests). */
  readonly midden?: MiddenPlaces | null;
  /**
   * The brood chambers' floors by Zone.id, null for the other zones (M2-02); without them
   * (the measurement scene, older tests) nobody nurses.
   */
  readonly brood?: readonly (BroodPlaces | null)[];
}

/** The garden's cells near a point (the surface navigation grid). */
export interface SurfaceCells {
  readonly cellMm: number;
  nearestWalkable(x: number, z: number, radius: number): number;
  /** A cell's centre on the ground (mm) into `out` at `offset`, then its up direction. */
  anchor(cell: number, out: Float32Array, offset: number): void;
}

/** The brain's numbers (content/balance/labor.ts, colony.ts). */
export interface BrainBalance {
  readonly carry: { readonly speedFactor: number; readonly cropMg: number };
  readonly work: {
    readonly biteMs: number;
    readonly drinkMs: number;
    readonly unloadMs: number;
  };
  readonly scout: {
    readonly detectMm: number;
    readonly patrolWaypoints: readonly [number, number];
    readonly restMs: readonly [number, number];
    readonly markSpread: number;
    readonly avoidRedraws: number;
  };
  readonly tend: {
    readonly roundMs: number;
    readonly fullShare: number;
    readonly maxTripMs: number;
  };
  /** Carrying the nest's waste out (M1-10). */
  readonly clean: {
    readonly loadMg: number;
    readonly pickMs: number;
    readonly dumpMs: number;
  };
  /** Nursing the young and the queen (M2-02). */
  readonly nurse: {
    readonly queenNurses: number;
    readonly carryShare: number;
    readonly fillMs: number;
    readonly feedMs: number;
    readonly feedQueenMs: number;
    readonly pickMs: number;
    readonly dropMs: number;
    /** How many young of each stage a nurse carries at once. */
    readonly carry: Readonly<Record<BroodStage, number>>;
  };
  readonly reachMm: number;
  readonly workerPauseMs: readonly [number, number];
  readonly queenPauseMs: readonly [number, number];
  /** A worker's long rest in the nest at night or in the midday rest (M1-12). */
  readonly dozeMs: readonly [number, number];
}

/** What the brain needs of the world in one tick (the system reuses one object). */
export interface BrainContext {
  colony: Colony;
  food: SurfaceFood;
  /** The plants' aphids (M1-07); null where the garden has none. */
  aphids: AphidColonies | null;
  /** The player's split of the outside work and marks on the garden (M1-08), if any. */
  shares: WorkShares | null;
  marks: MarkRegistry | null;
  /**
   * The weather keeps the ants in (rain, M1-09), or the midday rest in drought or heat (M1-12):
   * those outside go home.
   */
  sheltering: boolean;
  /** Share of the outside workers that go out now: fewer at night (M1-12). */
  outsideShare: number;
  /**
   * Night or the midday rest (M1-12): the workers in the nest doze between their strolls; from
   * M2-02 not those of nursing age.
   */
  resting: boolean;
  events: EventSink;
  tick: number;
  /** Motion time now, and since the last tick (ms). */
  simMs: number;
  dtMs: number;
  bioMs: number;
}

/** Which young a nurse feeds first: the larvae, which eat; then it licks the eggs and pupae. */
const FEED_ORDER = [STAGE_LARVA, STAGE_EGG, STAGE_PUPA] as const;

/** How far off the line from the food a worker settles at its edge (radians, either way). */
const SPREAD_RAD = 0.75;

/**
 * The colony's ants' minds (docs/ARCHITECTURE.md "NPC-hangyák", the `NpcBrain` strategy): a
 * four-state machine (idle, moving, working, resting) that carries out each task's steps. An
 * idle ant asks the allocator what to do: stay in and wander the chambers, scout the garden,
 * haul a job's food home, or climb a plant to tend its aphids (M1-07). A scout that comes
 * near food or aphids nobody knows of yet takes a sample home; there it posts the job
 * (recruitment), and nestmates come out to it. The ants change the world only through
 * `WorldOps`: the stores grow only when food reaches the nest, and the inedible part of a bite
 * stays there as waste until a cleaner carries it out to the midden (M1-10). They keep to the player's
 * directives (M1-08): nothing inside an avoid mark is fetched or posted, a patrol starts in a
 * gather mark, and an ant goes for another trip only while its work's share has room.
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
  readonly #load: FoodLoad = { sugarMg: 0, proteinMg: 0, waterMg: 0 };
  readonly #where = { outside: false, x: 0, z: 0 };
  readonly #anchor = new Float32Array(ANCHOR_FLOATS);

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
    const { home, store, queen, patrol } = parts.places;
    for (const [name, list] of Object.entries({ home, store, queen, patrol })) {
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

  /**
   * The player changed the garden's marks (M1-08): a scout bound for a waypoint now in an
   * avoid mark picks another. Ants bound for food or aphids in one give up on their next step.
   */
  marksChanged(ctx: BrainContext): void {
    const marks = ctx.marks;
    if (!marks || marks.count('avoid') === 0) return;
    const agents = this.#agents;
    const route = this.#route;
    for (let i = 0; i < agents.count; i++) {
      if (agents.step[i] !== STEP_PATROL || agents.state[i] !== STATE_MOVING) continue;
      if (route.goalRegion[i] !== REGION_SURFACE) continue;
      if (this.#avoided(route.goalCell[i] ?? 0, marks)) this.#patrolOn(i, ctx, false);
    }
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
    const choice = this.#allocator.choose(agents, i, where, ctx.colony, this.#jobs, ctx, ctx.bioMs);
    const job = this.#allocator.chosen;
    if (choice === CHOICE_JOB && job) {
      agents.job[i] = job.id;
      agents.item[i] = job.target;
      agents.tripStart[i] = ctx.simMs;
      if (job.kind === 'tendAphids') {
        agents.task[i] = TASK_TEND;
        this.#goToAphids(i);
      } else if (job.kind === 'cleanNest') {
        agents.task[i] = TASK_CLEAN;
        this.#goToWaste(i);
      } else {
        agents.task[i] = TASK_HAUL;
        this.#goToFood(i, ctx);
      }
    } else if (choice === CHOICE_NURSE && this.#nurse(i, ctx)) {
      agents.task[i] = TASK_NURSE;
    } else if (choice === CHOICE_SCOUT) {
      agents.task[i] = TASK_SCOUT;
      const [least, most] = this.#balance.scout.patrolWaypoints;
      agents.patrolLeft[i] = least + this.#rng.int(most - least + 1);
      this.#patrolOn(i, ctx, true);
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

  /**
   * Off to the next waypoint: the first of a patrol in a gather mark, if there are any;
   * otherwise one of the garden's, drawn again while it lies in an avoid mark.
   */
  #patrolOn(i: number, ctx: BrainContext, first: boolean): void {
    const agents = this.#agents;
    agents.step[i] = STEP_PATROL;
    agents.state[i] = STATE_MOVING;
    const marks = ctx.marks;
    let cell = first && marks ? this.#inGatherMark(marks) : -1;
    if (cell >= 0 && marks && this.#avoided(cell, marks)) cell = -1;
    if (cell < 0) {
      cell = this.#pick(this.#places.patrol);
      for (let k = 0; marks && k < this.#balance.scout.avoidRedraws; k++) {
        if (!this.#avoided(cell, marks)) break;
        cell = this.#pick(this.#places.patrol);
      }
    }
    this.#route.setGoal(i, REGION_SURFACE, cell, this.#rng.int(1 << 16));
  }

  /** Whether garden cell `cell` lies in an avoid mark. */
  #avoided(cell: number, marks: MarkRegistry): boolean {
    this.#surface.anchor(cell, this.#anchor, 0);
    return marks.covers('avoid', this.#anchor[0] ?? 0, this.#anchor[2] ?? 0);
  }

  /** A walkable cell at a random point in one of the gather marks, or −1 without one. */
  #inGatherMark(marks: MarkRegistry): number {
    const count = marks.count('gather');
    if (count === 0) return -1;
    const mark = marks.nth('gather', this.#rng.int(count));
    if (!mark) return -1;
    const angle = this.#rng.float() * 2 * Math.PI;
    const r = mark.radiusMm * this.#balance.scout.markSpread * Math.sqrt(this.#rng.float());
    const x = mark.x + Math.cos(angle) * r;
    const z = mark.z + Math.sin(angle) * r;
    return this.#surface.nearestWalkable(x, z, Math.ceil(mark.radiusMm / this.#surface.cellMm));
  }

  // --- walking --------------------------------------------------------------------------

  #walk(i: number, ctx: BrainContext): number {
    const agents = this.#agents;
    const moves = this.#moves;
    const step = agents.step[i] ?? STEP_WANDER;
    const loaded = (agents.carryKind[i] ?? 0) !== 0 || agents.carriedMg(i) > 0;
    const budget =
      (moves.speed[i] ?? 0) * (loaded ? this.#balance.carry.speedFactor : 1) * (ctx.dtMs / 1_000);
    if (
      (step === STEP_TO_FOOD ||
        step === STEP_APPROACH ||
        step === STEP_TO_APHIDS ||
        step === STEP_TO_WASTE) &&
      !this.#stillWanted(i, ctx)
    ) {
      this.#abort(i);
      return 0;
    }
    // Rain, or the midden marked to be avoided: the waste goes back into the nest.
    if (step === STEP_TO_MIDDEN && (ctx.sheltering || this.#middenAvoided(ctx))) {
      this.#toStore(i);
      return 0;
    }
    if (step === STEP_PATROL && ctx.sheltering) {
      this.#goHome(i);
      return 0;
    }
    if (step === STEP_APPROACH) {
      if (moves.hasTarget(i)) moves.move(i, budget);
      if (!moves.hasTarget(i)) this.#startWork(i, STEP_TAKE, ctx);
      return 1;
    }
    const status = this.#route.walk(i, budget, this.#walked, ctx.simMs, ctx.dtMs);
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
        if (agents.caste(i) === 'queen') {
          this.#rest(i, this.#balance.queenPauseMs);
        } else if (ctx.resting && !this.#allocator.keepsAwake(agents, i, ctx.bioMs)) {
          // The young keep no daily rhythm (M2-02): they stroll on and nurse when wanted.
          agents.step[i] = STEP_DOZE;
          this.#rest(i, this.#balance.dozeMs);
        } else {
          this.#rest(i, this.#balance.workerPauseMs);
        }
        break;
      case STEP_PATROL: {
        const left = (agents.patrolLeft[i] ?? 1) - 1;
        agents.patrolLeft[i] = Math.max(0, left);
        if (left > 0) this.#patrolOn(i, ctx, false);
        else this.#goHome(i);
        break;
      }
      case STEP_RETURN:
        this.#rest(i, this.#balance.scout.restMs);
        break;
      case STEP_TO_FOOD:
        this.#approach(i, ctx);
        break;
      case STEP_TO_APHIDS:
        this.#startWork(i, STEP_TEND, ctx);
        break;
      case STEP_TO_STORE:
        this.#startWork(i, STEP_UNLOAD, ctx);
        break;
      case STEP_TO_WASTE:
        this.#startWork(i, STEP_PICK_WASTE, ctx);
        break;
      case STEP_TO_MIDDEN:
        this.#startWork(i, STEP_DUMP, ctx);
        break;
      case STEP_TO_PANTRY:
        this.#startWork(i, STEP_FILL, ctx);
        break;
      case STEP_TO_BROOD:
        this.#startWork(i, STEP_FEED, ctx);
        break;
      case STEP_TO_QUEEN:
        this.#startWork(i, STEP_FEED_QUEEN, ctx);
        break;
      case STEP_FETCH_BROOD:
        this.#startWork(i, STEP_PICK_BROOD, ctx);
        break;
      case STEP_CARRY_BROOD:
        this.#startWork(i, STEP_DROP_BROOD, ctx);
        break;
      default:
        agents.state[i] = STATE_IDLE;
    }
  }

  /** No way to the goal: a scout tries another waypoint, others give up. */
  #blocked(i: number, ctx: BrainContext): void {
    const agents = this.#agents;
    if (agents.step[i] === STEP_PATROL) this.#patrolOn(i, ctx, false);
    else if (agents.step[i] === STEP_TO_STORE) this.#unload(i, ctx);
    else if (agents.step[i] === STEP_TO_MIDDEN) this.#dump(i, ctx);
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

  /**
   * A scout on patrol notices food, or a plant's aphids, nobody knows of yet; true when it
   * turned to them.
   */
  #look(i: number, ctx: BrainContext): boolean {
    this.#moves.position(i, this.#pos, 0);
    const x = this.#pos[0] ?? 0;
    const z = this.#pos[2] ?? 0;
    let found: FoodItem | null = null;
    let nearest = Number.POSITIVE_INFINITY;
    const marks = ctx.marks;
    for (const item of ctx.food.items) {
      if (item.spoiled || item.eaten || this.#jobs.find('haul', item.id)) continue;
      if (marks?.covers('avoid', item.x, item.z)) continue;
      const distance = Math.hypot(item.x - x, item.z - z) - this.#planner.radiusOf(item);
      if (distance <= this.#balance.scout.detectMm && distance < nearest) {
        found = item;
        nearest = distance;
      }
    }
    const agents = this.#agents;
    if (found) {
      agents.item[i] = found.id;
      agents.tripStart[i] = ctx.simMs;
      this.#goToFood(i, ctx);
      return true;
    }
    const plants = this.#places.plants;
    for (let p = 0; p < plants.length; p++) {
      const plant = plants[p];
      const herd = ctx.aphids?.byPlant(p);
      if (!plant || !herd || herd.known || marks?.covers('avoid', plant.x, plant.z)) continue;
      if (Math.hypot(plant.x - x, plant.z - z) - plant.reachMm > this.#balance.scout.detectMm) {
        continue;
      }
      // One scout brings the news; the others go on looking for food.
      if (agents.findersAt(p) > 0) continue;
      // Up to the aphids, to bring home the news with a crop of their honeydew.
      agents.task[i] = TASK_TEND;
      agents.job[i] = -1;
      agents.item[i] = p;
      agents.tripStart[i] = ctx.simMs;
      this.#goToAphids(i);
      return true;
    }
    return false;
  }

  // --- at the aphids --------------------------------------------------------------------

  #goToAphids(i: number): void {
    const agents = this.#agents;
    const plant = this.#places.plants[agents.item[i] ?? -1];
    if (!plant) {
      this.#abort(i);
      return;
    }
    agents.step[i] = STEP_TO_APHIDS;
    agents.state[i] = STATE_MOVING;
    this.#route.setGoal(i, plant.region, this.#pick(plant.aphidCells), this.#rng.int(1 << 16));
  }

  /**
   * After a round of tending: it drinks what honeydew waits, up to a full crop. A full crop
   * (or a long enough wait) sends it home; otherwise it tends another round.
   */
  #tendRound(i: number, ctx: BrainContext): void {
    const agents = this.#agents;
    const full = this.#planner.tripMg('honeydew');
    const have = agents.carry[i * CARRY_STRIDE + CARRY_SUGAR] ?? 0;
    const want = this.#balance.carry.cropMg * Math.max(0, 1 - have / full);
    if (want > 0) {
      const got = this.#ops.milkAphids(agents.item[i] ?? -1, want, this.#load);
      if (got > 0) {
        agents.carryKind[i] = carryCode('honeydew');
        agents.carry[i * CARRY_STRIDE + CARRY_SUGAR] = have + got;
      }
    }
    const now = agents.carry[i * CARRY_STRIDE + CARRY_SUGAR] ?? 0;
    const tend = this.#balance.tend;
    const late = ctx.simMs - (agents.tripStart[i] ?? 0) >= tend.maxTripMs;
    if (now < full * tend.fullShare && !late) {
      agents.timerMs[i] = tend.roundMs;
      return;
    }
    if (now <= 0) {
      // Nothing to bring home: it decides afresh where it stands.
      this.#abort(i);
      return;
    }
    // Loaded, it frees its place at the aphids; it asks for one again when it is back.
    this.#leavePlace(i);
    this.#toStore(i);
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
    if (step === STEP_TEND) {
      agents.timerMs[i] = this.#balance.tend.roundMs;
      return;
    }
    if (step === STEP_PICK_WASTE || step === STEP_DUMP) {
      const { pickMs, dumpMs } = this.#balance.clean;
      agents.timerMs[i] = step === STEP_DUMP ? dumpMs : pickMs;
      return;
    }
    const nurse = this.#balance.nurse;
    if (step === STEP_FILL) {
      agents.timerMs[i] = nurse.fillMs;
      return;
    }
    if (step === STEP_FEED) {
      agents.timerMs[i] = nurse.feedMs;
      return;
    }
    if (step === STEP_FEED_QUEEN) {
      agents.timerMs[i] = nurse.feedQueenMs;
      return;
    }
    if (step === STEP_PICK_BROOD || step === STEP_DROP_BROOD) {
      agents.timerMs[i] = step === STEP_PICK_BROOD ? nurse.pickMs : nurse.dropMs;
      return;
    }
    const item = ctx.food.byId(agents.item[i] ?? -1);
    // Drinking a crop full takes longer than cutting off a bite.
    agents.timerMs[i] =
      item && this.#planner.carryOf(item.kind) === 'crop' ? work.drinkMs : work.biteMs;
  }

  #faceWork(i: number, ctx: BrainContext): void {
    const agents = this.#agents;
    if (agents.step[i] === STEP_FEED_QUEEN) {
      const queen = this.#queenSlot();
      if (queen >= 0) {
        this.#moves.position(queen, this.#pos, 0);
        this.#moves.face(i, this.#pos[0] ?? 0, this.#pos[2] ?? 0);
      }
      return;
    }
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
    if (agents.step[i] === STEP_TEND) {
      if (this.#stillWanted(i, ctx)) this.#tendRound(i, ctx);
      else this.#abort(i);
      return;
    }
    if (agents.step[i] === STEP_PICK_WASTE) {
      this.#pickWaste(i, ctx);
      return;
    }
    if (agents.step[i] === STEP_DUMP) {
      this.#dump(i, ctx);
      return;
    }
    switch (agents.step[i]) {
      case STEP_FILL:
        this.#toFeed(i, ctx);
        return;
      case STEP_FEED:
      case STEP_FEED_QUEEN:
        // A round done: it asks the allocator again, and nurses on while it is wanted.
        agents.state[i] = STATE_IDLE;
        return;
      case STEP_PICK_BROOD:
        this.#pickBrood(i, ctx);
        return;
      case STEP_DROP_BROOD:
        this.#dropBrood(i, ctx);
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
    const at = i * CARRY_STRIDE;
    agents.carry[at + CARRY_SUGAR] = this.#load.sugarMg;
    agents.carry[at + CARRY_PROTEIN] = this.#load.proteinMg;
    agents.carry[at + CARRY_WATER] = this.#load.waterMg;
    // The husk, the shell, the crumbs: they go home with the bite and stay there as waste.
    agents.carry[at + CARRY_WASTE] = this.#planner.wasteOf(kind, taken);
    // Loaded, it frees its place at the food; it asks for one again when it is back.
    this.#leavePlace(i);
    this.#toStore(i);
  }

  /** Gives back its place on the job, keeping what the trip is about. */
  #leavePlace(i: number): void {
    const agents = this.#agents;
    const job = this.#jobs.byId(agents.job[i] ?? -1);
    if (job && job.taken > 0) this.#jobs.release(job);
    agents.job[i] = -1;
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
    const at = i * CARRY_STRIDE;
    const sugar = agents.carry[at + CARRY_SUGAR] ?? 0;
    const protein = agents.carry[at + CARRY_PROTEIN] ?? 0;
    const water = agents.carry[at + CARRY_WATER] ?? 0;
    this.#ops.depositToStore('sugar', mg(sugar));
    this.#ops.depositToStore('protein', mg(protein));
    this.#ops.depositToStore('water', mg(water));
    this.#ops.depositWaste(mg(agents.carry[at + CARRY_WASTE] ?? 0));
    const brought = sugar + protein + water > 0;
    agents.dropLoad(i);
    const tending = agents.task[i] === TASK_TEND;
    if (brought) {
      this.#trips.record(
        tending ? 'tendAphids' : 'haul',
        Math.max(0, ctx.simMs - (agents.tripStart[i] ?? 0)),
      );
    }
    if (tending) {
      this.#backToAphids(i, ctx);
      return;
    }

    const item = ctx.food.byId(agents.item[i] ?? -1);
    const usable = item !== null && !item.spoiled && !item.eaten;
    if (agents.task[i] === TASK_SCOUT && item && usable) {
      this.#recruit(i, item, ctx);
      return;
    }
    const job = item && usable ? this.#jobs.find('haul', item.id) : null;
    // With nobody scouting it goes back to the allocator, which sends one out again.
    const scouting = agents.countTask(TASK_SCOUT) > 0;
    if (
      agents.task[i] === TASK_HAUL &&
      scouting &&
      job &&
      this.#allocator.keeps(agents, i, 'forage', ctx.colony, this.#jobs, ctx) &&
      this.#jobs.claim(job)
    ) {
      // Another trip to the same food, while it has a place free.
      agents.job[i] = job.id;
      agents.tripStart[i] = ctx.simMs;
      this.#goToFood(i, ctx);
      return;
    }
    this.#leaveJob(i);
    agents.state[i] = STATE_IDLE;
  }

  /**
   * Back from the aphids: a finder's news makes them known and posts their job; then it goes
   * again while they have a place free (and someone still scouts), or decides afresh.
   */
  #backToAphids(i: number, ctx: BrainContext): void {
    const agents = this.#agents;
    const plant = agents.item[i] ?? -1;
    const herd = ctx.aphids?.byPlant(plant) ?? null;
    const place = this.#places.plants[plant];
    const avoided = place !== undefined && ctx.marks?.covers('avoid', place.x, place.z) === true;
    let job = herd ? this.#jobs.find('tendAphids', plant) : null;
    let finder = false;
    if (herd && !job && herd.known === false) {
      herd.discover();
      ctx.aphids?.touch();
      ctx.events.emit({ type: 'AphidsFound', plant });
      finder = true;
    }
    if (herd?.known && !job && !avoided) {
      job = this.#jobs.post('tendAphids', plant, this.#planner.tendSlotsFor(herd));
    }
    const scouting = agents.countTask(TASK_SCOUT) > 0;
    if (
      job &&
      !avoided &&
      (finder || scouting) &&
      this.#allocator.keeps(agents, i, 'tend', ctx.colony, this.#jobs, ctx) &&
      this.#jobs.claim(job)
    ) {
      agents.job[i] = job.id;
      agents.tripStart[i] = ctx.simMs;
      this.#goToAphids(i);
      return;
    }
    this.#leaveJob(i);
    agents.task[i] = TASK_NEST;
    agents.state[i] = STATE_IDLE;
  }

  /** The scout's news: the colony now knows the food, and the scout leads the way back. */
  #recruit(i: number, item: FoodItem, ctx: BrainContext): void {
    const agents = this.#agents;
    let job = this.#jobs.find('haul', item.id);
    // Marked to be avoided while the scout was away: no news to give.
    if (!job && ctx.marks?.covers('avoid', item.x, item.z)) {
      agents.task[i] = TASK_NEST;
      agents.item[i] = -1;
      agents.state[i] = STATE_IDLE;
      return;
    }
    if (!job) {
      job = this.#jobs.post('haul', item.id, this.#planner.slotsFor(item));
      ctx.events.emit({ type: 'FoodFound', id: item.id, kind: item.kind });
    }
    if (
      this.#allocator.keeps(agents, i, 'forage', ctx.colony, this.#jobs, ctx) &&
      this.#jobs.claim(job)
    ) {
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

  // --- cleaning (M1-10) -----------------------------------------------------------------

  /** To the store chamber, where the nest's waste lies. */
  #goToWaste(i: number): void {
    const agents = this.#agents;
    agents.step[i] = STEP_TO_WASTE;
    agents.state[i] = STATE_MOVING;
    this.#route.setGoal(i, REGION_NEST, this.#pick(this.#places.store), this.#rng.int(1 << 16));
  }

  /** Picks up a load of waste and takes it out; with none left, it is done. */
  #pickWaste(i: number, ctx: BrainContext): void {
    const agents = this.#agents;
    if (!this.#stillWanted(i, ctx)) {
      this.#abort(i);
      return;
    }
    const taken = this.#ops.takeWaste(mg(this.#balance.clean.loadMg));
    if (taken <= 0) {
      this.#abort(i);
      return;
    }
    agents.carryKind[i] = CARRY_WASTE_CODE;
    agents.carry[i * CARRY_STRIDE + CARRY_WASTE] = taken;
    this.#leavePlace(i);
    this.#toMidden(i);
  }

  #toMidden(i: number): void {
    const agents = this.#agents;
    const midden = this.#places.midden;
    if (!midden || midden.cells.length === 0) {
      this.#toStore(i);
      return;
    }
    agents.step[i] = STEP_TO_MIDDEN;
    agents.state[i] = STATE_MOVING;
    this.#route.setGoal(i, REGION_SURFACE, this.#pick(midden.cells), this.#rng.int(1 << 16));
  }

  /**
   * Drops the load on the midden; then back for another while the nest needs cleaning and
   * the share has room, or home.
   */
  #dump(i: number, ctx: BrainContext): void {
    const agents = this.#agents;
    const at = i * CARRY_STRIDE;
    const load = agents.carry[at + CARRY_WASTE] ?? 0;
    this.#ops.dumpWaste(mg(load));
    agents.dropLoad(i);
    if (load > 0) {
      this.#trips.record('cleanNest', Math.max(0, ctx.simMs - (agents.tripStart[i] ?? 0)));
    }
    const job = this.#jobs.find('cleanNest', 0);
    if (
      job &&
      !this.#middenAvoided(ctx) &&
      this.#allocator.keeps(agents, i, 'clean', ctx.colony, this.#jobs, ctx) &&
      this.#jobs.claim(job)
    ) {
      agents.job[i] = job.id;
      agents.tripStart[i] = ctx.simMs;
      this.#goToWaste(i);
      return;
    }
    this.#leaveJob(i);
    agents.task[i] = TASK_NEST;
    this.#goHome(i);
  }

  #middenAvoided(ctx: BrainContext): boolean {
    const midden = this.#places.midden;
    return (
      midden !== null &&
      midden !== undefined &&
      ctx.marks?.covers('avoid', midden.x, midden.z) === true
    );
  }

  // --- nursing (M2-02) ------------------------------------------------------------------

  /**
   * Counts the nurses at work and tells the brood how well they keep up with the young and
   * the queen (`Brood.care`). After every tick, so the rules always see the colony as it is.
   */
  census(colony: Colony): void {
    const agents = this.#agents;
    const nurses = agents.countTask(TASK_NURSE);
    colony.brood.setNursing(nurses, this.#allocator.nursesWanted(colony));
  }

  /**
   * Starts a nurse's round; false when the nest has no brood chambers. While young lie in the
   * wrong chamber, up to `carryShare` of the nurses carry them; the others fetch food from the
   * store chamber (while it holds any) and feed the larvae or the queen.
   */
  #nurse(i: number, ctx: BrainContext): boolean {
    const places = this.#places.brood;
    if (!places || places.length === 0) return false;
    const agents = this.#agents;
    const brood = ctx.colony.brood;
    const k = brood.misplaced();
    if (
      k >= 0 &&
      this.#carriers(i) < Math.max(1, Math.ceil(brood.nurses * this.#balance.nurse.carryShare))
    ) {
      const zone = brood.zoneAt(k);
      const cell = this.#broodCell(zone, brood.stageAt(k));
      if (cell >= 0) {
        agents.item[i] = zone;
        agents.step[i] = STEP_FETCH_BROOD;
        agents.state[i] = STATE_MOVING;
        this.#route.setGoal(i, REGION_NEST, cell, this.#rng.int(1 << 16));
        return true;
      }
    }
    const { stores } = ctx.colony;
    if (stores.amount('sugar') + stores.amount('protein') > 0) {
      agents.item[i] = -1;
      agents.step[i] = STEP_TO_PANTRY;
      agents.state[i] = STATE_MOVING;
      this.#route.setGoal(i, REGION_NEST, this.#pick(this.#places.store), this.#rng.int(1 << 16));
      return true;
    }
    // Nothing in the stores: it still licks the young clean and keeps the queen company.
    this.#toFeed(i, ctx);
    return true;
  }

  /**
   * With a crop full of food (or none to be had): to the queen while she has fewer nurses
   * than her own, otherwise to the larvae (the chamber with the most), or the eggs, or the
   * pupae, to lick them clean.
   */
  #toFeed(i: number, ctx: BrainContext): void {
    const agents = this.#agents;
    const queen = this.#queenSlot();
    if (queen >= 0 && this.#withQueen(i) < this.#balance.nurse.queenNurses) {
      agents.step[i] = STEP_TO_QUEEN;
      agents.state[i] = STATE_MOVING;
      this.#route.setGoal(i, REGION_NEST, this.#moves.cell[queen] ?? 0, this.#rng.int(1 << 16));
      return;
    }
    const brood = ctx.colony.brood;
    for (const stage of FEED_ORDER) {
      const zone = this.#mostIn(brood, stage);
      const cell = zone >= 0 ? this.#broodCell(zone, stage) : -1;
      if (cell < 0) continue;
      agents.item[i] = zone;
      agents.step[i] = STEP_TO_BROOD;
      agents.state[i] = STATE_MOVING;
      this.#route.setGoal(i, REGION_NEST, cell, this.#rng.int(1 << 16));
      return;
    }
    if (queen >= 0) {
      agents.step[i] = STEP_TO_QUEEN;
      agents.state[i] = STATE_MOVING;
      this.#route.setGoal(i, REGION_NEST, this.#moves.cell[queen] ?? 0, this.#rng.int(1 << 16));
      return;
    }
    agents.state[i] = STATE_IDLE;
  }

  /**
   * Picks up young that lie in the wrong chamber here (a packet of eggs, or one larva or
   * pupa) and carries them to their stage's chamber. They still count where they were until
   * they are put down, so nothing is lost if the carrier gives up. Nothing to pick up: done.
   */
  #pickBrood(i: number, ctx: BrainContext): void {
    const agents = this.#agents;
    const brood = ctx.colony.brood;
    const from = agents.item[i] ?? -1;
    let stage = -1;
    for (let k = 0; k < brood.size && stage < 0; k++) {
      const site = brood.siteOf(brood.stageAt(k));
      if (brood.zoneAt(k) === from && site >= 0 && site !== from) stage = brood.stageAt(k);
    }
    const cell = stage >= 0 ? this.#broodCell(brood.siteOf(stage), stage) : -1;
    if (cell < 0) {
      agents.state[i] = STATE_IDLE;
      return;
    }
    agents.carryKind[i] = broodCarryCode(stage);
    agents.step[i] = STEP_CARRY_BROOD;
    agents.state[i] = STATE_MOVING;
    this.#route.setGoal(i, REGION_NEST, cell, this.#rng.int(1 << 16));
  }

  /** Puts the young down in the chamber it carried them to: now they lie there. */
  #dropBrood(i: number, ctx: BrainContext): void {
    const agents = this.#agents;
    const stage = carriedStage(agents.carryKind[i] ?? 0);
    const to = this.#zoneOf(this.#route.goalCell[i] ?? -1, stage);
    if (stage >= 0 && to >= 0) {
      const n = this.#balance.nurse.carry[BROOD_STAGES[stage] ?? 'egg'];
      ctx.colony.brood.move(stage, agents.item[i] ?? -1, to, n);
    }
    agents.dropLoad(i);
    agents.item[i] = -1;
    agents.state[i] = STATE_IDLE;
  }

  /** A floor cell by `stage`'s pile in brood chamber `zone`, or −1. */
  #broodCell(zone: number, stage: number): number {
    const place = this.#places.brood?.[zone];
    const cells = place?.cells[BROOD_STAGES[stage] ?? 'egg'];
    return cells && cells.length > 0 ? this.#pick(cells) : -1;
  }

  /** The brood chamber whose `stage` pile has cell `cell`, or −1. */
  #zoneOf(cell: number, stage: number): number {
    const places = this.#places.brood ?? [];
    const kind = BROOD_STAGES[stage];
    if (!kind) return -1;
    for (let z = 0; z < places.length; z++) {
      if (places[z]?.cells[kind].includes(cell)) return z;
    }
    return -1;
  }

  /** The brood chamber with the most young of `stage`, or −1 without any. */
  #mostIn(brood: Colony['brood'], stage: number): number {
    const places = this.#places.brood ?? [];
    let best = -1;
    let most = 0;
    for (let z = 0; z < places.length; z++) {
      if (!places[z]) continue;
      const n = brood.countIn(stage, z);
      if (n > most) {
        best = z;
        most = n;
      }
    }
    return best;
  }

  /** Nurses but `i` carrying the young now. */
  #carriers(i: number): number {
    const agents = this.#agents;
    let n = 0;
    for (let j = 0; j < agents.count; j++) {
      if (j === i || agents.task[j] !== TASK_NURSE) continue;
      const step = agents.step[j];
      if (
        step === STEP_FETCH_BROOD ||
        step === STEP_PICK_BROOD ||
        step === STEP_CARRY_BROOD ||
        step === STEP_DROP_BROOD
      ) {
        n++;
      }
    }
    return n;
  }

  /** Nurses but `i` on their way to the queen or feeding her. */
  #withQueen(i: number): number {
    const agents = this.#agents;
    let n = 0;
    for (let j = 0; j < agents.count; j++) {
      if (j === i || agents.task[j] !== TASK_NURSE) continue;
      const step = agents.step[j];
      if (step === STEP_TO_QUEEN || step === STEP_FEED_QUEEN) n++;
    }
    return n;
  }

  /** The queen's slot, or −1. */
  #queenSlot(): number {
    const agents = this.#agents;
    for (let j = 0; j < agents.count; j++) if (agents.caste(j) === 'queen') return j;
    return -1;
  }

  // --- giving up ------------------------------------------------------------------------

  /**
   * Whether the food or aphids an ant goes for (or works at) are still there, still its job,
   * and not marked to be avoided; for a cleaner, whether the nest still needs it and the
   * midden is not to be avoided. Nothing is while it rains.
   */
  #stillWanted(i: number, ctx: BrainContext): boolean {
    if (ctx.sheltering) return false;
    const agents = this.#agents;
    const marks = ctx.marks;
    if (agents.task[i] === TASK_CLEAN) {
      return !this.#middenAvoided(ctx) && this.#jobs.byId(agents.job[i] ?? -1) !== null;
    }
    if (agents.task[i] === TASK_TEND) {
      const plant = agents.item[i] ?? -1;
      if (!ctx.aphids?.byPlant(plant)) return false;
      const place = this.#places.plants[plant];
      if (place && marks?.covers('avoid', place.x, place.z)) return false;
      // A finder has no job yet.
      const job = agents.job[i] ?? -1;
      return job < 0 || this.#jobs.byId(job) !== null;
    }
    const item = ctx.food.byId(agents.item[i] ?? -1);
    if (!item || item.spoiled || item.eaten) return false;
    if (marks?.covers('avoid', item.x, item.z)) return false;
    return agents.task[i] !== TASK_HAUL || this.#jobs.byId(agents.job[i] ?? -1) !== null;
  }

  /**
   * Gives up the trip: what it carries still goes home (a cleaner's waste back into the
   * nest); otherwise it decides anew.
   */
  #abort(i: number): void {
    const agents = this.#agents;
    this.#leaveJob(i);
    // A young one a nurse carries is still counted where it was picked up (M2-02).
    if (carriedStage(agents.carryKind[i] ?? 0) >= 0) agents.dropLoad(i);
    if (agents.carriedMg(i) > 0) {
      const task = agents.task[i];
      if (task !== TASK_TEND && task !== TASK_CLEAN) agents.task[i] = TASK_HAUL;
      this.#toStore(i);
      return;
    }
    agents.task[i] = TASK_NEST;
    agents.state[i] = STATE_IDLE;
    this.#moves.clearTarget(i);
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
