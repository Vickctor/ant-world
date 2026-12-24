import { SHARE_KINDS, type ShareKind } from '../labor/WorkKind';
import { WorkShares } from '../labor/WorkShares';
import type { SimState } from '../sim/SimState';
import { type ColonyRules, RULE_WORKS, type RuleData } from './ColonyRules';

/**
 * The split as the active rules move it (M10-11): each sends its ants from the resting reserve
 * to its work, the higher rule first. Worked out again only when the split, the rules or the
 * headcount change.
 */
export class RuledShares {
  readonly #table = Object.fromEntries(SHARE_KINDS.map((kind) => [kind, 0])) as Record<
    ShareKind,
    number
  >;
  readonly #counts = new Int32Array(SHARE_KINDS.length);
  #moved: WorkShares | null = null;
  #base: WorkShares | null = null;
  #rules: ColonyRules | null = null;
  #splitVersion = -1;
  #rulesVersion = -1;
  #workers = -1;

  apply(state: SimState, base: WorkShares): WorkShares {
    const rules = state.temporary?.rules;
    const workers = state.colony?.workers ?? 0;
    if (!rules || workers === 0 || !movesAnts(rules.list)) return base;
    if (this.#stale(base, rules, workers)) this.#move(base, rules.list, workers);
    return this.#moved ?? base;
  }

  /** Whether anything the moved split is worked out from changed; notes what it is now. */
  #stale(base: WorkShares, rules: ColonyRules, workers: number): boolean {
    const same =
      base === this.#base &&
      rules === this.#rules &&
      base.version === this.#splitVersion &&
      rules.version === this.#rulesVersion &&
      workers === this.#workers;
    this.#base = base;
    this.#rules = rules;
    this.#splitVersion = base.version;
    this.#rulesVersion = rules.version;
    this.#workers = workers;
    return !same;
  }

  #move(base: WorkShares, rules: readonly RuleData[], workers: number): void {
    const table = this.#table;
    base.quotas(workers, this.#counts);
    for (let k = 0; k < SHARE_KINDS.length; k++) {
      table[SHARE_KINDS[k] as ShareKind] = this.#counts[k] ?? 0;
    }
    for (const rule of rules) {
      const work = RULE_WORKS.find((kind) => kind === rule.act);
      if (!rule.active || !work) continue;
      const moved = Math.min(rule.count, table.reserve);
      table.reserve -= moved;
      table[work] += moved;
    }
    if (this.#moved) this.#moved.set(table);
    else this.#moved = new WorkShares(table);
    this.#moved.eatLike(base);
  }
}

function movesAnts(rules: readonly RuleData[]): boolean {
  for (const rule of rules) {
    if (rule.active && rule.act !== 'comeHome' && rule.act !== 'seal') return true;
  }
  return false;
}
