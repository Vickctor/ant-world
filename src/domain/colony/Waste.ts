import type { Hashable, StateHasher } from '../core/StateHasher';

/** The colony's waste as plain data (mg): what the save holds (schema 9). */
export interface WasteAmounts {
  /** Lying in the nest, in the store chamber. */
  readonly nestMg: number;
  /** Carried out onto the midden. */
  readonly middenMg: number;
  /** How much of what lies in the nest is mould (M10-03, schema 63). */
  readonly mouldMg: number;
}

const EMPTY = { nestMg: 0, middenMg: 0 };

/**
 * The colony's waste (M1-10, ADR-0028), in milligrams: what is left of the food it brings in
 * (the inedible part of a bite, protein that spoiled) lies in the nest until the cleaners
 * carry it out onto the midden. Never negative.
 */
export class Waste implements Hashable {
  #nestMg: number;
  #middenMg: number;
  #mouldMg: number;
  #version = 0;

  constructor(amounts: Omit<WasteAmounts, 'mouldMg'> & { mouldMg?: number } = EMPTY) {
    for (const [name, value] of Object.entries(amounts)) {
      if (!Number.isFinite(value) || value < 0) throw new RangeError(`Bad waste ${name}: ${value}`);
    }
    this.#nestMg = amounts.nestMg;
    this.#middenMg = amounts.middenMg;
    this.#mouldMg = Math.min(amounts.mouldMg ?? 0, amounts.nestMg);
  }

  get nestMg(): number {
    return this.#nestMg;
  }

  get middenMg(): number {
    return this.#middenMg;
  }

  /** The mouldy part of what lies in the nest. */
  get mouldMg(): number {
    return this.#mouldMg;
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

  /** Mould grows in the nest (M10-03): it is waste like the rest. */
  grow(amount: number): void {
    check(amount);
    this.#nestMg += amount;
    this.#mouldMg += amount;
  }

  /** Picks up to `amount` from the nest, the mouldy first; returns how much there was. */
  take(amount: number): number {
    check(amount);
    const taken = Math.min(this.#nestMg, amount);
    this.#nestMg -= taken;
    this.#mouldMg = Math.max(0, this.#mouldMg - taken);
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
    return { nestMg: this.#nestMg, middenMg: this.#middenMg, mouldMg: this.#mouldMg };
  }

  hashInto(hasher: StateHasher): void {
    hasher.float64(this.#nestMg).float64(this.#middenMg);
    // Only with mould, so a clean nest hashes as before the mould.
    if (this.#mouldMg > 0) hasher.float64(this.#mouldMg);
  }
}

function check(amount: number): void {
  if (!Number.isFinite(amount) || amount < 0) throw new RangeError(`Bad waste amount: ${amount}`);
}
