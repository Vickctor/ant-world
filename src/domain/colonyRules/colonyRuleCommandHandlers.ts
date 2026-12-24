import { COLONY_RULES } from '@content/balance/colonyRules';
import type { CommandHandlers } from '../sim/CommandHandler';
import type { SimState } from '../sim/SimState';
import { type ColonyRule, RULE_ACTIONS, RULE_CONDITIONS } from './ColonyRules';

/** The rules the colony has room for: one, and one more for each level of the upgrade. */
export function ruleSlots({ colony }: Pick<SimState, 'colony'>): number {
  return COLONY_RULES.baseSlots + (colony?.projects.level('ruleSlots') ?? 0);
}

function isRule(rule: ColonyRule): boolean {
  const counts: readonly number[] = COLONY_RULES.counts;
  return (
    RULE_CONDITIONS.includes(rule.when) &&
    RULE_ACTIONS.includes(rule.act) &&
    counts.includes(rule.count) &&
    typeof rule.on === 'boolean'
  );
}

/** The player sets the colony's rules anew (M10-11), in their order. */
export const COLONY_RULE_HANDLERS: Pick<CommandHandlers, 'SetRules'> = {
  SetRules: {
    validate(state, { rules }) {
      if (!state.temporary || !state.colony) return 'no-change';
      if (!Array.isArray(rules) || !rules.every(isRule)) return 'invalid-value';
      return rules.length > ruleSlots(state) ? 'invalid-value' : null;
    },
    apply({ temporary }, { rules }) {
      temporary?.rules.replace(rules);
    },
  },
};
