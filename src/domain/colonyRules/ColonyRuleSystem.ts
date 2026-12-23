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
      if (rule.act === 'seal') this.#seal(state, wanted);
      if (wanted) events.emit({ type: 'RuleFired', when: rule.when, act: rule.act });
    }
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
        return state.prey?.items.some((prey) => prey.kind === 'spider') ?? false;
    }
  }

  /** Closes the entrance when the rule comes on, and digs it open when it goes off. */
  #seal({ temporary, clock }: SimState, on: boolean): void {
    const seal = temporary?.seal;
    if (!seal) return;
    const now = clock.worldMs;
    if (on && (seal.phase === 'open' || seal.phase === 'opening')) {
      seal.enter('closing', now, true);
    } else if (!on && seal.byColony && seal.phase !== 'open' && seal.phase !== 'opening') {
      seal.enter(seal.phase === 'closing' ? 'open' : 'opening', now, true);
    }
  }
}
