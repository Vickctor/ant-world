import type { ColonyLabor } from '../labor/ColonyLabor';
import type { Squads } from '../squad/Squads';
import { REGION_SURFACE } from '../world/Region';
import type { SpiderBalance } from './SpiderBalance';

/**
 * The ants a spider may go for (MS-11): those walking the garden without company, off the
 * nest's entrance, where the colony is thick. At an open entrance nobody guards it lies in
 * wait for anyone (MS-07): company does not help there. Looks through them all; allocates
 * nothing.
 */
export class LoneAnts {
  readonly #labor: ColonyLabor;
  readonly #entrance: { readonly x: number; readonly z: number };
  readonly #clearMm: number;
  readonly #balance: Pick<SpiderBalance, 'sightMm' | 'company'>;
  readonly #at = new Float32Array(3);
  /** Where the last one found is. */
  x = 0;
  z = 0;

  /** `clearMm`: nobody is taken this near the `entrance`. */
  constructor(
    labor: ColonyLabor,
    entrance: { readonly x: number; readonly z: number },
    clearMm: number,
    balance: Pick<SpiderBalance, 'sightMm' | 'company'>,
  ) {
    this.#labor = labor;
    this.#entrance = entrance;
    this.#clearMm = clearMm;
    this.#balance = balance;
  }

  /**
   * The slot of the nearest lone ant in sight of (x, z), or −1; `x`, `z` tell where it is. One
   * on its way home to rest is on its guard: it is not caught. `mouth`: the entrance is open
   * and unguarded, so those at it are caught too.
   */
  nearest(x: number, z: number, squads: Squads | null, mouth = false): number {
    const { agents, moves } = this.#labor;
    const at = this.#at;
    let best = this.#balance.sightMm;
    let found = -1;
    for (let i = 0; i < agents.count; i++) {
      if (moves.region[i] !== REGION_SURFACE || agents.ants[i]?.caste !== 'worker') continue;
      moves.position(i, at, 0);
      const ax = at[0] ?? 0;
      const az = at[2] ?? 0;
      const gap = Math.hypot(ax - x, az - z);
      if (gap >= best || squads?.isHurt(agents.ids[i] ?? 0)) continue;
      // Near a strong guard post it dares not (MS-10).
      if (squads?.guards?.covers(ax, az)) continue;
      // Last, since it looks at everyone again.
      if (!this.#exposed(i, ax, az, mouth)) continue;
      best = gap;
      found = i;
      this.x = ax;
      this.z = az;
    }
    return found;
  }

  #exposed(ant: number, x: number, z: number, mouth: boolean): boolean {
    const atMouth = Math.hypot(x - this.#entrance.x, z - this.#entrance.z) < this.#clearMm;
    return atMouth ? mouth : this.#alone(ant, x, z);
  }

  #alone(ant: number, x: number, z: number): boolean {
    const { agents, moves } = this.#labor;
    const { radiusMm, ants } = this.#balance.company;
    let others = 0;
    for (let i = 0; i < agents.count; i++) {
      if (i === ant || moves.region[i] !== REGION_SURFACE) continue;
      moves.position(i, this.#at, 0);
      const gap = Math.hypot((this.#at[0] ?? 0) - x, (this.#at[2] ?? 0) - z);
      if (gap <= radiusMm && ++others > ants) return false;
    }
    return true;
  }
}
