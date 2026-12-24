import type { DepotStore } from '../../works/DepotStore';
import type { FoodItem, FoodLoad } from '../../world/FoodItem';
import { REGION_SURFACE } from '../../world/Region';
import {
  CARRY_PROTEIN,
  CARRY_STRIDE,
  CARRY_SUGAR,
  CARRY_WASTE,
  CARRY_WATER,
  carryCode,
  looksForFood,
  STATE_IDLE,
  STATE_MOVING,
  STEP_APPROACH,
  STEP_TAKE,
  STEP_TO_FOOD,
  TASK_HAUL,
  TASK_NEST,
  TASK_RALLY,
  TASK_SCOUT,
} from '../AntAgents';
import type { DemandPlanner } from '../DemandPlanner';
import { keptIn } from '../dryWays';
import type { LaborAllocator } from '../LaborAllocator';
import type { WorldOps } from '../WorldOps';
import type { BrainContext } from './BrainContext';
import type { BrainKit } from './BrainKit';
import { Depositing } from './Depositing';
import type { Errand } from './Errand';
import { farAt, type SurfaceCells } from './LaborPlaces';
import { foodNews } from './news';
import { onDuty } from './onDuty';

/** How far off the line from the food a worker settles at its edge (radians, either way). */
const SPREAD_RAD = 0.75;
/** How far round food in the 20 m forest a free coarse cell is looked for (cells). */
const FAR_SEARCH = 2;

/**
 * Fetching food from the garden (M1-06): out to a piece, a place at its edge, a bite or a crop
 * full, and home with it (`Delivery`). A scout's news posts the job (recruitment); a hauler
 * goes again while the food lasts, someone still scouts, and its share has room.
 */
export class Foraging implements Errand {
  readonly steps = [STEP_TO_FOOD, STEP_APPROACH, STEP_TAKE] as const;
  readonly #kit: BrainKit;
  readonly #allocator: LaborAllocator;
  readonly #planner: DemandPlanner;
  readonly #ops: WorldOps;
  readonly #surface: SurfaceCells;
  readonly #depots: DepotStore | null;
  readonly #pos = new Float32Array(3);
  readonly #load: FoodLoad = { sugarMg: 0, proteinMg: 0, waterMg: 0, materialMg: 0 };

  constructor(parts: {
    readonly kit: BrainKit;
    readonly allocator: LaborAllocator;
    readonly planner: DemandPlanner;
    readonly ops: WorldOps;
    readonly surface: SurfaceCells;
    /** The depots in the garden (M8-03); none: every load goes home. */
    readonly depots?: DepotStore | null;
  }) {
    this.#kit = parts.kit;
    this.#allocator = parts.allocator;
    this.#planner = parts.planner;
    this.#ops = parts.ops;
    this.#surface = parts.surface;
    this.#depots = parts.depots ?? null;
  }

