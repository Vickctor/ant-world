import type { Hashable, StateHasher } from '../core/StateHasher';
import type { FoodItem } from './FoodItem';

/**
 * The food lying in the garden (M1-05), oldest first, and the last time slot that was
 * drawn. `version` counts changes, so the view rebuilds only when something changed; it is
 * not game state (not saved or hashed).
 */
export class SurfaceFood implements Hashable {
  readonly #items: FoodItem[] = [];
  #lastSlot: number | null;
  #version = 0;

  /** `lastSlot`: null in a new garden, which starts drawing from the slot it is in. */
  constructor(items: readonly FoodItem[] = [], lastSlot: number | null = null) {
    for (const item of items) this.add(item);
    this.#lastSlot = lastSlot;
  }

  get items(): readonly FoodItem[] {
    return this.#items;
  }

  get lastSlot(): number | null {
    return this.#lastSlot;
  }

  get version(): number {
    return this.#version;
  }

  /** Marks slots up to `slot` as drawn. */
  drawnUpTo(slot: number): void {
    if (this.#lastSlot !== null && slot < this.#lastSlot) {
      throw new RangeError(`Slots are drawn in order: ${slot} < ${this.#lastSlot}`);
    }
    this.#lastSlot = slot;
  }

  add(item: FoodItem): void {
    const last = this.#items[this.#items.length - 1];
    if (last && item.id <= last.id) throw new RangeError(`Food ids must grow: ${item.id}`);
    this.#items.push(item);
    this.#version++;
  }

  /** Takes out the item at index `i`. */
  removeAt(i: number): void {
    this.#items.splice(i, 1);
    this.#version++;
  }

  /** Something about an item changed that the view shows (it spoiled). */
  touch(): void {
    this.#version++;
  }

  hashInto(hasher: StateHasher): void {
    hasher
      .bool(this.#lastSlot !== null)
      .float64(this.#lastSlot ?? 0)
      .uint32(this.#items.length);
    for (const item of this.#items) hasher.add(item);
  }
}
