import { APHID_SOURCE, type AphidMove } from '../../world/AphidMove';
import { carryCode, STEP_CARRY_APHID, STEP_PLACE_APHID } from '../AntAgents';
import type { DemandPlanner } from '../DemandPlanner';
import type { BrainContext } from './BrainContext';
import type { BrainKit } from './BrainKit';
import type { Errand } from './Errand';

const CARRY_APHID_CODE = carryCode('aphid');

/**
 * Carrying aphids to a new plant (M2-08c, ADR-0052): once the colony has made the aphid colony
 * upgrade, a tender at the first plant whose crop is still empty picks up an aphid, walks it
 * over in its mandibles and puts it down on the new plant's stalk; then it decides afresh. As
 * many walk at once as aphids are still wanted. The aphid moves when it is put down, so an ant
 * that gives up on the way (the rain, no way there) leaves the counts as they were.
 */
export class AphidCarrying implements Errand {
  readonly steps = [STEP_CARRY_APHID, STEP_PLACE_APHID] as const;
  readonly #kit: BrainKit;
  readonly #move: AphidMove;
  readonly #planner: DemandPlanner;

  constructor(kit: BrainKit, move: AphidMove, planner: DemandPlanner) {
    this.#kit = kit;
    this.#move = move;
    this.#planner = planner;
  }

  /**
   * A tender at `plant` with an empty crop picks up an aphid if one is still wanted and no ant
   * on the way carries it already; returns whether it did.
   */
  pickUp(i: number, plant: number, ctx: BrainContext): boolean {
    if (plant !== APHID_SOURCE || ctx.sheltering) return false;
    const kit = this.#kit;
    const projects = ctx.colony.projects;
    const wanted = this.#move.wanted(ctx.aphids, projects);
    if (wanted <= kit.agents.countSteps(STEP_CARRY_APHID, STEP_PLACE_APHID)) return false;
    const target = this.#move.target(ctx.aphids, projects);
    const place = kit.places.plants[target];
    if (!place) return false;
    kit.leavePlace(i);
    kit.agents.item[i] = target;
    kit.agents.carryKind[i] = CARRY_APHID_CODE;
    kit.agents.tripStart[i] = ctx.simMs;
    kit.goTo(i, STEP_CARRY_APHID, place.region, kit.pick(place.aphidCells));
    return true;
  }

  /** On its way, unless it rains or the trip drags on (a crowd on the stalk): then it lets go. */
  walk(i: number, _step: number, budget: number, ctx: BrainContext): number {
    const kit = this.#kit;
    const late = ctx.simMs - (kit.agents.tripStart[i] ?? 0) > kit.balance.tend.maxTripMs;
    if (!ctx.sheltering && !late) return kit.follow(i, budget, ctx, this);
    this.#giveUp(i);
    return 0;
  }

  arrive(i: number): void {
    this.#kit.work(i, STEP_PLACE_APHID, this.#kit.balance.tend.placeAphidMs);
  }

  blocked(i: number): void {
    this.#giveUp(i);
  }

  face(): void {}

  /**
   * It puts the aphid down. Once no more are to be carried, the new colony's tending is posted
   * as work, as a scout posts the first one's when it brings the news; not before, or a lone
   * tender would stay with the first aphid it carried and never go back for the rest (MS-01b).
   */
  finish(i: number, _step: number, ctx: BrainContext): void {
    const plant = this.#kit.agents.item[i] ?? -1;
    const { projects } = ctx.colony;
    this.#move.carry(ctx.aphids, projects);
    if (this.#move.wanted(ctx.aphids, projects) < 1) this.#postTending(plant, ctx);
    this.#giveUp(i);
  }

  #postTending(plant: number, ctx: BrainContext): void {
    const herd = ctx.aphids?.byPlant(plant);
    const jobs = this.#kit.jobs;
    const place = this.#kit.places.plants[plant];
    const avoided = place !== undefined && ctx.marks?.covers('avoid', place.x, place.z) === true;
    if (!herd || avoided || jobs.find('tendAphids', plant)) return;
    jobs.post('tendAphids', plant, this.#planner.tendSlotsFor(herd));
  }

  /** It lets go of what it carries and decides afresh. */
  #giveUp(i: number): void {
    this.#kit.agents.dropLoad(i);
    this.#kit.abort(i);
  }
}
