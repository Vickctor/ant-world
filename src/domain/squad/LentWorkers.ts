import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import { OUTSIDE_KINDS, SHARE_INDEX, SHARE_KINDS } from '../labor/WorkKind';
import type { SimState } from '../sim/SimState';

type Crew = Pick<SimState, 'colony' | 'shares' | 'squads' | 'trails'>;

/**
 * The workers a hunt borrows (M8-15, ADR-0159): with too few free ants, some of those who work
 * outside go along, and go back to their work after it. The player's split keeps its numbers;
 * who is borrowed is not written down: it is as many as the squads and the trails hold beyond
 * the free ants. Allocates nothing.
 */
export class LentWorkers {
  readonly #quotas = new Int32Array(SHARE_KINDS.length);

  /** How many are away from their work now. */
  now(state: Crew): number {
    if (!this.#read(state)) return 0;
    const away = (state.squads?.size ?? 0) + (state.trails?.size ?? 0);
    return Math.max(0, away - (this.#quotas[SHARE_INDEX.reserve] ?? 0));
  }

  /** How many more a hunt can borrow: at most a share of the outside workers is ever away. */
  more(state: Crew): number {
    const lent = this.now(state);
    if (!this.#read(state)) return 0;
    let outside = 0;
    for (let k = 0; k < OUTSIDE_KINDS; k++) outside += this.#quotas[k] ?? 0;
    return Math.max(0, Math.floor(outside * DIRECTIVES_BALANCE.squads.lentShare) - lent);
  }

  #read({ colony, shares }: Crew): boolean {
    if (!colony || !shares) return false;
    shares.quotas(colony.population.countBy('worker'), this.#quotas);
    return true;
  }
}