  /** Off to the food `agents.item[i]`, within reach of its edge. */
  goToFood(i: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const agents = kit.agents;
    const item = ctx.food.byId(agents.item[i] ?? -1);
    if (!item) {
      kit.abort(i);
      return;
    }
    const radius = this.#planner.radiusOf(item);
    const far = farAt(this.#kit.places, item.x, item.z);
    const search = far ? FAR_SEARCH : 2 + Math.ceil(radius / 5);
    const cell = (far ? far.cells : this.#surface).nearestWalkable(item.x, item.z, search);
    if (cell < 0) {
      kit.abort(i);
      return;
    }
    agents.step[i] = STEP_TO_FOOD;
    agents.state[i] = STATE_MOVING;
    // Within reach of its edge, plus a little room to step to a place of its own there.
    kit.route.setGoalNear(
      i,
      far ? far.region : REGION_SURFACE,
      cell,
      item.x,
      item.z,
      radius + kit.balance.reachMm + 4,
      kit.rng.int(1 << 16),
    );
  }

  /**
   * Whether the food it goes for (or works at) is still there, still its job, and not marked
   * to be avoided. In rain only what a covered trail leads to is (M8-02).
   */
  wanted(i: number, ctx: BrainContext): boolean {
    const agents = this.#kit.agents;
    const item = ctx.food.byId(agents.item[i] ?? -1);
    if (!item || item.spoiled || item.eaten || keptIn(ctx, item.x, item.z)) return false;
    if (ctx.marks?.covers('avoid', item.x, item.z)) return false;
    const task = agents.task[i];
    // A squad's ant comes away when it is sent elsewhere, rests or is no more (MS-05b).
    if (task === TASK_RALLY && onDuty(agents.ids[i] ?? 0, ctx)?.order.item !== item.id)
      return false;
    const onJob = task === TASK_HAUL || task === TASK_RALLY;
    return !onJob || this.#kit.jobs.byId(agents.job[i] ?? -1) !== null;
  }

  walk(i: number, step: number, budget: number, ctx: BrainContext): number {
    const kit = this.#kit;
    if (!this.wanted(i, ctx)) {
      kit.abort(i);
      return 0;
    }
    if (step !== STEP_APPROACH) return kit.follow(i, budget, ctx, this);
    const moves = kit.moves;
    if (moves.hasTarget(i)) moves.move(i, budget);
    if (!moves.hasTarget(i)) this.#startTaking(i, ctx);
    return 1;
  }

  arrive(i: number, _step: number, ctx: BrainContext): void {
    this.#approach(i, ctx);
  }

  /** No way there; a squad's ant leaves the squad, or it would try for ever (MS-05). */
  blocked(i: number, _step: number, ctx: BrainContext): void {
    const agents = this.#kit.agents;
    if (agents.task[i] === TASK_RALLY) ctx.squads?.drop(agents.ids[i] ?? 0);
    this.#kit.abort(i);
  }

  face(i: number, _step: number, ctx: BrainContext): void {
    const item = ctx.food.byId(this.#kit.agents.item[i] ?? -1);
    if (item) this.#kit.moves.face(i, item.x, item.z);
  }

  /** Cuts off a bite or drinks a crop full, and sets off home with it. */
  finish(i: number, _step: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const agents = kit.agents;
    const item = ctx.food.byId(agents.item[i] ?? -1);
    if (!item || !this.wanted(i, ctx)) {
      kit.abort(i);
      return;
    }
    const kind = item.kind;
    const load = this.#load;
    // A bigger worker carries more (M2-08: the well-fed larvae upgrade).
    // A squad's ants pull together (M5-04b).
    const { squadLoad } = ctx.colony.projects.skills;
    const together = agents.task[i] === TASK_RALLY ? squadLoad : 1;
    const freshMg = this.#planner.freshLoadMg(kind) * (agents.ants[i]?.size ?? 1) * together;
    const taken = this.#ops.takeFood(item.id, freshMg, load, ctx.events);
    if (taken <= 0) {
      kit.abort(i);
      return;
    }
    if (agents.task[i] === TASK_RALLY) this.#squadTook(i, ctx, load);
    agents.carryKind[i] = carryCode(kind);
    const at = i * CARRY_STRIDE;
    agents.carry[at + CARRY_SUGAR] = load.sugarMg;
    agents.carry[at + CARRY_PROTEIN] = load.proteinMg;
    agents.carry[at + CARRY_WATER] = load.waterMg;
    // The husk, the shell, the crumbs: they go home with the bite and stay there as waste. A rare
    // material rides in their place (M5-05a).
    agents.carry[at + CARRY_WASTE] =
      load.materialMg > 0 ? load.materialMg : this.#planner.wasteOf(kind, taken);
    // Loaded, it frees its place at the food; it asks for one again when it is back.
    kit.leavePlace(i);
    // The colony's own haulers put it down in a depot near by (M8-03); a squad brings it home.
    const depot = agents.task[i] === TASK_HAUL ? this.#depots?.taking(item) : null;
    if (!depot || !Depositing.send(kit, this.#surface, i, depot)) kit.toStore(i);
  }

  /**
   * Home with food (or anything but honeydew): a scout gives its news, a hauler goes again
   * while the food has a place free; otherwise it decides afresh.
   */
  afterUnload(i: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const agents = kit.agents;
    const item = ctx.food.byId(agents.item[i] ?? -1);
    const usable = item !== null && !item.spoiled && !item.eaten;
    if (looksForFood(agents.task[i]) && item && usable) {
      this.#recruit(i, item, ctx);
      return;
    }
    const job = item && usable ? kit.jobs.find('haul', item.id) : null;
    // With nobody scouting it goes back to the allocator, which sends one out again.
    const scouting = agents.countTask(TASK_SCOUT) > 0;
    if (
      agents.task[i] === TASK_HAUL &&
      scouting &&
      job &&
      this.#allocator.keeps(agents, i, 'forage', ctx.colony, ctx) &&
      kit.jobs.claim(job)
    ) {
      // Another trip to the same food, while it has a place free.
      agents.job[i] = job.id;
      agents.tripStart[i] = ctx.simMs;
      this.goToFood(i, ctx);
      return;
    }
    kit.leaveJob(i);
    agents.state[i] = STATE_IDLE;
  }

  /** Near the food: steps to a place at its edge, on the near side, a little apart. */
  #approach(i: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const item = ctx.food.byId(kit.agents.item[i] ?? -1);
    if (!item) {
      kit.abort(i);
      return;
    }
    const pos = this.#pos;
    kit.moves.position(i, pos, 0);
    const along = Math.atan2((pos[2] ?? 0) - item.z, (pos[0] ?? 0) - item.x);
    const angle = along + (kit.rng.float() * 2 - 1) * SPREAD_RAD;
    const distance = this.#planner.radiusOf(item) + kit.balance.reachMm;
    const x = item.x + Math.cos(angle) * distance;
    const z = item.z + Math.sin(angle) * distance;
    const cell = (farAt(this.#kit.places, x, z)?.cells ?? this.#surface).nearestWalkable(x, z, 1);
    kit.agents.step[i] = STEP_APPROACH;
    if (cell >= 0) kit.moves.aimAt(i, cell, x, z);
  }

  /** At its place by the food: drinking a crop full takes longer than cutting off a bite. */
  #startTaking(i: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const work = kit.balance.work;
    const item = ctx.food.byId(kit.agents.item[i] ?? -1);
    const crop = item !== null && this.#planner.carryOf(item.kind) === 'crop';
    const { drinkTime, biteTime } = ctx.colony.projects.skills;
    kit.work(i, STEP_TAKE, crop ? work.drinkMs * drinkTime : work.biteMs * biteTime);
  }

  /** The scout's news: the colony now knows the food, and the scout leads the way back. */
  #recruit(i: number, item: FoodItem, ctx: BrainContext): void {
    const kit = this.#kit;
    const agents = kit.agents;
    const known = kit.jobs.find('haul', item.id);
    // Marked to be avoided while the scout was away: no news to give.
    if (!known && ctx.marks?.covers('avoid', item.x, item.z)) {
      this.#giveUp(i);
      return;
    }
    const job = known ?? foodNews(kit.jobs, this.#planner, item, ctx.events);
    if (this.#allocator.keeps(agents, i, 'forage', ctx.colony, ctx) && kit.jobs.claim(job)) {
      agents.task[i] = TASK_HAUL;
      agents.job[i] = job.id;
      agents.tripStart[i] = ctx.simMs;
      this.goToFood(i, ctx);
      return;
    }
    this.#giveUp(i);
  }

  /** Ant `i` of a squad took `load`: the squad counts it, and the missions with it (M5-02g). */
  #squadTook(i: number, ctx: BrainContext, load: FoodLoad): void {
    const squad = ctx.squads?.of(this.#kit.agents.ids[i] ?? 0);
    if (!squad) return;
    squad.took(load);
    ctx.events.emit({ type: 'SquadTook', slot: squad.slot });
  }

  #giveUp(i: number): void {
    const agents = this.#kit.agents;
    agents.task[i] = TASK_NEST;
    agents.item[i] = -1;
    agents.state[i] = STATE_IDLE;
  }
}
