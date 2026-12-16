import { WorkerOrder } from '../labor/WorkerOrder';
import { OUTSIDE_KINDS, SHARE_INDEX, SHARE_KINDS } from '../labor/WorkKind';
import type { SimState } from '../sim/SimState';
import type { SpeciesProfile } from '../species/SpeciesProfile';
import { REGION_NEST } from '../world/Region';

/**
 * Who answers a rally (MS-05, the owner's choice): the free ants only, those the player has
 * assigned to no work (MS-01b). By age they are the ones between the oldest, who work outside,
 * and the youngest, who nurse. Of them those already outside go first, then the older.
 * Asked when the player calls; may allocate.
 */
export class RallyCrew {
  readonly #order: WorkerOrder;
  readonly #quotas = new Int32Array(SHARE_KINDS.length);

  constructor(species: SpeciesProfile) {
    this.#order = new WorkerOrder(species);
  }

  /** How many ants are free, in a rally or not. */
  free(state: SimState): number {
    const { colony, shares } = state;
    if (!colony || !shares) return 0;
    shares.quotas(colony.population.countBy('worker'), this.#quotas);
    return this.#quotas[SHARE_INDEX.reserve] ?? 0;
  }

  /** The ids of at most `count` free ants, the first to go first. */
  pick(state: SimState, count: number): number[] {
    const labor = state.labor;
    const free = this.free(state);
    if (!labor || free === 0) return [];
    const { agents, moves } = labor;
    const now = state.clock.bioMs;
    let outside = 0;
    for (let k = 0; k < OUTSIDE_KINDS; k++) outside += this.#quotas[k] ?? 0;
    const nurses = this.#quotas[SHARE_INDEX.nurse] ?? 0;
    const candidates: { id: number; out: boolean; born: number }[] = [];
    for (let i = 0; i < agents.count; i++) {
      if (agents.caste(i) !== 'worker' || agents.ants[i]?.leaving) continue;
      if (this.#order.among(agents, i, outside, now, false)) continue;
      if (this.#order.among(agents, i, nurses, now, true)) continue;
      candidates.push({
        id: agents.ids[i] ?? 0,
        out: moves.region[i] !== REGION_NEST,
        born: agents.bornAt[i] ?? 0,
      });
    }
    candidates.sort((a, b) => Number(b.out) - Number(a.out) || a.born - b.born || a.id - b.id);
    return candidates.slice(0, Math.min(count, free)).map((ant) => ant.id);
  }
}
