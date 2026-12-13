import type { Hashable, StateHasher } from '../core/StateHasher';
import { type Mg, mg } from '../core/units';

export const RESOURCES = ['sugar', 'protein', 'water'] as const;
/**
 * What the colony stores (docs/ARCHITECTURE.md "Kolónia"): energy, building material, and
 * water (M1-09).
 */
export type Resource = (typeof RESOURCES)[number];

export type ResourceAmounts = Readonly<Record<Resource, number>>;

/**
 * The colony's food stores, in milligrams: what is in the nest, in the crops of the workers
 * at home and in the store chamber taken together (M1-04). Only food that reaches the nest
 * goes in (M1-06); the rules take out what the ants use. Never negative.
 */
export class Stores implements Hashable {
  readonly #amounts = new Float64Array(RESOURCES.length);

  constructor(amounts: ResourceAmounts) {
    for (const resource of RESOURCES) {
      const amount = amounts[resource];
      if (!Number.isFinite(amount) || amount < 0) {
        throw new RangeError(`Bad ${resource} store: ${amount}`);
      }
      this.#amounts[RESOURCES.indexOf(resource)] = amount;
    }
  }

  amount(resource: Resource): Mg {
    return mg(this.#amounts[RESOURCES.indexOf(resource)] ?? 0);
  }

  deposit(resource: Resource, amount: Mg): void {
    if (!Number.isFinite(amount) || amount < 0) throw new RangeError(`Bad deposit: ${amount}`);
    this.#amounts[RESOURCES.indexOf(resource)] = this.amount(resource) + amount;
  }

  /** Takes up to `amount` out; returns how much there was to take. */
  withdraw(resource: Resource, amount: Mg): Mg {
    if (!Number.isFinite(amount) || amount < 0) throw new RangeError(`Bad withdrawal: ${amount}`);
    const i = RESOURCES.indexOf(resource);
    const taken = Math.min(this.#amounts[i] ?? 0, amount);
    this.#amounts[i] = (this.#amounts[i] ?? 0) - taken;
    return mg(taken);
  }

  hashInto(hasher: StateHasher): void {
    for (const amount of this.#amounts) hasher.float64(amount);
  }
}
