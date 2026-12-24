import { ScreenAnchor } from '../ScreenAnchor';
import { Controller } from './Controller';

/**
 * The marks over the garden's insects as opponents: the insect under the pointer, and where the
 * two marks are on the screen. The player's view, not model state.
 */
export class FoeController extends Controller {
  /** Over the insect clicked: its toughness. */
  readonly marked = new ScreenAnchor();
  /** Over the insect the selected squad points at: its chances. */
  readonly pointed = new ScreenAnchor();
  #under: number | null = null;

  /** The insect under the pointer while a squad is selected, or null. */
  get under(): number | null {
    return this.#under;
  }

  point(id: number | null): void {
    if (id === this.#under) return;
    this.#under = id;
    this.changed();
  }
}
