import { isWatch } from '../../guard/Post';
import type { SquadOrder } from '../../squad/Squad';
import type { FoodItem } from '../../world/FoodItem';
import { REGION_SURFACE } from '../../world/Region';
import {
  STATE_IDLE,
  STATE_MOVING,
  STEP_TO_RALLY,
  TASK_GUARD,
  TASK_NEST,
  TASK_RALLY,
} from '../AntAgents';
import type { DemandPlanner } from '../DemandPlanner';
import type { BrainContext } from './BrainContext';
import type { BrainKit } from './BrainKit';
import type { Errand } from './Errand';
import type { Foraging } from './Foraging';
import type { Hunting } from './Hunting';
import { type FarPlaces, farAt, type SurfaceCells } from './LaborPlaces';
import { onDuty } from './onDuty';

/**
 * A squad's ant on duty (MS-05b, ADR-0064). Sent for food, it goes for it while there is a
 * place free around it, again and again, and otherwise walks about the place and looks again;
 * the trips are the foragers' own (`Foraging`), on the same job. Sent to a place, it stays in
 * its circle and guards it. Sent after a living insect, it hunts (`Hunting`, MS-09). When the squad rests, or is no more, it goes home.
 */
export class Rallying implements Errand {
  readonly steps = [STEP_TO_RALLY] as const;
  readonly #kit: BrainKit;
  readonly #planner: DemandPlanner;
  readonly #foraging: Foraging;
  readonly #hunting: Hunting;
  readonly #surface: SurfaceCells;
  readonly #waitMs: readonly [number, number];

  constructor(parts: {
    readonly kit: BrainKit;
    readonly planner: DemandPlanner;
    readonly foraging: Foraging;
    readonly hunting: Hunting;
    readonly surface: SurfaceCells;
    readonly waitMs: readonly [number, number];
  }) {
    this.#kit = parts.kit;
    this.#planner = parts.planner;
    this.#foraging = parts.foraging;
    this.#hunting = parts.hunting;
    this.#surface = parts.surface;
    this.#waitMs = parts.waitMs;
  }

  /** Whether ant `i` is out with its squad now. */
  called(i: number, ctx: BrainContext): boolean {
    return onDuty(this.#kit.agents.ids[i] ?? 0, ctx) !== null;
  }

  /** Sends ant `i` for its squad's food, or to the place; false when it found no way there. */
  setOut(i: number, ctx: BrainContext): boolean {
    const { agents } = this.#kit;
    const squad = onDuty(agents.ids[i] ?? 0, ctx);
    if (!squad) return false;
    const { order } = squad;
    if (order.prey !== null && this.#hunting.setOut(i, squad, ctx)) return true;
    agents.task[i] = isWatch(squad) ? TASK_GUARD : TASK_RALLY;
    const item = order.item === null ? null : ctx.food.byId(order.item);
    if (!(item && usable(item, ctx) && this.#claim(i, item, ctx))) this.#toPlace(i, order);
    if (agents.state[i] !== STATE_IDLE) return true;
    this.#leave(i, ctx);
    return false;
  }

  walk(i: number, _step: number, budget: number, ctx: BrainContext): number {
    const kit = this.#kit;
    if (!this.called(i, ctx)) {
      kit.agents.task[i] = TASK_NEST;
      kit.goHome(i);
      return 0;
    }
    return kit.follow(i, budget, ctx, this);
  }

  arrive(i: number): void {
    this.#kit.rest(i, this.#waitMs);
  }

  blocked(i: number, _step: number, ctx: BrainContext): void {
    this.#leave(i, ctx);
    this.#kit.abort(i);
  }

  face(): void {}

  finish(): void {}

  #leave(i: number, ctx: BrainContext): void {
    ctx.squads?.drop(this.#kit.agents.ids[i] ?? 0);
  }

  /** Takes a place at `item` (the player found it: the colony knows it now). */
  #claim(i: number, item: FoodItem, ctx: BrainContext): boolean {
    const { agents, jobs } = this.#kit;
    let job = jobs.find('haul', item.id);
    if (!job) {
      job = jobs.post('haul', item.id, this.#planner.slotsFor(item, true));
      ctx.events.emit({ type: 'FoodFound', id: item.id, kind: item.kind });
    }
    if (!jobs.claim(job)) return false;
    agents.job[i] = job.id;
    agents.item[i] = item.id;
    agents.tripStart[i] = ctx.simMs;
    this.#foraging.goToFood(i, ctx);
    return true;
  }

  /** Off to a spot of its own in the circle, out in the 20 m forest too (M8-28). */
  #toPlace(i: number, { x, z, radiusMm }: SquadOrder): void {
    const kit = this.#kit;
    const angle = kit.rng.float() * 2 * Math.PI;
    const r = radiusMm * Math.sqrt(kit.rng.float());
    const toX = x + Math.cos(angle) * r;
    const toZ = z + Math.sin(angle) * r;
    const far = farAt(kit.places, toX, toZ);
    if (far) this.#toFar(i, far, toX, toZ);
    else {
      const reach = Math.ceil(radiusMm / this.#surface.cellMm);
      const cell = this.#surface.nearestWalkable(toX, toZ, reach);
      if (cell < 0) kit.abort(i);
      else kit.goTo(i, STEP_TO_RALLY, REGION_SURFACE, cell);
    }
  }

  /** To (x, z) on the 20 m forest's ground; beside the trunk or the log that stands there. */
  #toFar(i: number, { cells, region }: FarPlaces, x: number, z: number): void {
    const kit = this.#kit;
    const cell = cells.nearestWalkable(x, z, FAR_SEARCH);
    if (cell < 0) {
      kit.abort(i);
      return;
    }
    kit.agents.step[i] = STEP_TO_RALLY;
    kit.agents.state[i] = STATE_MOVING;
    kit.route.setGoalNear(i, region, cell, x, z, FAR_STOP_MM, kit.rng.int(1 << 16));
  }
}

/** How far round a far place a free coarse cell is looked for: past the thickest trunk. */
const FAR_SEARCH = 6;
/** An ant stops this near its own spot in the 20 m forest (mm). */
const FAR_STOP_MM = 3;

function usable(item: FoodItem, ctx: BrainContext): boolean {
  return !item.spoiled && !item.eaten && !ctx.marks?.covers('avoid', item.x, item.z);
}
