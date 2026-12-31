import { isWatch } from '../../guard/Post';
import type { HuntBalance } from '../../hunt/HuntBalance';
import type { Prey } from '../../prey/Prey';
import type { Squad } from '../../squad/Squad';
import { onGround, REGION_SURFACE, type RegionId } from '../../world/Region';
import {
  STATE_MOVING,
  STEP_FIGHT,
  STEP_SEIZE,
  STEP_STALK,
  TASK_GUARD,
  TASK_RALLY,
} from '../AntAgents';
import type { BrainContext } from './BrainContext';
import type { BrainKit } from './BrainKit';
import type { Errand } from './Errand';
import { cellsUnder, farAt, type SurfaceCells } from './LaborPlaces';
import { onDuty } from './onDuty';

/** An ant's own angle on the ring: the golden one, so any few of them stand well spread. */
const GOLDEN_RAD = 2.399963;
/** It sets off anew once the insect has moved this far from where it was bound (mm). */
const RETARGET_MM = 8;
/** How far round the insect an ant settles from where it came (radians, either way): nearly all round. */
const SPREAD_RAD = 2.8;
/** Room (mm) to step to a place of its own at the insect's side. */
const STEP_IN_MM = 5;
/** It bites from its place, unless the insect moved this much farther off meanwhile (mm). */
const SLACK_MM = 0.4;
/** How long an ant on the ring waits before it looks again (ms). */
const WAIT_MS = [400, 1_200] as const;

/**
 * A squad's ant on the hunt (MS-09, ADR-0066): out to a ring round the insect, where the squad
 * gathers (`HuntSystem` says when), then at it, and it holds on until the insect is dead, gets
 * away, or the squad is called off.
 */
export class Hunting implements Errand {
  readonly steps = [STEP_STALK, STEP_SEIZE, STEP_FIGHT] as const;
  readonly #kit: BrainKit;
  readonly #surface: SurfaceCells;
  readonly #balance: HuntBalance;
  readonly #radii: Readonly<Record<Prey['kind'], number>>;
  readonly #at = new Float32Array(3);
  readonly #own = new Float32Array(3);

  constructor(
    kit: BrainKit,
    surface: SurfaceCells,
    balance: HuntBalance,
    /** Each insect's body, as a circle (mm). */
    radii: Readonly<Record<Prey['kind'], number>>,
  ) {
    this.#kit = kit;
    this.#surface = surface;
    this.#balance = balance;
    this.#radii = radii;
  }

  /** Sends ant `i` after its squad's insect; false when there is none. */
  setOut(i: number, squad: Squad, ctx: BrainContext): boolean {
    const prey = ctx.prey?.byId(squad.order.prey ?? -1);
    if (!prey) return false;
    const { agents } = this.#kit;
    agents.task[i] = isWatch(squad) ? TASK_GUARD : TASK_RALLY;
    agents.item[i] = prey.id;
    this.#head(i, squad, prey, ctx);
    return true;
  }

