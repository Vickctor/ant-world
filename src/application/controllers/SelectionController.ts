import type { Unsubscribe } from '@domain/core/EventBus';
import type { SimulationPort } from '../SimulationPort';

/**
 * The ant the player picked, and whether the camera follows it (M1-03, ADR-0021). Picking an
 * ant follows it at once; dragging the view lets go of it, and the card can pick it up again.
 * Selection is the player's view of the game, not model state: it is not saved.
 */
export class SelectionController {
  readonly #port: SimulationPort;
  readonly #listeners = new Set<() => void>();
  #selected: number | null = null;
  #following = false;

  constructor(port: SimulationPort) {
    this.#port = port;
  }

  /** The picked ant's id, or null. */
  get selected(): number | null {
    return this.#selected;
  }

  /** Whether the camera keeps the picked ant in view. */
  get following(): boolean {
    return this.#following;
  }

  /** Picks ant `id` and follows it. */
  select(id: number): void {
    if (this.#selected === id && this.#following) return;
    this.#selected = id;
    this.#following = true;
    this.#changed();
  }

  /** Lets go of the picked ant: the card closes, the camera stays where it is. */
  clear(): void {
    if (this.#selected === null) return;
    this.#selected = null;
    this.#following = false;
    this.#changed();
  }

  follow(): void {
    if (this.#selected === null || this.#following) return;
    this.#following = true;
    this.#changed();
  }

  /** The camera stops following; the ant stays picked. */
  stopFollowing(): void {
    if (!this.#following) return;
    this.#following = false;
    this.#changed();
  }

  /** Renames the picked ant; the model checks the name (RenameAnt). */
  rename(name: string): void {
    if (this.#selected === null) return;
    this.#port.send({ type: 'RenameAnt', antId: this.#selected, name: name.trim() });
  }

  onChange(listener: () => void): Unsubscribe {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  #changed(): void {
    for (const listener of this.#listeners) listener();
  }
}
