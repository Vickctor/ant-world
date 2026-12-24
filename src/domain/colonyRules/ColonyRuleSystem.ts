import { COLONY_RULES } from '@content/balance/colonyRules';
import { STAGE_LARVA } from '../colony/Brood';
import type { Colony } from '../colony/Colony';
import type { NeedsEvaluator } from '../colony/NeedsEvaluator';
import type { NoteOccasions } from '../notes/NoteOccasions';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import type { SpeciesProfile } from '../species/SpeciesProfile';
import type { RuleCondition, RuleData } from './ColonyRules';

export interface ColonyRuleParts {
  readonly species: SpeciesProfile;
  readonly needs: NeedsEvaluator;
  readonly occasions: NoteOccasions;
}

/**
 * Switches the player's rules on and off as their conditions come and go (M10-11): a rule, so
 * the same live and away. A switched rule holds for a while before it may switch back.
 */
export class ColonyRuleSystem implements SimSystem {
  readonly id = 'colonyRules';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #parts: ColonyRuleParts;

  constructor(parts: ColonyRuleParts) {
    this.#parts = parts;
  }

  update(context: SystemContext): void {
    const { state, events } = context;
    const rules = state.temporary?.rules;
    const { colony } = state;
    if (!rules || !colony) return;
    const now = state.clock.worldMs;
    for (let k = 0; k < rules.list.length; k++) {
      const rule = rules.list[k] as RuleData;
      const wanted = rule.on && this.#holds(state, colony, rule.when);
      if (wanted === rule.active) continue;
      if (rule.on && rule.sinceMs > 0 && now - rule.sinceMs < COLONY_RULES.holdMs) continue;
      rules.turn(k, wanted, now);
      if (wanted) events.emit({ type: 'RuleFired', when: rule.when, act: rule.act });
    }
    this.#seal(state, colony, rules.holdsSeal);
  }

  #holds(state: SimState, colony: Colony, when: RuleCondition): boolean {
    const { species, needs, occasions } = this.#parts;
    switch (when) {
      case 'sugarLow':
      case 'proteinLow': {
        const resource = when === 'sugarLow' ? 'sugar' : 'protein';
        const day = species.dailyUse(colony.population, colony.brood, resource);
        return colony.stores.amount(resource) < day * COLONY_RULES.lowBioDays;
      }
      case 'manyLarvae':
        return colony.brood.count(STAGE_LARVA) > colony.workers * COLONY_RULES.larvaePerWorker;
      case 'dirty':
        return needs.cleanlinessOf(colony) < COLONY_RULES.dirtyBelow;
      case 'rainComing':
        return occasions.raining(state) || occasions.rainStart(state) !== null;
      case 'spider':
        return spiderOut(state);
    }
  }

  /**
   * Keeps the entrance closed while a seal rule is active, however many there are, and digs it
   * open after the last one. With the self-closing upgrade switched on, that digs it open.
   */
  #seal({ temporary, clock }: SimState, colony: Colony, held: boolean): void {
    const seal = temporary?.seal;
    if (!seal) return;
    const now = clock.worldMs;
    const open = seal.phase === 'open' || seal.phase === 'opening';
    if (held) {
      if (open && !seal.heldOff) seal.enter('closing', now, true);
      return;
    }
    if (colony.projects.done('autoSeal') && !seal.autoOff) return;
    seal.heldOff = false;
    if (seal.byColony && !open)
      seal.enter(seal.phase === 'closing' ? 'open' : 'opening', now, true);
  }
}

function spiderOut({ prey }: SimState): boolean {
  for (const item of prey?.items ?? []) if (item.kind === 'spider') return true;
  return false;
}
