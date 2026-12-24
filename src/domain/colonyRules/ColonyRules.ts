import type { Hashable, StateHasher } from '../core/StateHasher';

export const RULE_CONDITIONS = [
  'sugarLow',
  'proteinLow',
  'manyLarvae',
  'dirty',
  'rainComing',
  'spider',
] as const;
export type RuleCondition = (typeof RULE_CONDITIONS)[number];

/** The works a rule may send more ants to. */
export const RULE_WORKS = ['forage', 'tend', 'clean', 'nurse'] as const;
export type RuleWork = (typeof RULE_WORKS)[number];

export const RULE_ACTIONS = [...RULE_WORKS, 'comeHome', 'seal'] as const;
export type RuleAction = (typeof RULE_ACTIONS)[number];

/** „If `when`, then `act`” as the player set it. */
export interface ColonyRule {
  readonly when: RuleCondition;
  readonly act: RuleAction;
  /** The ants a work gets; unused by the other actions. */
  readonly count: number;
  readonly on: boolean;
}

/** A rule with what the colony makes of it now; plain data for the save (schema 69). */
export interface RuleData extends ColonyRule {
  readonly active: boolean;
  /** When it last switched, in the garden's time; 0: never. */
  readonly sinceMs: number;
}

/**
 * The player's rules (M10-11, ADR-0141), first to last: where two want the same ants, the one
 * higher up gets them. They shift the work for a while and leave the player's split alone.
 */
export class ColonyRules implements Hashable {
  #list: readonly RuleData[];
  #version = 0;

  constructor(saved: readonly RuleData[] = []) {
    this.#list = saved.map((rule) => ({ ...rule }));
  }

  get list(): readonly RuleData[] {
    return this.#list;
  }

  /** Counts every change, for those that work out something from the rules. */
  get version(): number {
    return this.#version;
  }

  /** The player's rules anew; one that stays the same keeps its state. */
  replace(rules: readonly ColonyRule[]): void {
    this.#list = rules.map(({ when, act, count, on }, k) => {
      const old = this.#list[k];
      const same = on && old?.on && old.when === when && old.act === act;
      return {
        ...{ when, act, count, on },
        active: same ? old.active : false,
        sinceMs: same ? old.sinceMs : 0,
      };
    });
    this.#version++;
  }

  turn(k: number, active: boolean, atMs: number): void {
    const rule = this.#list[k];
    if (!rule || rule.active === active) return;
    this.#list = this.#list.with(k, { ...rule, active, sinceMs: atMs });
    this.#version++;
  }

  /** Whether an active rule keeps everyone in. */
  get stayIn(): boolean {
    for (const rule of this.#list) if (rule.active && rule.act === 'comeHome') return true;
    return false;
  }

  /** Whether an active rule keeps the entrance closed. */
  get holdsSeal(): boolean {
    for (const rule of this.#list) if (rule.active && rule.act === 'seal') return true;
    return false;
  }

  data(): RuleData[] {
    return this.#list.map((rule) => ({ ...rule }));
  }

  hashInto(hasher: StateHasher): void {
    for (const rule of this.#list) {
      hasher.string(rule.when).string(rule.act).uint32(rule.count).bool(rule.on);
      hasher.bool(rule.active).float64(rule.sinceMs);
    }
  }
}
