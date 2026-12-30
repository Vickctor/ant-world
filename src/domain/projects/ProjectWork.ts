import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import type { BioMs } from '../core/units';
import { MS_PER_DAY, mg } from '../core/units';
import type { Rule, RuleContext } from '../rules/Rule';
import type { SugarPlenty } from '../rules/SugarPlenty';
import type { SurplusLedger } from './SurplusLedger';
import { atLevel, levelCost } from './Upgrade';

const MATERIALS = ['sugar', 'protein'] as const;

/**
 * The colony makes its upgrade (M2-08, ADR-0049): a share of the workers' time goes into it,
 * and it takes its material from the surplus as it goes; without surplus it waits. Then the
 * queen's extra ration, while that upgrade is done: from the stores, as her other food.
 * Step-size independent (proportional to the time passed), so live play and the time away
 * build alike.
 */
export class ProjectWork implements Rule {
  readonly id = 'projects';
  readonly #ledger: SurplusLedger;
  readonly #plenty: SugarPlenty | null;

  /** `plenty`: how much faster a plenty of sugar makes the work (M8-25); null: not at all. */
  constructor(ledger: SurplusLedger, plenty: SugarPlenty | null = null) {
    this.#ledger = ledger;
    this.#plenty = plenty;
  }

  apply(context: RuleContext, dtBio: BioMs): void {
    if (dtBio <= 0) return;
    const days = dtBio / MS_PER_DAY;
    this.#build(context, days);
    this.#feedQueen(context, days);
  }

  #build(context: RuleContext, days: number): void {
    const { colony } = context;
    const projects = colony.projects;
    const id = projects.building;
    if (id === null) return;
    const cost = levelCost(id, projects.level(id) + 1);
    // What is built of soil moves on with the ants' own trips (M3-02b).
    if (cost.by !== 'surplus') return;
    // How far the workers' time would take it.
    const time = colony.workers * UPGRADE_BALANCE.workShare * days;
    let step = (time * (this.#plenty?.building(colony) ?? 1)) / cost.workerDays;
    step = Math.min(step, 1 - projects.progressOf(id));
    if (!(step > 0)) return;
    // As far as the surplus allows.
    for (const resource of MATERIALS) {
      const need = cost.cost[resource] * step;
      if (need > 0)
        step = Math.min(step, this.#ledger.surplusMg(colony, resource) / cost.cost[resource]);
    }
    if (!(step > 0)) return;
    for (const resource of MATERIALS) {
      const need = cost.cost[resource] * step;
      if (need > 0) colony.stores.withdraw(resource, mg(need));
    }
    if (projects.advance(step)) {
      context.events.emit({ type: 'UpgradeDone', upgrade: id });
    }
  }

  #feedQueen(context: RuleContext, days: number): void {
    const { colony, difficulty } = context;
    const projects = colony.projects;
    const level = projects.level('queenCare');
    if (level < 1 || !colony.queen) {
      projects.queenFed = 0;
      return;
    }
    // Her extra ration grows with the boost she gets (M5-04).
    const { upkeep, layBoost } = UPGRADE_BALANCE.upgrades.queenCare;
    const more = atLevel(layBoost, level, 0) / atLevel(layBoost, 1, 1);
    let fed = 1;
    for (const resource of MATERIALS) {
      const need = upkeep[resource] * more * difficulty.consumptionScale * days;
      if (!(need > 0)) continue;
      fed = Math.min(fed, colony.stores.withdraw(resource, mg(need)) / need);
    }
    projects.queenFed = fed;
  }
}
