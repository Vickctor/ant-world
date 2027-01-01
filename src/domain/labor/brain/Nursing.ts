import { STAGE_EGG, STAGE_LARVA, STAGE_PUPA } from '../../colony/Brood';
import type { Colony } from '../../colony/Colony';
import { REGION_NEST } from '../../world/Region';
import {
  STATE_IDLE,
  STEP_FEED,
  STEP_FEED_QUEEN,
  STEP_FILL,
  STEP_SETTLE,
  STEP_TO_BROOD,
  STEP_TO_PANTRY,
  STEP_TO_QUEEN,
  STEP_WANDER,
  TASK_NURSE,
} from '../AntAgents';
import type { LaborAllocator } from '../LaborAllocator';
import { queenNurses } from '../queenNurses';
import type { BrainContext } from './BrainContext';
import type { BrainKit } from './BrainKit';
import type { BroodCarrying } from './BroodCarrying';
import type { Errand } from './Errand';

/** Which young a nurse feeds first: the larvae, which eat; then it licks the eggs and pupae. */
const FEED_ORDER = [STAGE_LARVA, STAGE_EGG, STAGE_PUPA] as const;

/**
 * Nursing (M2-02, ADR-0032): a round of filling the crop in the store chamber, then feeding the
 * queen (while she has fewer nurses than her own), the larvae, or licking the eggs and pupae
 * clean. While young lie in the wrong chamber, some nurses carry them (`BroodCarrying`).
 */
export class Nursing implements Errand {
  readonly steps = [
    STEP_TO_PANTRY,
    STEP_FILL,
    STEP_TO_BROOD,
    STEP_FEED,
    STEP_TO_QUEEN,
    STEP_FEED_QUEEN,
  ] as const;
  readonly #kit: BrainKit;
  readonly #allocator: LaborAllocator;
  readonly #carrying: BroodCarrying;
  readonly #pos = new Float32Array(3);

  constructor(kit: BrainKit, allocator: LaborAllocator, carrying: BroodCarrying) {
    this.#kit = kit;
    this.#allocator = allocator;
    this.#carrying = carrying;
  }

  /**
   * Counts the nurses at work and tells the brood how well they keep up with the young and
   * the queen (`Brood.care`). After every tick, so the rules always see the colony as it is.
   */
  census(colony: Colony): void {
    const nurses = this.#kit.agents.countTask(TASK_NURSE);
    colony.brood.setNursing(nurses, this.#allocator.nursesWanted(colony));
  }

  /**
   * Starts a nurse's round; false when the nest has no brood chambers. While young lie in the
   * wrong chamber, some nurses carry them; the others fetch food from the store chamber
   * (while it holds any) and feed the larvae or the queen. With enough at work, it waits in a
   * chamber: the player's split may hold more nurses than the young need (M2-07f).
   */
  start(i: number, ctx: BrainContext): boolean {
    const kit = this.#kit;
    const places = kit.places.brood;
    if (!places || places.length === 0) return false;
    if (this.#carrying.tryStart(i, ctx)) return true;
    if (!this.#wanted(i, ctx.colony)) {
      // Enough at work (M2-07f): it waits on the chambers' floors, not crowding the young.
      kit.wander(i, kit.places.home);
      return true;
    }
    const { stores } = ctx.colony;
    if (stores.amount('sugar') + stores.amount('protein') > 0) {
      kit.agents.item[i] = -1;
      kit.goTo(i, STEP_TO_PANTRY, REGION_NEST, kit.pick(kit.places.store));
      return true;
    }
    // Nothing in the stores: it still licks the young clean and keeps the queen company.
    this.#toFeed(i, ctx);
    return true;
  }

  walk(i: number, _step: number, budget: number, ctx: BrainContext): number {
    return this.#kit.follow(i, budget, ctx, this);
  }

  arrive(i: number, step: number): void {
    const kit = this.#kit;
    const nurse = kit.balance.nurse;
    if (step === STEP_TO_PANTRY) kit.work(i, STEP_FILL, nurse.fillMs);
    else if (step === STEP_TO_BROOD) kit.work(i, STEP_FEED, nurse.feedMs);
    else kit.work(i, STEP_FEED_QUEEN, nurse.feedQueenMs);
  }

  blocked(i: number): void {
    this.#kit.abort(i);
  }

  /** Feeding the queen, it turns to her. */
  face(i: number, step: number): void {
    if (step !== STEP_FEED_QUEEN) return;
    const queen = this.#queenSlot();
    if (queen < 0) return;
    const moves = this.#kit.moves;
    moves.position(queen, this.#pos, 0);
    moves.face(i, this.#pos[0] ?? 0, this.#pos[2] ?? 0);
  }

  /** A crop full: off to feed. A round done: it asks the allocator again. */
  finish(i: number, step: number, ctx: BrainContext): void {
    const agents = this.#kit.agents;
    if (step === STEP_FILL) {
      this.#toFeed(i, ctx);
      return;
    }
    // A round with the young goes into its life story (M2-03).
    if (step === STEP_FEED) agents.ants[i]?.life.did('feedings', ctx.bioMs);
    agents.state[i] = STATE_IDLE;
  }

  /**
   * With a crop full of food (or none to be had): to the queen while she has fewer nurses
   * than her own, otherwise to the larvae (the chamber with the most), or the eggs, or the
   * pupae, to lick them clean. With none of them, the round ends.
   */
  #toFeed(i: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const queen = this.#queenSlot();
    if (queen >= 0 && this.#withQueen(i) < queenNurses(kit.balance.nurse.queenNurses, ctx.colony)) {
      kit.goTo(i, STEP_TO_QUEEN, REGION_NEST, kit.moves.cell[queen] ?? 0);
      return;
    }
    const brood = ctx.colony.brood;
    for (const stage of FEED_ORDER) {
      const zone = this.#mostIn(brood, stage);
      const cell = zone >= 0 ? kit.broodCell(zone, stage) : -1;
      if (cell < 0) continue;
      kit.agents.item[i] = zone;
      kit.goTo(i, STEP_TO_BROOD, REGION_NEST, cell);
      return;
    }
    kit.agents.state[i] = STATE_IDLE;
  }

  /** The brood chamber with the most young of `stage`, or −1 without any. */
  #mostIn(brood: Colony['brood'], stage: number): number {
    const places = this.#kit.places.brood ?? [];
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

  /**
   * Whether `i` is wanted at a round: fewer of the others are at one than the young and the
   * queen want, as the time-away labour counts them (`AwayNursing`).
   */
  #wanted(i: number, colony: Colony): boolean {
    const agents = this.#kit.agents;
    const wanted = this.#allocator.nursesWanted(colony);
    let busy = 0;
    for (let j = 0; j < agents.count; j++) {
      if (j === i || agents.task[j] !== TASK_NURSE) continue;
      // One waiting is not at work, whether it walks about or has settled down.
      const step = agents.step[j];
      if (step === STEP_WANDER || step === STEP_SETTLE) continue;
      if (++busy >= wanted) return false;
    }
    return busy < wanted;
  }

  /** Nurses but `i` on their way to the queen or feeding her. */
  #withQueen(i: number): number {
    const agents = this.#kit.agents;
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
    const agents = this.#kit.agents;
    for (let j = 0; j < agents.count; j++) if (agents.caste(j) === 'queen') return j;
    return -1;
  }
}
