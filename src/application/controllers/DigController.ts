import type { Unsubscribe } from '@domain/core/EventBus';
import type { SimulationPort } from '../SimulationPort';

/** A rectangle of the slice in grid voxels (x across, y up), corners as drawn. */
export interface DigDraft {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/**
 * The player's dig tool (M3-01, ADR-0053): armed from the colony panel, then a drag across
 * the nest slice's cut face draws the place to dig, and letting go marks it (a `MarkDig`
 * command) and puts the tool away. The marks are model state; the armed tool and the
 * rectangle being drawn are the player's view, not saved.
 */
export class DigController {
  readonly #port: SimulationPort;
  readonly #listeners = new Set<() => void>();
  #armed = false;
  #draft: { x0: number; y0: number; x1: number; y1: number } | null = null;

  constructor(port: SimulationPort) {
    this.#port = port;
  }

  get armed(): boolean {
    return this.#armed;
  }

  /** The rectangle being drawn, or null. */
  get draft(): DigDraft | null {
    return this.#draft;
  }

  /** Arms the tool, or puts it away (and drops a rectangle being drawn). */
  arm(on: boolean): void {
    if (this.#armed === on) return;
    this.#armed = on;
    this.#draft = null;
    this.#changed();
  }

  /** A press on voxel (x, y): starts a rectangle; false when the tool is not armed. */
  begin(x: number, y: number): boolean {
    if (!this.#armed) return false;
    this.#draft = { x0: x, y0: y, x1: x, y1: y };
    return true;
  }

  /** The pointer over voxel (x, y) while drawing: the rectangle's far corner follows it. */
  drag(x: number, y: number): void {
    const draft = this.#draft;
    if (!draft) return;
    draft.x1 = x;
    draft.y1 = y;
  }

  /** Lets go: marks the rectangle drawn, and puts the tool away. False when none was drawn. */
  finish(): boolean {
    const draft = this.#draft;
    if (!draft) return false;
    this.#port.send({ type: 'MarkDig', ...draft });
    this.arm(false);
    return true;
  }

  clear(markId: number): void {
    this.#port.send({ type: 'ClearDigMark', markId });
  }

  /** Called when the tool is armed or put away. */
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
