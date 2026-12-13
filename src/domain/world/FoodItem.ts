import type { Hashable, StateHasher } from '../core/StateHasher';

export const FOOD_KINDS = ['honeydew', 'insect', 'seeds', 'biscuit', 'apple'] as const;
/** What lies in the garden (docs/PLAN.md "Élelem és források"). */
export type FoodKind = (typeof FOOD_KINDS)[number];

export function isFoodKind(value: unknown): value is FoodKind {
  return typeof value === 'string' && (FOOD_KINDS as readonly string[]).includes(value);
}

/** A piece of food as plain data: what the save holds and the spawner draws. */
export interface FoodItemData {
  /** From the slot that brought it (ADR-0023). */
  readonly id: number;
  readonly kind: FoodKind;
  /** The model's scale: the size variant. */
  readonly scale: number;
  /** Where it lies on the garden ground (mm) and which way it faces (rad). */
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  /** Garden times (ms): when it turned up, when it starts to spoil, when it is gone. */
  readonly appearedAt: number;
  readonly freshUntil: number;
  readonly goneAt: number;
  readonly spoiled: boolean;
  readonly sugarMg: number;
  readonly proteinMg: number;
}

/**
 * A piece of food in the garden (M1-05). Where it is and when it spoils are fixed when it
 * turns up; the ants take from it from M1-06 on.
 */
export class FoodItem implements Hashable {
  readonly id: number;
  readonly kind: FoodKind;
  readonly scale: number;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly appearedAt: number;
  readonly freshUntil: number;
  readonly goneAt: number;
  #spoiled: boolean;
  #sugarMg: number;
  #proteinMg: number;

  constructor(data: FoodItemData) {
    if (!(data.appearedAt <= data.freshUntil && data.freshUntil <= data.goneAt)) {
      throw new RangeError(`Food ${data.id}: its times are out of order`);
    }
    this.id = data.id;
    this.kind = data.kind;
    this.scale = data.scale;
    this.x = data.x;
    this.z = data.z;
    this.yaw = data.yaw;
    this.appearedAt = data.appearedAt;
    this.freshUntil = data.freshUntil;
    this.goneAt = data.goneAt;
    this.#spoiled = data.spoiled;
    this.#sugarMg = data.sugarMg;
    this.#proteinMg = data.proteinMg;
  }

  get spoiled(): boolean {
    return this.#spoiled;
  }

  get sugarMg(): number {
    return this.#sugarMg;
  }

  get proteinMg(): number {
    return this.#proteinMg;
  }

  /** It has started to spoil: the ants leave it from M1-06 on. */
  spoil(): void {
    this.#spoiled = true;
  }

  data(): FoodItemData {
    return {
      id: this.id,
      kind: this.kind,
      scale: this.scale,
      x: this.x,
      z: this.z,
      yaw: this.yaw,
      appearedAt: this.appearedAt,
      freshUntil: this.freshUntil,
      goneAt: this.goneAt,
      spoiled: this.#spoiled,
      sugarMg: this.#sugarMg,
      proteinMg: this.#proteinMg,
    };
  }

  hashInto(hasher: StateHasher): void {
    hasher
      .float64(this.id)
      .string(this.kind)
      .float64(this.scale)
      .float64(this.x)
      .float64(this.z)
      .float64(this.yaw)
      .float64(this.appearedAt)
      .float64(this.freshUntil)
      .float64(this.goneAt)
      .bool(this.#spoiled)
      .float64(this.#sugarMg)
      .float64(this.#proteinMg);
  }
}
