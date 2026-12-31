import { SOLDIER_BALANCE } from '@content/balance/soldiers';
import type { Ant } from '../colony/Ant';
import type { SimState } from '../sim/SimState';
import { REGION_SURFACE } from '../world/Region';
import type { Squad } from './Squad';

export interface Spot {
  readonly x: number;
  readonly z: number;
}

/**
 * The ants at a place in the forest: how strong the squads and guards sent there are, and who
 * else walks in it (the web M7-06, the special areas M7-07). Allocates nothing.
 */
export class AntsAt {
  readonly #at = new Float32Array(3);

  /** The strength of the squads and guards sent to `spot`, there now; `away`: of all sent. */
  strength(state: SimState, spot: Spot, nearMm: number, away: boolean): number {
    const { squads } = state;
    let strength = 0;
    for (const squad of squads?.list ?? []) {
      strength += this.#sent(state, squad, spot, nearMm, away);
    }
    for (const { watch } of squads?.guards?.posts ?? []) {
      strength += this.#sent(state, watch, spot, nearMm, away);
    }
    return strength;
  }

  #sent(
    { labor, colony }: SimState,
    squad: Squad,
    spot: Spot,
    nearMm: number,
    away: boolean,
  ): number {
    const { order } = squad;
    if (order.prey !== null || Math.hypot(order.x - spot.x, order.z - spot.z) > nearMm) return 0;
    if (away) return squad.size;
    let strength = 0;
    for (const id of squad.ants) {
      const i = labor?.agents.indexOf(id) ?? -1;
      if (!labor || i < 0 || labor.moves.region[i] !== REGION_SURFACE) continue;
      labor.moves.position(i, this.#at, 0);
      if (this.#gap(spot) > nearMm) continue;
      const might = SOLDIER_BALANCE.fight * (colony?.projects.skills.might ?? 1);
      strength += labor.agents.ants[i]?.soldier ? might : 1;
    }
    return strength;
  }

  /** A worker within `reachMm` of `spot` now, or null; the squads and the guards mind themselves. */
  gatherer({ labor, squads }: SimState, spot: Spot, reachMm: number): Ant | null {
    if (!labor) return null;
    const { agents, moves } = labor;
    for (let i = 0; i < agents.count; i++) {
      if (moves.region[i] !== REGION_SURFACE || agents.ants[i]?.caste !== 'worker') continue;
      moves.position(i, this.#at, 0);
      if (this.#gap(spot) > reachMm) continue;
      const id = agents.ids[i] ?? 0;
      if (squads?.has(id) || squads?.guards?.has(id) || squads?.isHurt(id)) continue;
      return agents.ants[i] ?? null;
    }
    return null;
  }

  /** Whether any ant at all is within `nearMm` of `spot` now: it sees what is there. */
  anyNear({ labor }: SimState, spot: Spot, nearMm: number): boolean {
    if (!labor) return false;
    const { agents, moves } = labor;
    for (let i = 0; i < agents.count; i++) {
      if (moves.region[i] !== REGION_SURFACE) continue;
      moves.position(i, this.#at, 0);
      if (this.#gap(spot) <= nearMm) return true;
    }
    return false;
  }

  /** Where the last ant looked at is (mm). */
  get at(): Spot {
    return { x: this.#at[0] ?? 0, z: this.#at[2] ?? 0 };
  }

  /** How far the position just read is from `spot` (mm). */
  #gap({ x, z }: Spot): number {
    return Math.hypot((this.#at[0] ?? 0) - x, (this.#at[2] ?? 0) - z);
  }
}
