import type { Unsubscribe } from '@domain/core/EventBus';

/**
 * The forest's still things that have a card (M5-02e, ADR-0091); the dandelion has its own. The
 * trees, bushes and clumps by species since M5-02f (ADR-0093): `tree` and `sapling` are pines.
 */
export const THING_KINDS = [
  'tree',
  'oak',
  'sapling',
  'oakSapling',
  'appleTree',
  'pearTree',
  'log',
  'raspberryBush',
  'blackberryBush',
  'bilberryBush',
  'hazelBush',
  'sloeBush',
  'stone',
  'flowers',
  'strawberryPatch',
  'mushroom',
  'fern',
  'moss',
  'leaf',
  'midden',
  // The small animals only to be looked at (M7-04).
  'butterfly',
  'ladybird',
  'snail',
] as const;
export type ThingKind = (typeof THING_KINDS)[number];

/**
 * The forest thing whose card is open (M5-02e, ADR-0091): a tree, a stone, a mushroom. The card
 * tells what it is, so only its kind matters. The player's view, not model state.
 */
export class ThingController {
  readonly #listeners = new Set<() => void>();
  #opened: ThingKind | null = null;

  get opened(): ThingKind | null {
    return this.#opened;
  }

  open(kind: ThingKind): void {
    this.#set(kind);
  }

  close(): void {
    this.#set(null);
  }

  onChange(listener: () => void): Unsubscribe {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  #set(kind: ThingKind | null): void {
    if (kind === this.#opened) return;
    this.#opened = kind;
    for (const listener of this.#listeners) listener();
  }
}
