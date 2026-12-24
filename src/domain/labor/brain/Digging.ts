import type { NestDoors } from '../../nest/NestDoors';
import { REGION_NEST, REGION_SURFACE } from '../../world/Region';
import {
  CARRY_SOIL_CODE,
  STEP_DIG_SOIL,
  STEP_DROP_SOIL,
  STEP_TO_DIG,
  STEP_TO_MOUND,
  TASK_DIG,
  TASK_NEST,
} from '../AntAgents';
import type { LaborAllocator } from '../LaborAllocator';
import type { TripStats } from '../TripStats';
import type { WorldOps } from '../WorldOps';
import type { BrainContext } from './BrainContext';
import type { BrainKit } from './BrainKit';
import type { Errand } from './Errand';

/** The front of the digging the diggers work at (`DigPlan`, M3-01). */
export interface DigSite {
  /** Soil voxels next to a hollow now, best first. */
  readonly frontCount: number;
  /** The `k`th of them (its cell). */
  front(k: number): number;
  /** Whether voxel `cell` is still soil to dig. */
  diggable(cell: number): boolean;
  /** The walkable hollow cell a digger stands in to dig voxel `cell`; −1 for none. */
  stand(cell: number): number;
}

/**
 * Digging the player's marks (M3-01): to the front of the first marked place, where soil
 * meets a hollow; a pellet loosened from a voxel nobody else is at; out to the entrance, the
 * pellet dropped on the mound; and back for another while the job and the share have room.
 * The ant's `item` holds the voxel it digs. In rain the diggers stay in: one on its way out
 * drops its pellet by the entrance inside, which still goes to the mound.
 */
export class Digging implements Errand {
  readonly steps = [STEP_TO_DIG, STEP_DIG_SOIL, STEP_TO_MOUND, STEP_DROP_SOIL] as const;
  readonly #kit: BrainKit;
  readonly #allocator: LaborAllocator;
  readonly #ops: WorldOps;
  readonly #trips: TripStats;
  readonly #site: DigSite;
  /** The volume of a pellet (mm³). */
  readonly #pelletMm3: number;
  /** The entrance as a position (x, y, z mm), and a reused one for where an ant stands. */
  readonly #entrance: Float32Array;
  readonly #at = new Float32Array(3);
  readonly #doors: NestDoors | null;

  constructor(parts: {
    readonly kit: BrainKit;
    readonly allocator: LaborAllocator;
    readonly ops: WorldOps;
    readonly trips: TripStats;
    readonly site: DigSite;
    readonly pelletMm3: number;
    /** Where a pellet goes that is dropped before the ant is out (mm). */
    readonly entrance: { readonly x: number; readonly z: number };
    /** The nest's ways out (M8-04); null: the entrance alone. */
    readonly doors?: NestDoors | null;
  }) {
    this.#doors = parts.doors ?? null;
    this.#kit = parts.kit;
    this.#allocator = parts.allocator;
    this.#ops = parts.ops;
    this.#trips = parts.trips;
    this.#site = parts.site;
    this.#pelletMm3 = parts.pelletMm3;
    this.#entrance = Float32Array.of(parts.entrance.x, 0, parts.entrance.z);
  }

  /** To a voxel of the front no other digger is at; false when there is none to reach. */
  goToFront(i: number): boolean {
    const kit = this.#kit;
    const cell = this.#freeVoxel(i);
    const stand = cell >= 0 ? this.#site.stand(cell) : -1;
    if (stand < 0) return false;
    kit.agents.item[i] = cell;
    kit.goTo(i, STEP_TO_DIG, REGION_NEST, stand);
    return true;
  }

