import type { Hashable, StateHasher } from '../core/StateHasher';

/** The colony's waste as plain data (mg): what the save holds (schema 9). */
export interface WasteAmounts {
  /** Lying in the nest, in the store chamber. */
  readonly nestMg: number;
  /** Carried out onto the midden. */
  readonly middenMg: number;
}

/**
 * The colony's waste (M1-10, ADR-0028), in milligrams: what is left of the food it brings in
 * (the inedible part of a bite, protein that spoiled) lies in the nest until the cleaners
 * carry it out onto the midden. Never negative.
 */
export class Waste implements Hashable {
  #nestMg: number;
  #middenMg: number;
  #version = 0;

  constructor(amounts: WasteAmounts = { nestMg: 0, middenMg: 0 }) {
    for (const [name, value] of Object.entries(amounts)) {
      if (!Number.isFinite(value) || value < 0) throw new RangeError(`Bad waste ${name}: ${value}`);
    }
    this.#nestMg = amounts.nestMg;
    this.#middenMg = amounts.middenMg;
  }

  get nestMg(): number {
    return this.#nestMg;
  }

  get middenMg(): number {
    return this.#middenMg;
  }

  /** Grows when the midden does (its view rebuilds then). */
  get version(): number {
    return this.#version;
  }

  /** Waste comes into the nest. */
  add(amount: number): void {
    check(amount);
    this.#nestMg += amount;
  }

  /** Picks up to `amount` from the nest; returns how much there was. */
  take(amount: number): number {
    check(amount);
    const taken = Math.min(this.#nestMg, amount);
    this.#nestMg -= taken;
    return taken;
  }

  /** Waste carried out lands on the midden. */
  dump(amount: number): void {
    check(amount);
    if (amount <= 0) return;
    this.#middenMg += amount;
    this.#version++;
  }

  data(): WasteAmounts {
    return { nestMg: this.#nestMg, middenMg: this.#middenMg };
  }

  hashInto(hasher: StateHasher): void {
    hasher.float64(this.#nestMg).float64(this.#middenMg);
  }
}

function check(amount: number): void {
  if (!Number.isFinite(amount) || amount < 0) throw new RangeError(`Bad waste amount: ${amount}`);
}
