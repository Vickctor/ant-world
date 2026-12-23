import { MS_PER_HOUR } from '../core/units';
import type { PreyVisit } from './Prey';
import type { PreyBalance } from './PreyBalance';

/** When a ladybird larva begins to eat the aphids, in garden time. */
export function huntFrom(visit: PreyVisit, balance: PreyBalance): number {
  return visit.arrivesAt + balance.aphids.settleMs;
}

/** When it leaves them: it sets off for the garden's edge. */
export function huntUntil(visit: PreyVisit, balance: PreyBalance): number {
  return visit.leavesAt - balance.leaveAheadMs;
}

/**
 * What the garden's ladybird larvae take of the aphids (MS-08): known from their visits' times
 * alone, so a long step and many short ones take the same, wherever a larva happens to walk.
 */
export class AphidHunt {
  readonly #balance: PreyBalance;
  readonly #ratePerMs: number;

  constructor(balance: PreyBalance) {
    const { sharePerHour } = balance.aphids;
    if (!(sharePerHour >= 0 && sharePerHour < 1)) {
      throw new RangeError(`Bad share of aphids eaten: ${sharePerHour}`);
    }
    this.#balance = balance;
    this.#ratePerMs = -Math.log(1 - sharePerHour) / MS_PER_HOUR;
  }

  /** The rate (per ms) at which the aphids on `plant` are eaten at garden time `at`. */
  rateAt(prey: readonly PreyVisit[], plant: number, at: number): number {
    let rate = 0;
    for (const visit of prey) {
      if (visit.plant !== plant) continue;
      const from = huntFrom(visit, this.#balance);
      const until = huntUntil(visit, this.#balance);
      if (at >= from && at < until) rate += this.#ratePerMs;
    }
    return rate;
  }

  /**
   * About how many aphids `visit`'s larva ate, `left` of them being left (M5-03b); `unguarded`:
   * the share of its eating the aphids' guards leave.
   */
  eatenBy(visit: PreyVisit, left: number, unguarded: number): number {
    const ms = Math.max(0, huntUntil(visit, this.#balance) - huntFrom(visit, this.#balance));
    return left * (Math.exp(this.#ratePerMs * ms * unguarded) - 1);
  }

  /** The next moment after `after`, at most `limit`, at which that rate may change. */
  nextChange(prey: readonly PreyVisit[], plant: number, after: number, limit: number): number {
    let next = limit;
    for (const visit of prey) {
      if (visit.plant !== plant) continue;
      const from = huntFrom(visit, this.#balance);
      const until = huntUntil(visit, this.#balance);
      if (from > after && from < next) next = from;
      if (until > after && until < next) next = until;
    }
    return next;
  }
}
