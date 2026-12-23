import type { Colony } from '../colony/Colony';
import type { Resource } from '../colony/Stores';
import type { SpeciesProfile } from '../species/SpeciesProfile';

/**
 * The surplus („Többlet”, M2-08, ADR-0049): what lies in the stores above the colony's use for
 * `keepBioDays`, at its full appetite (workers, queen and larvae). Only the surplus can go
 * into an upgrade: the colony never builds from the food it needs. In the autumn and winter it
 * keeps `winterFactor` times as much, the winter's stores (M10-02).
 */
export class SurplusLedger {
  readonly #species: SpeciesProfile;
  readonly #keepBioDays: number;
  readonly #useScale: number;
  readonly #winterFactor: number;

  /** `useScale`: the game mode's share of the real use (DifficultyPolicy.consumptionScale). */
  constructor(species: SpeciesProfile, keepBioDays: number, useScale: number, winterFactor = 1) {
    if (!(keepBioDays >= 0)) throw new RangeError(`Bad days to keep: ${keepBioDays}`);
    this.#species = species;
    this.#keepBioDays = keepBioDays;
    this.#useScale = useScale;
    this.#winterFactor = winterFactor;
  }

  /** mg of `resource` the colony keeps back. */
  keptMg(colony: Colony, resource: Resource): number {
    const daily = this.#species.dailyUse(colony.population, colony.brood, resource);
    const winter = colony.hoarding ? this.#winterFactor : 1;
    return daily * this.#useScale * this.#keepBioDays * winter;
  }

  /** mg of `resource` above what it keeps back, 0 or more. */
  surplusMg(colony: Colony, resource: Resource): number {
    return Math.max(0, colony.stores.amount(resource) - this.keptMg(colony, resource));
  }
}
