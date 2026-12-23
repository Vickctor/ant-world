import { LACK_HUNGER, LACK_PROTEIN, LACK_THIRST } from '../colony/Hardship';
import { RESOURCES, type Resource } from '../colony/Stores';
import { type BioMs, MS_PER_DAY, mg } from '../core/units';
import type { Rule, RuleContext } from './Rule';

/** The lack an empty store of each resource is. */
const LACK_OF: Readonly<Record<Resource, number>> = {
  sugar: LACK_HUNGER,
  protein: LACK_PROTEIN,
  water: LACK_THIRST,
};

/**
 * The ants eat (M1-04): every ant takes its species' daily food from the stores, in
 * proportion to the biological time passed and to the difficulty's share of it (M2-03).
 * Linear in time and clamped at an empty store, so the result does not depend on the step
 * size. What it could not take it notes in the colony's hardship (the unmet share of the
 * step's need): `Privation` turns that into hunger. In the cold the colony burns less
 * (`Colony.appetite`, M4-02).
 *
 * It uses `resources`; where the game has weather, water is `Hydration`'s (M1-09).
 */
export class Metabolism implements Rule {
  readonly id = 'metabolism';
  readonly #resources: readonly Resource[];

  constructor(resources: readonly Resource[] = RESOURCES) {
    this.#resources = resources;
  }

  apply({ colony, species, difficulty }: RuleContext, dtBio: BioMs): void {
    if (dtBio <= 0) return;
    const days = dtBio / MS_PER_DAY;
    const { population, stores, hardship } = colony;
    for (const resource of this.#resources) {
      const daily = species.colonyNeed(population, resource, colony.restingWorkers);
      const thrift = resource === 'sugar' ? colony.projects.skills.sugar : 1;
      // Rationed (M10-02), the ants eat less of the food.
      const share = resource === 'water' ? 1 : colony.rationing.food;
      const need = daily * thrift * share * difficulty.consumptionScale * colony.appetite * days;
      const short = need > 0 ? 1 - stores.withdraw(resource, mg(need)) / need : 0;
      hardship.short[LACK_OF[resource]] = short;
    }
  }
}
