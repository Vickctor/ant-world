import type { DepotStore } from '../../works/DepotStore';
import type { Depot } from '../../works/Earthworks';
import type { FoodLoad } from '../../world/FoodItem';
import { REGION_SURFACE } from '../../world/Region';
import {
  type AntAgents,
  CARRY_PROTEIN,
  CARRY_STRIDE,
  CARRY_SUGAR,
  CARRY_WATER,
  STATE_MOVING,
  STEP_DROP_DEPOT,
  STEP_TO_DEPOT,
} from '../AntAgents';
import type { BrainContext } from './BrainContext';
import type { BrainKit } from './BrainKit';
import type { Errand } from './Errand';
import type { Foraging } from './Foraging';
import type { SurfaceCells } from './LaborPlaces';

/** How far from its middle a free cell of the depot is looked for (cells). */
const NEAR_CELLS = 4;

/**
 * A hauler puts its load down in a depot instead of carrying it home (M8-03, ADR-0147), and goes
 * back to the food for more; others fetch it home from there. With the depot given up on the
 * way it goes home with its load.
 */
export class Depositing implements Errand {
  readonly steps = [STEP_TO_DEPOT, STEP_DROP_DEPOT] as const;
  readonly #kit: BrainKit;
  readonly #depots: DepotStore;
  readonly #surface: SurfaceCells;
  readonly #foraging: Foraging;
  readonly #pos = new Float32Array(3);
  readonly #load: FoodLoad = { sugarMg: 0, proteinMg: 0, waterMg: 0, materialMg: 0 };

  constructor(parts: {
    readonly kit: BrainKit;
    readonly depots: DepotStore;
    readonly surface: SurfaceCells;
    readonly foraging: Foraging;
  }) {
    this.#kit = parts.kit;
    this.#depots = parts.depots;
    this.#surface = parts.surface;
    this.#foraging = parts.foraging;
  }

  walk(i: number, _step: number, budget: number, ctx: BrainContext): number {
    return this.#kit.follow(i, budget, ctx, this);
  }

  arrive(i: number, _step: number, ctx: BrainContext): void {
    const { unloadTime } = ctx.colony.projects.skills;
    this.#kit.work(i, STEP_DROP_DEPOT, this.#kit.balance.work.unloadMs * unloadTime);
  }

  blocked(i: number): void {
    this.#kit.toStore(i);
  }

  face(): void {}

  finish(i: number, _step: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const pos = this.#pos;
    kit.moves.position(i, pos, 0);
    const depot = this.#depots.at(pos[0] ?? 0, pos[2] ?? 0);
    if (!depot) {
      kit.toStore(i);
      return;
    }
    this.#depots.bring(depot, loadOf(kit.agents, i, this.#load));
    kit.agents.dropLoad(i);
    kit.agents.ants[i]?.life.did('loads', ctx.bioMs);
    this.#foraging.afterUnload(i, ctx);
  }

  /** Sends ant `i` with its load to `depot`; false when it cannot be reached. */
  static send(kit: BrainKit, surface: SurfaceCells, i: number, { ring }: Depot): boolean {
    const cell = surface.nearestWalkable(ring.x, ring.z, NEAR_CELLS);
    if (cell < 0) return false;
    kit.agents.step[i] = STEP_TO_DEPOT;
    kit.agents.state[i] = STATE_MOVING;
    const { reachMm } = kit.balance;
    const spread = kit.rng.int(1 << 16);
    kit.route.setGoalNear(i, REGION_SURFACE, cell, ring.x, ring.z, reachMm + 4, spread);
    return true;
  }
}

function loadOf({ carry }: AntAgents, i: number, load: FoodLoad): FoodLoad {
  const at = i * CARRY_STRIDE;
  load.sugarMg = carry[at + CARRY_SUGAR] ?? 0;
  load.proteinMg = carry[at + CARRY_PROTEIN] ?? 0;
  load.waterMg = carry[at + CARRY_WATER] ?? 0;
  return load;
}
