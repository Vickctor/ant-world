import { looksForFood } from '../labor/AntAgents';
import type { Searching } from '../labor/away/AwayDiscovery';
import type { AntsNear } from '../prey/AntsNear';
import { searchMm } from '../projects/upgradeEffects';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import type { GardenSight } from './GardenSight';
import { REGION_NEST, REGION_SURFACE } from './Region';

/** How often the ground is passed while the colony is away (content/balance/away.ts `find`). */
export interface PassingBalance {
  readonly nearMs: number;
  readonly farMm: number;
  readonly farPower: number;
  /** How far from the entrance the idle gatherers look (mm). */
  readonly nearMm: number;
  /** A longer step than this is a catch-up's. */
  readonly awayStepMs: number;
}

export interface SightParts {
  readonly balance: PassingBalance;
  readonly entrance: { readonly x: number; readonly z: number };
  readonly ants: AntsNear;
  /** Who looked for food in the last catch-up step. */
  readonly away: Searching;
}

/**
 * Follows what the colony's ants see of the garden (MS-04, ADR-0069), once a second: the ground
 * under them, the food a scout turns to, the insects any ant outside meets. Runs after the
 * insects, so it sees where everyone stands. Away, the searching ants pass each square as often
 * as they come upon things there; insects are not met, since nobody could hunt them.
 */
export class SightSystem implements SimSystem {
  readonly id = 'sight';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #parts: SightParts;
  readonly #at = new Float32Array(3);
  /** From the first catch-up on. */
  #passing: Passing | null = null;
  readonly #search = { near: 0, far: 0 };

  constructor(parts: SightParts) {
    this.#parts = parts;
  }

  update({ state, dtSim }: SystemContext): void {
    const { sight, clock } = state;
    if (!sight) return;
    const { entrance, balance } = this.#parts;
    if (!sight.begun) sight.begin(entrance.x, entrance.z, clock.worldMs);
    if (dtSim > balance.awayStepMs) {
      const nearMm = searchMm(state.colony?.projects, balance.nearMm);
      this.#passAway(sight, dtSim, clock.worldMs, nearMm);
    } else this.#lookRound(state, sight, clock.worldMs);
    // What the colony knows of, however it came to: the news is home, or a squad is at it.
    for (const job of state.labor?.jobs.jobs ?? []) {
      if (job.kind === 'haul') sight.seeFood(job.target);
    }
    for (const { order } of state.squads?.list ?? []) {
      if (order.item !== null) sight.seeFood(order.item);
    }
    sight.forget(
      (id) => (state.food?.byId(id) ?? null) !== null,
      (id) => (state.prey?.byId(id) ?? null) !== null,
    );
  }

  #lookRound(state: SimState, sight: GardenSight, now: number): void {
    const labor = state.labor;
    if (labor) {
      for (let i = 0; i < labor.agents.count; i++) this.#lookAt(state, labor, sight, i, now);
    }
    this.#meetPrey(state, sight, now);
  }

  /** What ant `i` sees where it stands outside. */
  #lookAt(
    { food }: SimState,
    { agents, moves }: NonNullable<SimState['labor']>,
    sight: GardenSight,
    i: number,
    now: number,
  ): void {
    const region = moves.region[i];
    if (region === REGION_NEST) return;
    moves.position(i, this.#at, 0);
    // A scout on its way to a piece of food, or home from it with the news (in the 20 m forest
    // too, M7-02c2c1).
    const item = agents.item[i] ?? -1;
    if (item >= 0 && looksForFood(agents.task[i]) && food?.byId(item)) sight.seeFood(item);
    // Out in the 20 m forest (M7-02c2): its region is explored.
    if (region !== REGION_SURFACE) {
      sight.far?.walk(this.#at[0] ?? 0, this.#at[2] ?? 0, now);
    } else sight.walk(this.#at[0] ?? 0, this.#at[2] ?? 0, now);
  }

  #meetPrey({ prey, squads }: SimState, sight: GardenSight, now: number): void {
    if (!prey) return;
    const { seeMm } = sight.balance.prey;
    for (const insect of prey.items) {
      prey.spot(insect, this.#at);
      const hunted = squads?.list.some(({ order }) => order.prey === insect.id) ?? false;
      const x = this.#at[0] ?? 0;
      const z = this.#at[1] ?? 0;
      if (hunted || this.#parts.ants.nearest(x, z, seeMm, this.#at)) sight.seePrey(insect.id, now);
    }
  }

  /** `nearMm`: how far the idle gatherers search (M5-04, wider scouting). */
  #passAway(sight: GardenSight, dtMs: number, now: number, nearMm: number): void {
    const { away } = this.#parts;
    const far = Math.sqrt(away.scouts);
    const near = Math.sqrt(away.scouts + away.searchers);
    if (this.#passing?.nearMm !== nearMm) this.#passing = passing(sight, this.#parts, nearMm);
    const { needs, isNear } = this.#passing;
    this.#search.near = near;
    this.#search.far = far;
    sight.passAwayAll(needs, isNear, this.#search, dtMs, now);
  }
}

interface Passing {
  /** How far the idle gatherers search (mm). */
  readonly nearMm: number;
  /** Whether the idle gatherers look there too. */
  readonly isNear: readonly boolean[];
  /** The mean search (ms × √ants) between two passings. */
  readonly needs: Float64Array;
}

/** How often each square is passed, by how far its middle is from the entrance. */
function passing(sight: GardenSight, { balance, entrance }: SightParts, nearMm: number): Passing {
  const { side } = sight;
  const { nearMs, farMm, farPower } = balance;
  const away = Array.from({ length: side * side }, (_, k) =>
    Math.hypot(
      sight.middle(k % side) - entrance.x,
      sight.middle(Math.floor(k / side)) - entrance.z,
    ),
  );
  return {
    nearMm,
    isNear: away.map((d) => d <= nearMm),
    needs: Float64Array.from(away, (d) => nearMs * (1 + (d / farMm) ** farPower)),
  };
}
