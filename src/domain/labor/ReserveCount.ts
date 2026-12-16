import type { RestingCount } from '../rules/RuleSystem';
import type { SimState } from '../sim/SimState';
import { hasDigWork } from './digWork';
import { helpOf } from './helpOf';
import type { DirectiveView } from './LaborSystems';
import { SHARE_INDEX, SHARE_KINDS } from './WorkKind';
import type { WorkShares } from './WorkShares';

/**
 * How many workers rest as the reserve now (M2-07g, ADR-0048): the reserve's share of the
 * workers by the split the colony works to (a decision note's shift too), none while it is
 * out helping with an urgent meter or on a note's rally (M2-07f). Worked out from the state,
 * not from what the ants do, so live play and the time away eat the same. Allocates nothing.
 */
export class ReserveCount implements RestingCount {
  readonly #directives: DirectiveView | null;
  readonly #fallback: WorkShares;
  readonly #quotas = new Int32Array(SHARE_KINDS.length);

  /** `fallback`: the split without directives (the measurement scene). */
  constructor(directives: DirectiveView | null, fallback: WorkShares) {
    this.#directives = directives;
    this.#fallback = fallback;
  }

  of(state: SimState): number {
    const colony = state.colony;
    if (!colony) return 0;
    const directives = this.#directives;
    if ((directives?.rally(state) ?? false) || helpOf(state.chronicle.gauges) !== null) return 0;
    const shares = (directives ? directives.shares(state) : state.shares) ?? this.#fallback;
    // With nothing marked to dig, the diggers rest with the reserve (M3-01).
    const workers = colony.population.countBy('worker');
    if (hasDigWork(state)) shares.quotas(workers, this.#quotas);
    else shares.quotasIdleDig(workers, this.#quotas);
    // The ones in the player's squads are not of the reserve (MS-05b).
    return Math.max(0, (this.#quotas[SHARE_INDEX.reserve] ?? 0) - (state.squads?.size ?? 0));
  }
}
