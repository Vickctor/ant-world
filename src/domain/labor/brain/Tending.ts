import type { FoodLoad } from '../../world/FoodItem';
import {
  CARRY_STRIDE,
  CARRY_SUGAR,
  carryCode,
  STATE_IDLE,
  STEP_TEND,
  STEP_TO_APHIDS,
  TASK_NEST,
  TASK_SCOUT,
} from '../AntAgents';
import type { DemandPlanner } from '../DemandPlanner';
import type { LaborAllocator } from '../LaborAllocator';
import type { WorldOps } from '../WorldOps';
import type { AphidCarrying } from './AphidCarrying';
import type { BrainContext } from './BrainContext';
import type { BrainKit } from './BrainKit';
import type { Errand } from './Errand';

/**
 * Tending aphids (M1-07): up the plant to them, rounds of drumming until the crop is full of
 * honeydew (or the trip grows long), home with it (`Delivery`), and back while they have a
 * place free. A scout that finds them brings the news home with a crop full.
 */
export class Tending implements Errand {
  readonly steps = [STEP_TO_APHIDS, STEP_TEND] as const;
  readonly #kit: BrainKit;
  readonly #allocator: LaborAllocator;
  readonly #planner: DemandPlanner;
  readonly #ops: WorldOps;
  readonly #carrying: AphidCarrying;
  readonly #load: FoodLoad = { sugarMg: 0, proteinMg: 0, waterMg: 0 };

  constructor(parts: {
    readonly kit: BrainKit;
    readonly allocator: LaborAllocator;
    readonly planner: DemandPlanner;
    readonly ops: WorldOps;
    readonly carrying: AphidCarrying;
  }) {
    this.#kit = parts.kit;
    this.#allocator = parts.allocator;
    this.#planner = parts.planner;
    this.#ops = parts.ops;
    this.#carrying = parts.carrying;
  }

  /** Up to the aphids of plant `agents.item[i]`. */
  goToAphids(i: number): void {
    const kit = this.#kit;
    const plant = kit.places.plants[kit.agents.item[i] ?? -1];
    if (!plant) {
      kit.abort(i);
      return;
    }
    kit.goTo(i, STEP_TO_APHIDS, plant.region, kit.pick(plant.aphidCells));
  }

  /**
   * Whether the aphids it goes for (or tends) are still there, still its job, and not marked
   * to be avoided. Nothing is while it rains.
   */
  wanted(i: number, ctx: BrainContext): boolean {
    if (ctx.sheltering) return false;
    const kit = this.#kit;
    const plant = kit.agents.item[i] ?? -1;
    if (!ctx.aphids?.byPlant(plant)) return false;
    const place = kit.places.plants[plant];
    if (place && ctx.marks?.covers('avoid', place.x, place.z)) return false;
    // A finder has no job yet.
    const job = kit.agents.job[i] ?? -1;
    return job < 0 || kit.jobs.byId(job) !== null;
  }

  walk(i: number, _step: number, budget: number, ctx: BrainContext): number {
    if (this.wanted(i, ctx)) return this.#kit.follow(i, budget, ctx, this);
    this.#kit.abort(i);
    return 0;
  }

  arrive(i: number): void {
    this.#kit.work(i, STEP_TEND, this.#kit.balance.tend.roundMs);
  }

  blocked(i: number): void {
    this.#kit.abort(i);
  }

  face(): void {}

  finish(i: number, _step: number, ctx: BrainContext): void {
    if (this.wanted(i, ctx)) this.#round(i, ctx);
    else this.#kit.abort(i);
  }

  /**
   * Back from the aphids: a finder's news makes them known and posts their job; then it goes
   * again while they have a place free (and someone still scouts), or decides afresh.
   */
  back(i: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const agents = kit.agents;
    const plant = agents.item[i] ?? -1;
    const herd = ctx.aphids?.byPlant(plant) ?? null;
    const place = kit.places.plants[plant];
    const avoided = place !== undefined && ctx.marks?.covers('avoid', place.x, place.z) === true;
    let job = herd ? kit.jobs.find('tendAphids', plant) : null;
    let finder = false;
    if (herd && !job && herd.known === false) {
      herd.discover();
      ctx.aphids?.touch();
      ctx.events.emit({ type: 'AphidsFound', plant });
      finder = true;
    }
    if (herd?.known && !job && !avoided) {
      job = kit.jobs.post('tendAphids', plant, this.#planner.tendSlotsFor(herd));
    }
    const scouting = agents.countTask(TASK_SCOUT) > 0;
    if (
      job &&
      !avoided &&
      (finder || scouting) &&
      this.#allocator.keeps(agents, i, 'tend', ctx.colony, kit.jobs, ctx) &&
      kit.jobs.claim(job)
    ) {
      agents.job[i] = job.id;
      agents.tripStart[i] = ctx.simMs;
      this.goToAphids(i);
      return;
    }
    kit.leaveJob(i);
    agents.task[i] = TASK_NEST;
    agents.state[i] = STATE_IDLE;
  }

  /**
   * After a round of tending: it drinks what honeydew waits, up to a full crop. A full crop
   * (or a long enough wait) sends it home; otherwise it tends another round. With its crop
   * still empty it may carry an aphid to a new plant instead (M2-08c).
   */
  #round(i: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const agents = kit.agents;
    const full = this.#planner.tripMg('honeydew');
    const have = agents.carry[i * CARRY_STRIDE + CARRY_SUGAR] ?? 0;
    if (have <= 0 && this.#carrying.pickUp(i, agents.item[i] ?? -1, ctx)) return;
    const want = kit.balance.carry.cropMg * Math.max(0, 1 - have / full);
    if (want > 0) {
      const got = this.#ops.milkAphids(agents.item[i] ?? -1, want, this.#load);
      if (got > 0) {
        agents.carryKind[i] = carryCode('honeydew');
        agents.carry[i * CARRY_STRIDE + CARRY_SUGAR] = have + got;
      }
    }
    const now = agents.carry[i * CARRY_STRIDE + CARRY_SUGAR] ?? 0;
    const tend = kit.balance.tend;
    const late = ctx.simMs - (agents.tripStart[i] ?? 0) >= tend.maxTripMs;
    if (now < full * tend.fullShare && !late) {
      agents.timerMs[i] = tend.roundMs;
      return;
    }
    if (now <= 0) {
      // Nothing to bring home: it decides afresh where it stands.
      kit.abort(i);
      return;
    }
    // Loaded, it frees its place at the aphids; it asks for one again when it is back.
    kit.leavePlace(i);
    kit.toStore(i);
  }
}
