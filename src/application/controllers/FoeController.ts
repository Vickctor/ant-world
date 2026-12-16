import type { Unsubscribe } from '@domain/core/EventBus';
import { ScreenAnchor } from '../ScreenAnchor';

/**
 * The marks over the garden's insects as opponents: the insect under the pointer, and where the
 * two marks are on the screen. The player's view, not model state.
 */
export class FoeController {
  /** Over the insect clicked: its toughness. */
  readonly marked = new ScreenAnchor();
  /** Over the insect the selected squad points at: its chances. */
  readonly pointed = new ScreenAnchor();
  readonly #listeners = new Set<() => void>();
  #under: number | null = null;

  /** The insect under the pointer while a squad is selected, or null. */
  get under(): number | null {
    return this.#under;
  }

  point(id: number | null): void {
    if (id === this.#under) return;
    this.#under = id;
    for (const listener of this.#listeners) listener();
  }

  onChange(listener: () => void): Unsubscribe {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }
}
