import type { Hashable, StateHasher } from '../core/StateHasher';
import type { FoodItem } from './FoodItem';

/**
 * The food lying in the garden (M1-05), in id order (oldest first), and the last time slot
 * that was drawn. `version` counts changes, so the view rebuilds only when something changed; it is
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

  /** Adds a piece in id order (the garden's own come in order; a debug drop may not). */
  add(item: FoodItem): void {
    const items = this.#items;
    let at = items.length;
    while (at > 0 && (items[at - 1]?.id ?? -1) > item.id) at--;
    if (items[at - 1]?.id === item.id) throw new RangeError(`Food ${item.id} is here already`);
    items.splice(at, 0, item);
    this.#version++;
  }

  /** The item with this id, or null (a short scan: a garden holds a few dozen). */
  byId(id: number): FoodItem | null {
    for (const item of this.#items) {
      if (item.id === id) return item;
    }
    return null;
  }

  /** Takes out the item with this id (eaten up); false when there is none. */
  removeById(id: number): boolean {
    const items = this.#items;
    for (let i = 0; i < items.length; i++) {
      if (items[i]?.id === id) {
        this.removeAt(i);
        return true;
      }
    }
    return false;
  }

  /** Takes out the item at index `i`. */
  removeAt(i: number): void {
    this.#items.splice(i, 1);
    this.#version++;
  }

  /** Something about an item changed that the view shows (it spoiled, the ants took from it). */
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
