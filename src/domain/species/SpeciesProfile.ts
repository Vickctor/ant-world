import { CASTES, type Caste } from '../colony/Ant';
import { RESOURCES, type Resource, type ResourceAmounts } from '../colony/Stores';

/** Anything that can count its ants by caste (the population). */
export interface CasteCounts {
  countBy(caste: Caste): number;
}

/** A species' biology as numbers (content/species); the profile checks and serves them. */
export interface SpeciesData {
  readonly id: string;
  /**
   * Food one ant uses per biological day, in mg, by caste: sugar for energy, protein for
   * the queen's eggs (and, from M2-01, the larvae's growth).
   */
  readonly dailyFoodMg: Readonly<Record<Caste, ResourceAmounts>>;
}

/**
 * What a species is like (docs/ARCHITECTURE.md "Stratégiák"): how much its ants eat now;
 * development, laying, lifespan and work preferences join with the rules that use them
 * (M2-01, M2-02, M2-03). A new species is a new data file, not a new branch in the rules.
 */
export class SpeciesProfile {
  readonly id: string;
  readonly #daily: Float64Array;

  constructor(data: SpeciesData) {
    this.id = data.id;
    this.#daily = new Float64Array(CASTES.length * RESOURCES.length);
    for (const caste of CASTES) {
      for (const resource of RESOURCES) {
        const amount = data.dailyFoodMg[caste][resource];
        if (!Number.isFinite(amount) || amount < 0) {
          throw new RangeError(`${data.id}: bad daily ${resource} for a ${caste}: ${amount}`);
        }
        this.#daily[this.#slot(caste, resource)] = amount;
      }
    }
  }

  /** mg of `resource` a whole population uses per biological day. */
  colonyNeed(population: CasteCounts, resource: Resource): number {
    let perDay = 0;
    for (const caste of CASTES)
      perDay += population.countBy(caste) * this.dailyNeed(caste, resource);
    return perDay;
  }

  /** mg of `resource` one ant of `caste` uses per biological day. */
  dailyNeed(caste: Caste, resource: Resource): number {
    return this.#daily[this.#slot(caste, resource)] ?? 0;
  }

  #slot(caste: Caste, resource: Resource): number {
    return CASTES.indexOf(caste) * RESOURCES.length + RESOURCES.indexOf(resource);
  }
}
