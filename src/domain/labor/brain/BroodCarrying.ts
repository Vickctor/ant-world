import { BROOD_STAGES } from '../../colony/Brood';
import { REGION_NEST } from '../../world/Region';
import {
  broodCarryCode,
  carriedStage,
  STATE_IDLE,
  STEP_CARRY_BROOD,
  STEP_DROP_BROOD,
  STEP_FETCH_BROOD,
  STEP_PICK_BROOD,
  TASK_NURSE,
} from '../AntAgents';
import type { BrainContext } from './BrainContext';
import type { BrainKit } from './BrainKit';
import type { Errand } from './Errand';

/**
 * Carrying the young to their stage's brood chamber (M2-02), or to the nearest with room when
 * that is full (M3-02c, `BroodChambers`): a nurse fetches a packet of eggs, or one larva or
 * pupa, from the wrong chamber and puts it down in the right one. The young
 * still count where they were until they are put down, so nothing is lost if it gives up.
 */
export class BroodCarrying implements Errand {
  readonly steps: readonly number[] = [
    STEP_FETCH_BROOD,
    STEP_PICK_BROOD,
    STEP_CARRY_BROOD,
    STEP_DROP_BROOD,
  ];
  readonly #kit: BrainKit;

  constructor(kit: BrainKit) {
    this.#kit = kit;
  }

  /**
   * Sets off for young lying in the wrong chamber while fewer than `carryShare` of the nurses
   * (at least one) carry, or any number while they are rescued (MS-07b); false when none lie
   * wrong or enough carry already.
   */
  tryStart(i: number, ctx: BrainContext): boolean {
    const kit = this.#kit;
    const brood = ctx.colony.brood;
    const k = kit.chambers.next(brood);
    if (k < 0) return false;
    const most = Math.max(1, Math.ceil(brood.nurses * kit.balance.nurse.carryShare));
    if (!ctx.rescuing && this.#carriers(i) >= most) return false;
    const zone = brood.zoneAt(k);
    const cell = kit.broodCell(zone, brood.stageAt(k));
    if (cell < 0) return false;
    kit.agents.item[i] = zone;
    kit.goTo(i, STEP_FETCH_BROOD, REGION_NEST, cell);
    return true;
  }

  walk(i: number, _step: number, budget: number, ctx: BrainContext): number {
    return this.#kit.follow(i, budget, ctx, this);
  }

  arrive(i: number, step: number): void {
    const { pickMs, dropMs } = this.#kit.balance.nurse;
    if (step === STEP_FETCH_BROOD) this.#kit.work(i, STEP_PICK_BROOD, pickMs);
    else this.#kit.work(i, STEP_DROP_BROOD, dropMs);
  }

  blocked(i: number): void {
    this.#kit.abort(i);
  }

  face(): void {}

  finish(i: number, step: number, ctx: BrainContext): void {
    if (step === STEP_PICK_BROOD) this.#pick(i, ctx);
    else this.#drop(i, ctx);
  }

  /** Picks up young that lie in the wrong chamber here; nothing to pick up: done. */
  #pick(i: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const agents = kit.agents;
    const brood = ctx.colony.brood;
    const from = agents.item[i] ?? -1;
    const k = from >= 0 ? kit.chambers.next(brood, from) : -1;
    const stage = k >= 0 ? brood.stageAt(k) : -1;
    const cell = stage >= 0 ? kit.broodCell(kit.chambers.to, stage) : -1;
    if (cell < 0) {
      agents.state[i] = STATE_IDLE;
      return;
    }
    agents.carryKind[i] = broodCarryCode(stage);
    kit.goTo(i, STEP_CARRY_BROOD, REGION_NEST, cell);
  }

  /** Puts the young down in the chamber it carried them to: now they lie there. */
  #drop(i: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const agents = kit.agents;
    const stage = carriedStage(agents.carryKind[i] ?? 0);
    const to = this.#zoneOf(kit.route.goalCell[i] ?? -1, stage);
    if (stage >= 0 && to >= 0) {
      const n = kit.balance.nurse.carry[BROOD_STAGES[stage] ?? 'egg'];
      const load = n * ctx.colony.projects.skills.broodLoad;
      ctx.colony.brood.move(stage, agents.item[i] ?? -1, to, load);
    }
    agents.dropLoad(i);
    agents.item[i] = -1;
    agents.state[i] = STATE_IDLE;
  }

  /** The chamber whose `stage` pile has cell `cell` (a brood chamber's, or MS-07b any), or −1. */
  #zoneOf(cell: number, stage: number): number {
    const { brood = [], rescue = [] } = this.#kit.places;
    const kind = BROOD_STAGES[stage];
    if (!kind) return -1;
    const zones = Math.max(brood.length, rescue.length);
    for (let z = 0; z < zones; z++) {
      const place = brood[z] ?? rescue[z];
      if (place?.cells[kind].includes(cell)) return z;
    }
    return -1;
  }

  /** Nurses but `i` carrying the young now. */
  #carriers(i: number): number {
    const agents = this.#kit.agents;
    let n = 0;
    for (let j = 0; j < agents.count; j++) {
      if (j === i || agents.task[j] !== TASK_NURSE) continue;
      if (this.steps.includes(agents.step[j] ?? -1)) n++;
    }
    return n;
  }
}
