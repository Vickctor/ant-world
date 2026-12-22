import type { Hashable, StateHasher } from '../core/StateHasher';
import { MATERIAL_KINDS, type MaterialKind } from '../world/FoodItem';

export type MaterialAmounts = Readonly<Record<MaterialKind, number>>;

/**
 * The forest's rare materials the colony keeps in its treasury (M5-05a), in mg: resin, needles
 * and a violet's seeds, brought home by squads. Never eaten; never negative.
 */
export class Treasury implements Hashable {
  readonly #amounts = new Float64Array(MATERIAL_KINDS.length);

  constructor(amounts: Partial<MaterialAmounts> = {}) {
    for (let k = 0; k < MATERIAL_KINDS.length; k++) {
      const kind = MATERIAL_KINDS[k] as MaterialKind;
      const amount = amounts[kind] ?? 0;
      if (!Number.isFinite(amount) || amount < 0) throw new RangeError(`Bad ${kind}: ${amount}`);
      this.#amounts[k] = amount;
    }
  }

  amount(kind: MaterialKind): number {
    return this.#amounts[MATERIAL_KINDS.indexOf(kind)] ?? 0;
  }

  /** All of it together (mg): what fills the treasuries' room. */
  get totalMg(): number {
    let sum = 0;
    for (const amount of this.#amounts) sum += amount;
    return sum;
  }

  deposit(kind: MaterialKind, amount: number): void {
    if (!Number.isFinite(amount) || amount < 0) throw new RangeError(`Bad deposit: ${amount}`);
    const k = MATERIAL_KINDS.indexOf(kind);
    this.#amounts[k] = (this.#amounts[k] ?? 0) + amount;
  }

  /** Keeps `share` of `kind` (0..1): the rest is used up. */
  keep(kind: MaterialKind, share: number): void {
    const k = MATERIAL_KINDS.indexOf(kind);
    this.#amounts[k] = (this.#amounts[k] ?? 0) * Math.max(0, Math.min(1, share));
  }

  toData(): MaterialAmounts {
    return {
      resin: this.amount('resin'),
      needles: this.amount('needles'),
      violetSeed: this.amount('violetSeed'),
    };
  }

  hashInto(hasher: StateHasher): void {
    for (const amount of this.#amounts) hasher.float64(amount);
  }
}
