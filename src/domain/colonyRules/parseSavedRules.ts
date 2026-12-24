import { flag, list, nonNegative, oneOf, positiveInteger, record } from '../sim/saveFields';
import { RULE_ACTIONS, RULE_CONDITIONS, type RuleData } from './ColonyRules';

/** The save's colony rules (schema 69, M10-11). */
export function parseRules(raw: unknown, path: string): RuleData[] {
  return list(raw, path).map((item, k) => {
    const at = `${path}.${k}`;
    const rule = record(item, at);
    return {
      when: oneOf(rule.when, RULE_CONDITIONS, `${at}.when`),
      act: oneOf(rule.act, RULE_ACTIONS, `${at}.act`),
      count: positiveInteger(rule.count, `${at}.count`),
      on: flag(rule.on, `${at}.on`),
      active: flag(rule.active, `${at}.active`),
      sinceMs: nonNegative(rule.sinceMs, `${at}.sinceMs`),
    };
  });
}
