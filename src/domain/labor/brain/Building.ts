import type { BuildSites } from '../../works/BuildSite';
import { REGION_SURFACE } from '../../world/Region';
import {
  CARRY_SOIL_CODE,
  STEP_CARRY_BUILD_SOIL,
  STEP_PLACE_BUILD_SOIL,
  STEP_TAKE_BUILD_SOIL,
  STEP_TO_BUILD_SOIL,
  TASK_NEST,
} from '../AntAgents';
import type { LaborAllocator } from '../LaborAllocator';
import type { TripStats } from '../TripStats';
import type { WorldOps } from '../WorldOps';
import type { BrainContext } from './BrainContext';
import type { BrainKit } from './BrainKit';
import type { Errand } from './Errand';
import type { SurfaceCells } from './LaborPlaces';

/** The builders put their pellets on along so many pellets' length, not all in one spot. */
const ABREAST = 12;
/** How far from its place in the works a builder may stand (cells). */
const NEAR_CELLS = 4;

/**
 * Building the earthworks in the garden (M8-02, ADR-0146): a digger takes a pellet from the
 * mound by the entrance, carries it to the works being built, puts it on, and goes back for
 * another while the job and the share have room. Its `item` holds the works' key. A pellet let
 * go on the way (the rain, the works gone) crumbles.
 */
export class Building implements Errand {
  readonly steps = [
    STEP_TO_BUILD_SOIL,
    STEP_TAKE_BUILD_SOIL,
    STEP_CARRY_BUILD_SOIL,
    STEP_PLACE_BUILD_SOIL,
  ] as const;
  readonly #kit: BrainKit;
  readonly #allocator: LaborAllocator;
  readonly #ops: WorldOps;
  readonly #trips: TripStats;
  readonly #sites: BuildSites;
  readonly #surface: SurfaceCells;
  readonly #pelletMm3: number;
  readonly #spot = { x: 0, z: 0 };

  constructor(parts: {
    readonly kit: BrainKit;
    readonly allocator: LaborAllocator;
    readonly ops: WorldOps;
    readonly trips: TripStats;
    readonly sites: BuildSites;
    readonly surface: SurfaceCells;
    readonly pelletMm3: number;
  }) {
    this.#kit = parts.kit;
    this.#allocator = parts.allocator;
    this.#ops = parts.ops;
    this.#trips = parts.trips;
    this.#sites = parts.sites;
    this.#surface = parts.surface;
    this.#pelletMm3 = parts.pelletMm3;
  }

  /** Off to the mound for a pellet for the works built now; false when there is nothing to do. */
  setOut(i: number): boolean {
    const kit = this.#kit;
    const site = this.#sites.next();
    const mound = kit.places.mound;
    if (!site || !mound || mound.length === 0 || this.#ops.soilStock() < this.#pelletMm3) {
      return false;
    }
    kit.agents.item[i] = site.key;
    kit.goTo(i, STEP_TO_BUILD_SOIL, REGION_SURFACE, kit.pick(mound));
    return true;
  }

  /** Whether it may go on: out of the rain, its job there, the works not yet whole. */
  #wanted(i: number, ctx: BrainContext): boolean {
    const { agents, jobs } = this.#kit;
    if (ctx.sheltering || jobs.byId(agents.job[i] ?? -1) === null) return false;
    return (this.#sites.byKey(agents.item[i] ?? -1)?.missing ?? 0) > 0;
  }

  walk(i: number, _step: number, budget: number, ctx: BrainContext): number {
    if (this.#wanted(i, ctx)) return this.#kit.follow(i, budget, ctx, this);
    this.#giveUp(i);
    return 0;
  }

  arrive(i: number, step: number): void {
    const { takeMs, placeMs } = this.#kit.balance.build;
    if (step === STEP_TO_BUILD_SOIL) this.#kit.work(i, STEP_TAKE_BUILD_SOIL, takeMs);
    else this.#kit.work(i, STEP_PLACE_BUILD_SOIL, placeMs);
  }

  blocked(i: number): void {
    this.#giveUp(i);
  }

  face(): void {}

  finish(i: number, step: number, ctx: BrainContext): void {
    if (!this.#wanted(i, ctx)) this.#giveUp(i);
    else if (step === STEP_TAKE_BUILD_SOIL) this.#carry(i);
    else this.#place(i, ctx);
  }

  /** Off to the works with a pellet from the mound. */
  #carry(i: number): void {
    const kit = this.#kit;
    const spot = this.#spot;
    this.#sites.byKey(kit.agents.item[i] ?? -1)?.spot(kit.rng.int(ABREAST), spot);
    const cell = this.#surface.nearestWalkable(spot.x, spot.z, NEAR_CELLS);
    if (cell < 0 || !this.#ops.takeSoil(this.#pelletMm3)) {
      this.#giveUp(i);
      return;
    }
    kit.agents.carryKind[i] = CARRY_SOIL_CODE;
    kit.goTo(i, STEP_CARRY_BUILD_SOIL, REGION_SURFACE, cell);
  }

  /** Puts its pellet on; then back for another, or home. */
  #place(i: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const { agents } = kit;
    this.#sites.byKey(agents.item[i] ?? -1)?.add(1, ctx.events);
    agents.dropLoad(i);
    this.#trips.record('build', Math.max(0, ctx.simMs - (agents.tripStart[i] ?? 0)));
    agents.tripStart[i] = ctx.simMs;
    if (this.#allocator.keeps(agents, i, 'dig', ctx.colony, ctx) && this.setOut(i)) return;
    kit.leaveJob(i);
    agents.task[i] = TASK_NEST;
    kit.goHome(i);
  }

  #giveUp(i: number): void {
    this.#kit.agents.dropLoad(i);
    this.#kit.abort(i);
  }
}
