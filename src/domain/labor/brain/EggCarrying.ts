import type { AphidEggMove, EggWay } from '../../world/AphidEggMove';
import { eggWay } from '../../world/AphidEggMove';
import { REGION_NEST } from '../../world/Region';
import {
  carryCode,
  STEP_CARRY_EGG_IN,
  STEP_CARRY_EGG_OUT,
  STEP_DROP_EGG,
  STEP_PLACE_EGG,
  STEP_TEND,
} from '../AntAgents';
import type { BrainContext } from './BrainContext';
import type { BrainKit } from './BrainKit';
import type { Errand } from './Errand';

/** An egg in its mandibles looks like the tiny aphid it will be. */
const CARRY_EGG = carryCode('aphid');

/**
 * Carrying the aphids' eggs (M10-01): in the autumn a tender at a plant with an empty crop
 * takes an egg down into a chamber of the nest; from the spring on a tender on its way out
 * takes one back to the plant and stays to tend. The egg moves when it is put down, so an ant
 * that gives up on the way leaves the counts as they were.
 */
export class EggCarrying implements Errand {
  readonly steps = [STEP_CARRY_EGG_IN, STEP_DROP_EGG, STEP_CARRY_EGG_OUT, STEP_PLACE_EGG] as const;
  readonly #kit: BrainKit;
  readonly #move: AphidEggMove;

  constructor(kit: BrainKit, move: AphidEggMove) {
    this.#kit = kit;
    this.#move = move;
  }

  /** A tender at its plant takes an egg to the nest if one is still to go; whether it did. */
  takeIn(i: number, ctx: BrainContext): boolean {
    if (!this.#wants(i, 'in', ctx)) return false;
    const kit = this.#kit;
    kit.leavePlace(i);
    this.#pickUp(i, ctx);
    kit.goTo(i, STEP_CARRY_EGG_IN, REGION_NEST, kit.pick(this.#nursery(ctx)));
    return true;
  }

  /** A tender setting out takes an egg back to its plant if one is to go; whether it did. */
  takeOut(i: number, ctx: BrainContext): boolean {
    if (!this.#wants(i, 'out', ctx)) return false;
    const kit = this.#kit;
    const place = kit.places.plants[kit.agents.item[i] ?? -1];
    if (!place) return false;
    this.#pickUp(i, ctx);
    kit.goTo(i, STEP_CARRY_EGG_OUT, place.region, kit.pick(place.aphidCells));
    return true;
  }

  /** Lets go when the trip drags on (a crowd on the way) or, going out, when it rains. */
  walk(i: number, step: number, budget: number, ctx: BrainContext): number {
    const kit = this.#kit;
    const late = ctx.simMs - (kit.agents.tripStart[i] ?? 0) > kit.balance.tend.maxTripMs;
    const kept = step === STEP_CARRY_EGG_OUT && ctx.sheltering;
    if (!late && !kept) return kit.follow(i, budget, ctx, this);
    this.#giveUp(i);
    return 0;
  }

  arrive(i: number, step: number): void {
    const next = step === STEP_CARRY_EGG_IN ? STEP_DROP_EGG : STEP_PLACE_EGG;
    this.#kit.work(i, next, this.#kit.balance.tend.placeAphidMs);
  }

  blocked(i: number): void {
    this.#giveUp(i);
  }

  face(): void {}

  finish(i: number, step: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const plant = kit.agents.item[i] ?? -1;
    const way: EggWay = step === STEP_DROP_EGG ? 'in' : 'out';
    this.#move.carry(ctx.aphids, plant, way, ctx.colony.projects, ctx.events);
    if (way === 'in') {
      this.#giveUp(i);
      return;
    }
    // Out at the plant already: it stays to tend, its place still its own.
    kit.agents.dropLoad(i);
    kit.work(i, STEP_TEND, kit.balance.tend.roundMs * ctx.colony.projects.skills.roundTime);
  }

  /** Whether an egg of ant `i`'s plant is still to go `way`, past those already carried. */
  #wants(i: number, way: EggWay, ctx: BrainContext): boolean {
    if (ctx.sheltering || eggWay(ctx.season) !== way) return false;
    const { agents } = this.#kit;
    const plant = agents.item[i] ?? -1;
    const herd = ctx.aphids?.byPlant(plant) ?? null;
    const carried =
      way === 'in'
        ? agents.countSteps(STEP_CARRY_EGG_IN, STEP_DROP_EGG, plant)
        : agents.countSteps(STEP_CARRY_EGG_OUT, STEP_PLACE_EGG, plant);
    return this.#move.wanted(herd, way) > carried;
  }

  #pickUp(i: number, ctx: BrainContext): void {
    this.#kit.agents.carryKind[i] = CARRY_EGG;
    this.#kit.agents.tripStart[i] = ctx.simMs;
  }

  /** The chamber the eggs are kept in: the winter's, else a brood chamber. */
  #nursery(ctx: BrainContext): readonly number[] {
    const { places } = this.#kit;
    const winter = places.chambers?.[ctx.colony.winterZone];
    const brood = places.brood?.find((place) => place !== null)?.cells.egg;
    const cells = winter ?? brood;
    return cells && cells.length > 0 ? cells : places.home;
  }

  #giveUp(i: number): void {
    this.#kit.agents.dropLoad(i);
    this.#kit.abort(i);
  }
}
