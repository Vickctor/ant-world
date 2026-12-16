import type { AntAgents } from '../labor/AntAgents';
import { WorkerOrder } from '../labor/WorkerOrder';
import { OUTSIDE_KINDS, SHARE_INDEX, SHARE_KINDS } from '../labor/WorkKind';
import type { SimState } from '../sim/SimState';
import type { SpeciesProfile } from '../species/SpeciesProfile';
import { REGION_NEST } from '../world/Region';

/**
 * Who can be in a squad (MS-05, the owner's choice): the free ants only, those the player has
 * assigned to no work (MS-01b) and sent in no squad yet. By age they are the ones between the oldest, who work outside,
 * and the youngest, who nurse. Of them those already outside go first, then the older.
 * Asked when the player forms a squad; may allocate.
 */
export class SquadRecruits {
  readonly #order: WorkerOrder;
  readonly #quotas = new Int32Array(SHARE_KINDS.length);

  constructor(species: SpeciesProfile) {
    this.#order = new WorkerOrder(species);
  }

  /** How many ants are free: in no work, in no squad, and laying no trail (MS-06). */
  free(state: SimState): number {
    const { colony, shares } = state;
    if (!colony || !shares) return 0;
    shares.quotas(colony.population.countBy('worker'), this.#quotas);
    return Math.max(
      0,
      (this.#quotas[SHARE_INDEX.reserve] ?? 0) -
        (state.squads?.size ?? 0) -
        (state.trails?.size ?? 0),
    );
  }

  /** The ids of at most `count` free ants, the first to go first. */
  pick(state: SimState, count: number): number[] {
    const labor = state.labor;
    const free = this.free(state);
    if (!labor || free === 0) return [];
    const { agents, moves } = labor;
    const candidates: { id: number; out: boolean; born: number }[] = [];
    for (let i = 0; i < agents.count; i++) {
      if (!this.#isFree(state, agents, i)) continue;
      candidates.push({
        id: agents.ids[i] ?? 0,
        out: moves.region[i] !== REGION_NEST,
        born: agents.bornAt[i] ?? 0,
      });
    }
    candidates.sort((a, b) => Number(b.out) - Number(a.out) || a.born - b.born || a.id - b.id);
    return candidates.slice(0, Math.min(count, free)).map((ant) => ant.id);
  }

  /** Whether ant `i` is neither of the oldest, who work outside, nor of the nurses; by `free`'s quotas. */
  #isFree(state: SimState, agents: AntAgents, i: number): boolean {
    const { squads } = state;
    if (agents.caste(i) !== 'worker' || agents.ants[i]?.leaving) return false;
    const id = agents.ids[i] ?? 0;
    if (squads?.has(id) || state.trails?.has(id)) return false;
    let outside = 0;
    for (let k = 0; k < OUTSIDE_KINDS; k++) outside += this.#quotas[k] ?? 0;
    const nurses = this.#quotas[SHARE_INDEX.nurse] ?? 0;
    const now = state.clock.bioMs;
    return (
      !this.#order.among(agents, i, outside, now, false, squads) &&
      !this.#order.among(agents, i, nurses, now, true, squads)
    );
  }
}
