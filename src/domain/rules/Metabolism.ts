import { RESOURCES, type Resource } from '../colony/Stores';
import { type BioMs, MS_PER_DAY, mg } from '../core/units';
import type { Rule, RuleContext } from './Rule';

/**
 * The ants eat (M1-04): every ant takes its species' daily food from the stores, in
 * proportion to the biological time passed. Linear in time and clamped at an empty store,
 * so the result does not depend on the step size. Hunger's effects (slowing down, dying)
 * come with the difficulty modes (M2-03); temperature and night with M1-12 and M4.
 *
 * It uses `resources`; where the game has weather, water is `Hydration`'s (M1-09).
 */
export class Metabolism implements Rule {
  readonly id = 'metabolism';
  readonly #resources: readonly Resource[];

  constructor(resources: readonly Resource[] = RESOURCES) {
    this.#resources = resources;
  }

  apply({ colony, species }: RuleContext, dtBio: BioMs): void {
    if (dtBio <= 0) return;
    const days = dtBio / MS_PER_DAY;
    const { population, stores } = colony;
    for (const resource of this.#resources) {
      const perDay = species.colonyNeed(population, resource);
      if (perDay > 0) stores.withdraw(resource, mg(perDay * days));
    }
  }
}