  walk(i: number, step: number, budget: number, ctx: BrainContext): number {
    const kit = this.#kit;
    const squad = onDuty(kit.agents.ids[i] ?? 0, ctx);
    const prey = this.#quarry(i, squad, ctx);
    if (!squad || !prey) {
      kit.abort(i);
      return 0;
    }
    if (step === STEP_SEIZE) return this.#stepIn(i, budget, prey, ctx);
    if (squad.attacking && this.#gap(i, prey, ctx) <= this.#reach(prey) + STEP_IN_MM) {
      this.#seize(i, prey);
      return 0;
    }
    if (this.#astray(i, squad, prey, ctx)) this.#head(i, squad, prey, ctx);
    return kit.follow(i, budget, ctx, this);
  }

  /** On the ring it waits for the others; at the insect it seizes it. */
  arrive(i: number, _step: number, ctx: BrainContext): void {
    const squad = onDuty(this.#kit.agents.ids[i] ?? 0, ctx);
    const prey = this.#quarry(i, squad, ctx);
    if (squad?.attacking && prey) this.#seize(i, prey);
    else this.#kit.rest(i, WAIT_MS);
  }

  /** No way there: out of the squad, or it would try for ever. */
  blocked(i: number, _step: number, ctx: BrainContext): void {
    ctx.squads?.drop(this.#kit.agents.ids[i] ?? 0);
    this.#kit.abort(i);
  }

  face(i: number, _step: number, ctx: BrainContext): void {
    const prey = ctx.prey?.byId(this.#kit.agents.item[i] ?? -1);
    if (!prey) return;
    ctx.prey?.spot(prey, this.#at);
    this.#kit.moves.face(i, this.#at[0] ?? 0, this.#at[1] ?? 0);
  }

  /** Still at it? Holds on; shaken off or outrun, it goes after the insect again. */
  finish(i: number, _step: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const squad = onDuty(kit.agents.ids[i] ?? 0, ctx);
    const prey = this.#quarry(i, squad, ctx);
    if (!squad || !prey) kit.abort(i);
    else if (squad.attacking && this.#gap(i, prey, ctx) <= this.#reach(prey) + STEP_IN_MM) {
      kit.work(i, STEP_FIGHT, this.#balance.holdMs);
    } else this.#head(i, squad, prey, ctx);
  }

  /** The insect ant `i` is after, while its squad still is. */
  #quarry(i: number, squad: Squad | null, ctx: BrainContext): Prey | null {
    const id = this.#kit.agents.item[i] ?? -1;
    return squad && squad.order.prey === id ? (ctx.prey?.byId(id) ?? null) : null;
  }

  #reach(prey: Prey): number {
    return this.#radii[prey.kind] + this.#balance.reachMm;
  }

  /** How far ant `i` is from the insect's middle (mm); far while it is not in the garden. */
  #gap(i: number, prey: Prey, ctx: BrainContext): number {
    const { moves } = this.#kit;
    if (!onGround(moves.region[i] ?? 0, ctx.prey?.groundOf(prey) ?? REGION_SURFACE)) {
      return Number.POSITIVE_INFINITY;
    }
    ctx.prey?.spot(prey, this.#at);
    moves.position(i, this.#own, 0);
    const dx = (this.#own[0] ?? 0) - (this.#at[0] ?? 0);
    const dz = (this.#own[2] ?? 0) - (this.#at[1] ?? 0);
    return Math.hypot(dx, dz);
  }

  /** Where ant `i` is bound: its place on the ring, or the insect itself; into `#at`. */
  #aim(i: number, squad: Squad, prey: Prey, ctx: BrainContext): void {
    const at = this.#at;
    ctx.prey?.spot(prey, at);
    if (squad.attacking) return;
    const angle = (this.#kit.agents.ids[i] ?? 0) * GOLDEN_RAD;
    at[0] = (at[0] ?? 0) + Math.cos(angle) * this.#balance.stalkMm;
    at[1] = (at[1] ?? 0) + Math.sin(angle) * this.#balance.stalkMm;
  }

  #astray(i: number, squad: Squad, prey: Prey, ctx: BrainContext): boolean {
    const { stop } = this.#kit.route;
    this.#aim(i, squad, prey, ctx);
    const dx = (this.#at[0] ?? 0) - (stop[i * 3] ?? 0);
    const dz = (this.#at[1] ?? 0) - (stop[i * 3 + 1] ?? 0);
    return dx * dx + dz * dz > RETARGET_MM * RETARGET_MM;
  }

  #head(i: number, squad: Squad, prey: Prey, ctx: BrainContext): void {
    const kit = this.#kit;
    this.#aim(i, squad, prey, ctx);
    const [x = 0, z = 0] = this.#at;
    const far = farAt(kit.places, x, z);
    const cells = far ? far.cells : this.#surface;
    const cell = cells.nearestWalkable(x, z, Math.ceil(this.#balance.stalkMm / cells.cellMm));
    if (cell < 0) {
      kit.rest(i, WAIT_MS);
      return;
    }
    kit.agents.step[i] = STEP_STALK;
    kit.agents.state[i] = STATE_MOVING;
    const radius = squad.attacking ? this.#reach(prey) + STEP_IN_MM : RETARGET_MM;
    const region = far ? far.region : REGION_SURFACE;
    kit.route.setGoalNear(i, region, cell, x, z, radius, kit.rng.int(1 << 16));
  }

  /**
   * Beside the insect: takes a place of its own at its side, on the grid the ant walks on;
   * `straight`: the nearest one, after an insect that stirs, or it would never catch up.
   */
  #seize(i: number, prey: Prey, straight = false): void {
    const { agents, moves, places, rng } = this.#kit;
    const [x = 0, z = 0] = this.#at;
    moves.position(i, this.#own, 0);
    const along = Math.atan2((this.#own[2] ?? 0) - z, (this.#own[0] ?? 0) - x);
    const angle = straight ? along : along + (rng.float() * 2 - 1) * SPREAD_RAD;
    const toX = x + Math.cos(angle) * this.#reach(prey);
    const toZ = z + Math.sin(angle) * this.#reach(prey);
    agents.step[i] = STEP_SEIZE;
    const cells = cellsUnder(places, this.#surface, (moves.region[i] ?? 0) as RegionId);
    const cell = cells.nearestWalkable(toX, toZ, 1);
    if (cell >= 0) moves.aimAt(i, cell, toX, toZ);
    // No place to step to: it bites from where it stands.
    else this.#kit.work(i, STEP_FIGHT, this.#balance.holdMs);
  }

  /**
   * To its place at the insect's side, and after one that stirred on a little meanwhile. One that
   * ran clear away is held all the same: a beetle is faster than they are, and only so is it
   * ever stopped; the ant lets go in a moment (`finish`) and catches up.
   */
  #stepIn(i: number, budget: number, prey: Prey, ctx: BrainContext): number {
    const { moves } = this.#kit;
    if (moves.hasTarget(i)) moves.move(i, budget);
    if (moves.hasTarget(i)) return 1;
    const off = this.#gap(i, prey, ctx) - this.#reach(prey);
    if (off > SLACK_MM && off <= STEP_IN_MM) this.#seize(i, prey, true);
    else this.#kit.work(i, STEP_FIGHT, this.#balance.holdMs);
    return 1;
  }
}
