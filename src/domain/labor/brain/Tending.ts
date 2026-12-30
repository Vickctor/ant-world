import type { FoodLoad } from '../../world/FoodItem';
import {
  CARRY_PROTEIN,
  CARRY_STRIDE,
  CARRY_SUGAR,
  CARRY_WASTE,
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
import { AphidPlaces } from './AphidPlaces';
import { aphidsWanted } from './aphidTrip';
import type { BarnBuilding } from './BarnBuilding';
import type { BrainContext } from './BrainContext';
import type { BrainKit } from './BrainKit';
import type { EggCarrying } from './EggCarrying';
import type { Errand } from './Errand';
import { aphidNews } from './news';

/** An aphid in its mandibles: one carried home as protein looks like one carried to a plant. */
const CARRY_APHID = carryCode('aphid');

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
  readonly #barn: BarnBuilding;
  readonly #eggs: EggCarrying;
  readonly #beside: AphidPlaces;
  readonly #load: FoodLoad = { sugarMg: 0, proteinMg: 0, waterMg: 0, materialMg: 0 };

  constructor(parts: {
    readonly kit: BrainKit;
    readonly allocator: LaborAllocator;
    readonly planner: DemandPlanner;
    readonly ops: WorldOps;
    readonly carrying: AphidCarrying;
    readonly barn: BarnBuilding;
    readonly eggs: EggCarrying;
  }) {
    this.#kit = parts.kit;
    this.#allocator = parts.allocator;
    this.#planner = parts.planner;
    this.#ops = parts.ops;
    this.#carrying = parts.carrying;
    this.#barn = parts.barn;
    this.#eggs = parts.eggs;
    this.#beside = new AphidPlaces(parts.kit);
  }

  /** Up to one of the aphids of plant `agents.item[i]`. */
  goToAphids(i: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const plant = kit.places.plants[kit.agents.item[i] ?? -1];
    if (!plant) {
      kit.abort(i);
      return;
    }
    const cell = this.#beside.beside(i, plant, kit.pick(plant.aphidCells), ctx);
    kit.goTo(i, STEP_TO_APHIDS, plant.region, cell);
  }

  /**
   * Off to the aphids of plant `agents.item[i]` to work there: with an egg of theirs from the
   * nest (M10-01), or a pellet for their barn while the colony builds it (M3-02b).
   */
  setOut(i: number, ctx: BrainContext): void {
    if (!this.#eggs.takeOut(i, ctx) && !this.#barn.setOut(i, ctx)) this.goToAphids(i, ctx);
  }

  walk(i: number, _step: number, budget: number, ctx: BrainContext): number {
    if (aphidsWanted(this.#kit, i, ctx)) return this.#kit.follow(i, budget, ctx, this);
    this.#kit.abort(i);
    return 0;
  }

  arrive(i: number, _step: number, ctx: BrainContext): void {
    const { roundTime } = ctx.colony.projects.skills;
    this.#kit.work(i, STEP_TEND, this.#kit.balance.tend.roundMs * roundTime);
  }

  blocked(i: number): void {
    this.#kit.abort(i);
  }

  face(i: number, _step: number, ctx: BrainContext): void {
    this.#beside.face(i, ctx);
  }

  finish(i: number, _step: number, ctx: BrainContext): void {
    if (aphidsWanted(this.#kit, i, ctx)) this.#round(i, ctx);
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
    const finder = herd && ctx.aphids && !job ? aphidNews(herd, ctx.aphids, ctx.events) : false;
    if (herd?.known && !job && !avoided) {
      job = kit.jobs.post('tendAphids', plant, this.#planner.tendSlotsFor(herd));
    }
    const scouting = agents.countTask(TASK_SCOUT) > 0;
    if (
      job &&
      !avoided &&
      (finder || scouting) &&
      this.#allocator.keeps(agents, i, 'tend', ctx.colony, ctx) &&
      kit.jobs.claim(job)
    ) {
      agents.job[i] = job.id;
      agents.tripStart[i] = ctx.simMs;
      this.setOut(i, ctx);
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
    if (have <= 0 && this.#takeAlong(i, ctx)) return;
    const want = this.#planner.cropMg() * Math.max(0, 1 - have / full);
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
      agents.timerMs[i] = tend.roundMs * ctx.colony.projects.skills.roundTime;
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

  /**
   * With its crop still empty it may go off with something in its mandibles instead: an aphid
   * for the new plant, an egg for the nest (M10-01), or an aphid to eat; whether it did.
   */
  #takeAlong(i: number, ctx: BrainContext): boolean {
    const plant = this.#kit.agents.item[i] ?? -1;
    return this.#carrying.pickUp(i, plant, ctx) || this.#eggs.takeIn(i, ctx) || this.#eat(i, ctx);
  }

  /**
   * With its crop still empty, while the colony eats aphids (M5-02h, ADR-0102), it takes one of
   * the surplus home in its mandibles as protein; returns whether it did.
   */
  #eat(i: number, ctx: BrainContext): boolean {
    const prey = this.#planner.prey;
    const kit = this.#kit;
    const agents = kit.agents;
    const herd = ctx.aphids?.byPlant(agents.item[i] ?? -1) ?? null;
    if (!prey || !herd || prey.spare(ctx.colony, ctx.shares ?? null, herd) < 1) return false;
    herd.give(1);
    ctx.aphids?.touch();
    agents.carryKind[i] = CARRY_APHID;
    agents.carry[i * CARRY_STRIDE + CARRY_PROTEIN] = prey.proteinMg;
    agents.carry[i * CARRY_STRIDE + CARRY_WASTE] = prey.wasteMg;
    kit.leavePlace(i);
    kit.toStore(i);
    return true;
  }
}
