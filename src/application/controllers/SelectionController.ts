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

  /**
   * Picks ant `id` and follows it. The colony gets to know an ant the player picked (M2-03).
   * One that is gone and remembered opens its card as a memorial; nothing is there to follow.
   * A click on a living ant also tries the field journal's open observations (M2-07b): the
   * model checks what the ant is doing at the tick's boundary.
   */
  select(id: number): void {
    const known = this.look(id);
    // A body nobody remembers has no card: there is nothing to pick.
    if (known === null) return;
    if (this.#selected === id && this.#following === known) return;
    this.#selected = id;
    this.#following = known;
    this.#changed();
  }

  /**
   * A click on ant `id` that does not pick it (MS-05b: it takes command of its squad). The
   * colony gets to know the ant and tries the open observations as with any click.
   */
  look(id: number): boolean | null {
    const known = this.#meet(id);
    if (known) this.#port.send({ type: 'RecordObservation', antId: id });
    return known;
  }

  /**
   * Tells the model the player looked at ant `id`. Returns whether it is alive; null when the
   * colony does not know of it (it is gone, and nobody knew it).
   */
  #meet(id: number): boolean | null {
    const ant = this.#port.query({ type: 'Ant', id });
    if (!ant) return null;
    if (ant.gone) return false;
    if (!ant.familiar) this.#port.send({ type: 'MeetAnt', antId: id });
    return true;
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
    if (this.#meet(this.#selected) !== true) return;
    this.#following = true;
    this.#changed();
  }

  /** The camera stops following; the ant stays picked. */
  stopFollowing(): void {
    if (!this.#following) return;
    this.#following = false;
    this.#changed();
  }

  /**
   * The picked ant is no longer in the world (M2-03): one the colony remembers stays picked,
   * its card a memorial, and the camera lets go of it; any other is let go altogether.
   */
  lost(): void {
    if (this.#selected === null) return;
    if (this.#port.query({ type: 'Ant', id: this.#selected })) this.stopFollowing();
    else this.clear();
  }

  /** Renames the picked ant; the model checks the name (RenameAnt). */
  rename(name: string): void {
    if (this.#selected === null) return;
    this.#port.send({ type: 'RenameAnt', antId: this.#selected, name: name.trim() });
  }

  /** Stars the picked ant as a favourite, or takes the star away (SetFavourite, M2-07d). */
  star(on: boolean): void {
    if (this.#selected === null) return;
    this.#port.send({ type: 'SetFavourite', antId: this.#selected, on });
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
