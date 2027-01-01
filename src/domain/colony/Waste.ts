import type { Hashable, StateHasher } from '../core/StateHasher';

/** The colony's waste as plain data (mg): what the save holds (schema 9). */
export interface WasteAmounts {
  /** Lying in the nest, beside the food and in the waste chambers. */
  readonly nestMg: number;
  /** Carried out onto the midden. */
  readonly middenMg: number;
  /** How much of what lies in the nest is mould (M10-03, schema 63). */
  readonly mouldMg: number;
  /** How much of it lies in the waste chambers, away from the food (M8-24, schema 83). */
  readonly apartMg: number;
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
  #apartMg: number;
  #version = 0;

  constructor(amounts: Omit<WasteAmounts, 'mouldMg' | 'apartMg'> & Partial<WasteAmounts> = EMPTY) {
    for (const [name, value] of Object.entries(amounts)) {
      if (!Number.isFinite(value) || value < 0) throw new RangeError(`Bad waste ${name}: ${value}`);
    }
    this.#nestMg = amounts.nestMg;
    this.#middenMg = amounts.middenMg;
    this.#mouldMg = Math.min(amounts.mouldMg ?? 0, amounts.nestMg);
    this.#apartMg = Math.min(amounts.apartMg ?? 0, this.#nestMg - this.#mouldMg);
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

  /** What lies in the waste chambers (M8-24); the mould stays with the food it grows on. */
  get apartMg(): number {
    return this.#apartMg;
  }

  /** What lies beside the food, the mouldy part too. */
  get looseMg(): number {
    return this.#nestMg - this.#apartMg;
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

  /** Carries up to `amount` from beside the food into the waste chambers; not the mould. */
  setApart(amount: number): void {
    check(amount);
    this.#apartMg = Math.min(this.#apartMg + amount, this.#nestMg - this.#mouldMg);
  }

  /** Carries up to `amount` back beside the food: the colony gave its waste chamber up. */
  bringBack(amount: number): void {
    check(amount);
    this.#apartMg = Math.max(0, this.#apartMg - amount);
  }

  /**
   * Picks up to `amount` from the nest, the mouldy first, the waste chambers' last; returns how
   * much there was.
   */
  take(amount: number): number {
    check(amount);
    const taken = Math.min(this.#nestMg, amount);
    this.#nestMg -= taken;
    this.#mouldMg = Math.max(0, this.#mouldMg - taken);
    this.#apartMg = Math.min(this.#apartMg, this.#nestMg - this.#mouldMg);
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
    return {
      ...{ nestMg: this.#nestMg, middenMg: this.#middenMg },
      ...{ mouldMg: this.#mouldMg, apartMg: this.#apartMg },
    };
  }

  hashInto(hasher: StateHasher): void {
    hasher.float64(this.#nestMg).float64(this.#middenMg);
    // Only with mould, so a clean nest hashes as before the mould.
    if (this.#mouldMg > 0) hasher.float64(this.#mouldMg);
    if (this.#apartMg > 0) hasher.float64(this.#apartMg);
  }
}

function check(amount: number): void {
  if (!Number.isFinite(amount) || amount < 0) throw new RangeError(`Bad waste amount: ${amount}`);
}