  /** The best voxel of the front no other digger has; else the best one. */
  #freeVoxel(i: number): number {
    const site = this.#site;
    const agents = this.#kit.agents;
    const count = site.frontCount;
    for (let k = 0; k < count; k++) {
      const cell = site.front(k);
      let taken = false;
      for (let j = 0; j < agents.count && !taken; j++) {
        taken = j !== i && agents.task[j] === TASK_DIG && agents.item[j] === cell;
      }
      if (!taken) return cell;
    }
    return count > 0 ? site.front(0) : -1;
  }

  /** Whether there is still digging to do, and it may go on: not in rain. */
  #wanted(i: number, ctx: BrainContext): boolean {
    const kit = this.#kit;
    return !ctx.sheltering && kit.jobs.byId(kit.agents.job[i] ?? -1) !== null;
  }

  walk(i: number, step: number, budget: number, ctx: BrainContext): number {
    if (step === STEP_TO_DIG && !this.#wanted(i, ctx)) {
      this.#giveUp(i);
      return 0;
    }
    if (step === STEP_TO_MOUND && ctx.sheltering) {
      this.#drop(i, ctx);
      return 0;
    }
    return this.#kit.follow(i, budget, ctx, this);
  }

  arrive(i: number, step: number, ctx: BrainContext): void {
    const { digMs, dropMs } = this.#kit.balance.dig;
    const { digTime } = ctx.colony.projects.skills;
    if (step === STEP_TO_DIG) this.#kit.work(i, STEP_DIG_SOIL, digMs * digTime);
    else this.#kit.work(i, STEP_DROP_SOIL, dropMs);
  }

  /** No way out: it drops the pellet where it stands; no way to the front: it gives up. */
  blocked(i: number, step: number, ctx: BrainContext): void {
    if (step === STEP_TO_MOUND) this.#drop(i, ctx);
    else this.#giveUp(i);
  }

  face(): void {}

  finish(i: number, step: number, ctx: BrainContext): void {
    if (step === STEP_DIG_SOIL) this.#dig(i, ctx);
    else this.#drop(i, ctx);
  }

  /** Loosens a pellet from its voxel and takes it out; a voxel gone already: another one. */
  #dig(i: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const agents = kit.agents;
    if (!this.#wanted(i, ctx)) {
      this.#giveUp(i);
      return;
    }
    const cell = agents.item[i] ?? -1;
    if (cell < 0 || this.#ops.dig(cell) <= 0) {
      if (!this.goToFront(i)) this.#giveUp(i);
      return;
    }
    agents.carryKind[i] = CARRY_SOIL_CODE;
    const ring = this.#ringBy(cell);
    if (!ring || ring.length === 0) {
      this.#drop(i, ctx);
      return;
    }
    kit.goTo(i, STEP_TO_MOUND, REGION_SURFACE, kit.pick(ring));
  }

  /** The ring of the way out nearest to voxel `cell` (M8-04). */
  #ringBy(cell: number): readonly number[] | undefined {
    const { mound, secondMound } = this.#kit.places;
    const doors = this.#doors;
    if (!doors?.second || !secondMound || secondMound.length === 0) return mound;
    const door = doors.above(cell % doors.rules.widthVoxels);
    return door === doors.second ? secondMound : mound;
  }

  /** The pellet lies where the ant stands; one still in the nest goes by the entrance. */
  #dropSoil(i: number): void {
    const moves = this.#kit.moves;
    const at = this.#at;
    if (moves.region[i] === REGION_SURFACE) moves.position(i, at, 0);
    else at.set(this.#entrance);
    this.#ops.deposit(this.#pelletMm3, at[0] ?? 0, at[2] ?? 0);
  }

  /** Drops the pellet on the mound; then back for another, or home. */
  #drop(i: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const agents = kit.agents;
    if (agents.carryKind[i] === CARRY_SOIL_CODE) {
      this.#dropSoil(i);
      this.#trips.record('dig', Math.max(0, ctx.simMs - (agents.tripStart[i] ?? 0)));
      agents.ants[i]?.life.did('pellets', ctx.bioMs);
    }
    agents.dropLoad(i);
    agents.tripStart[i] = ctx.simMs;
    if (
      this.#wanted(i, ctx) &&
      this.#allocator.keeps(agents, i, 'dig', ctx.colony, ctx) &&
      this.goToFront(i)
    ) {
      return;
    }
    kit.leaveJob(i);
    agents.task[i] = TASK_NEST;
    kit.goHome(i);
  }

  /** Gives the digging up, a pellet it holds still going to the mound. */
  #giveUp(i: number): void {
    const agents = this.#kit.agents;
    if (agents.carryKind[i] === CARRY_SOIL_CODE) this.#dropSoil(i);
    agents.dropLoad(i);
    this.#kit.abort(i);
  }
}
