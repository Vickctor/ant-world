import type { AntAgents } from '../labor/AntAgents';
import { WorkerOrder } from '../labor/WorkerOrder';
import { OUTSIDE_KINDS, SHARE_INDEX, SHARE_KINDS } from '../labor/WorkKind';
import type { SimState } from '../sim/SimState';
import type { SpeciesProfile } from '../species/SpeciesProfile';
import { REGION_NEST } from '../world/Region';
import { LentWorkers } from './LentWorkers';

/**
 * Who can be in a squad (MS-05, the owner's choice): the free ants only, those the player has
 * assigned to no work (MS-01b) and sent in no squad yet. By age they are the ones between the oldest, who work outside,
 * and the youngest, who nurse. Of them those already outside go first, then the older.
 * The soldiers go before them all, whatever work their age gives them (M8-01b): the split's order
 * closes up behind them. A hunt may borrow outside workers beside them (M8-15). Asked when the player forms a squad; may allocate.
 */
export class SquadRecruits {
  readonly #order: WorkerOrder;
  readonly #quotas = new Int32Array(SHARE_KINDS.length);
  readonly #lent = new LentWorkers();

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

  /** How many ants a new squad can have: the free ones, and the guards at their posts (MS-10). */
  forSquad(state: SimState): number {
    const guards = state.squads?.guards;
    return this.free(state) + (guards ? guards.size - guards.called : 0);
  }

  /** How many a hunt can have: beside those, the outside workers it may borrow (M8-15). */
  forHunt(state: SimState): number {
    return this.forSquad(state) + this.#lent.more(state);
  }

  /**
   * At most `count` ants for a squad bound for (x, z): the soldiers first (M8-01b), then the
   * guards of the nearest posts, and of both the guards before the free ones; for a hunt that
   * is still short, outside workers last (M8-15).
   */
  pickSquad(state: SimState, count: number, x: number, z: number, hunt = false): number[] {
    const posts = [...(state.squads?.guards?.posts ?? [])];
    posts.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
    const guards = posts.flatMap(({ watch }) => [...watch.ants]);
    const free = this.#choose(state, Math.min(count, this.free(state)), true);
    const first = [...guards, ...free];
    if (hunt && first.length < count) first.push(...this.#borrow(state, count, first));
    const soldier = (id: number) => state.colony?.population.byId(id)?.soldier ?? false;
    return [...first.filter(soldier), ...first.filter((id) => !soldier(id))].slice(0, count);
  }

  /** The ids of at most `count` free ants, the first to go first. */
  pick(state: SimState, count: number): number[] {
    return this.#choose(state, Math.min(count, this.free(state)), false);
  }

  /**
   * For work the split already counts (the guard, MS-10): however many the split leaves free,
   * the soldiers first (M8-01b).
   */
  pickAny(state: SimState, count: number): number[] {
    return this.#choose(state, count, true);
  }

  /** A soldier who could go now, or null: the first by its slot. Allocates nothing. */
  freeSoldier({ labor, squads, trails }: SimState): number | null {
    const agents = labor?.agents;
    for (let i = 0; agents && i < agents.count; i++) {
      const ant = agents.ants[i];
      if (!ant?.soldier || ant.leaving) continue;
      if (!squads?.has(ant.id) && !trails?.has(ant.id)) return ant.id;
    }
    return null;
  }

  /** The outside workers who go along to make `taken` up to `count`; no nurses (M8-15). */
  #borrow(state: SimState, count: number, taken: readonly number[]): number[] {
    const short = Math.min(count - taken.length, this.#lent.more(state));
    const nurses = this.#quotas[SHARE_INDEX.nurse] ?? 0;
    return this.#rank(state, short, true, (agents, i) => {
      if (taken.includes(agents.ids[i] ?? 0) || !this.#canGo(state, agents, i)) return false;
      if (agents.ants[i]?.soldier) return true;
      return !this.#order.among(agents, i, nurses, state.clock.bioMs, true, state.squads);
    });
  }

  /** At most `count` free ants, the first to go first; with `soldiers`, those before all. */
  #choose(state: SimState, count: number, soldiers: boolean): number[] {
    this.free(state);
    return this.#rank(state, count, soldiers, (agents, i) =>
      soldiers && agents.ants[i]?.soldier
        ? this.#canGo(state, agents, i)
        : this.#isFree(state, agents, i),
    );
  }

  /** At most `count` of the ants that `may` go: the soldiers (if asked), those out, the older. */
  #rank(
    { labor }: SimState,
    count: number,
    soldiers: boolean,
    may: (agents: AntAgents, i: number) => boolean,
  ): number[] {
    if (!labor || count <= 0) return [];
    const { agents, moves } = labor;
    const candidates: { id: number; soldier: boolean; out: boolean; born: number }[] = [];
    for (let i = 0; i < agents.count; i++) {
      if (!may(agents, i)) continue;
      candidates.push({
        id: agents.ids[i] ?? 0,
        soldier: soldiers && (agents.ants[i]?.soldier ?? false),
        out: moves.region[i] !== REGION_NEST,
        born: agents.bornAt[i] ?? 0,
      });
    }
    candidates.sort(
      (a, b) =>
        Number(b.soldier) - Number(a.soldier) ||
        Number(b.out) - Number(a.out) ||
        a.born - b.born ||
        a.id - b.id,
    );
    return candidates.slice(0, count).map((ant) => ant.id);
  }

  /** Whether ant `i` is a worker in no squad, at no post, laying no trail and not leaving. */
  #canGo({ squads, trails }: SimState, agents: AntAgents, i: number): boolean {
    if (agents.caste(i) !== 'worker' || agents.ants[i]?.leaving) return false;
    const id = agents.ids[i] ?? 0;
    return !squads?.has(id) && !trails?.has(id);
  }

  /** Whether ant `i` is neither of the oldest, who work outside, nor of the nurses; by `free`'s quotas. */
  #isFree(state: SimState, agents: AntAgents, i: number): boolean {
    if (!this.#canGo(state, agents, i)) return false;
    const { squads } = state;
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
