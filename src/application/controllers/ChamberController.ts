import type { Unsubscribe } from '@domain/core/EventBus';
import type { ChamberInfo } from '../chamberInfo';
import type { SimulationPort } from '../SimulationPort';

/** A click this many voxels outside a chamber's ellipse still means it. */
const MARGIN = 1;

/** The nest chamber whose card is open (M3-02c): the player's view, not model state. */
export class ChamberController {
  readonly #port: SimulationPort;
  readonly #listeners = new Set<() => void>();
  #opened: number | null = null;

  constructor(port: SimulationPort) {
    this.#port = port;
  }

  /** The open chamber's id (`ChamberInfo.id`), or null. */
  get opened(): number | null {
    return this.#opened;
  }

  /** The chamber at nest voxel (x, y) of the cut face, or null. */
  at(x: number, y: number): ChamberInfo | null {
    for (const chamber of this.#port.query({ type: 'Chambers' })?.chambers ?? []) {
      const dx = (x - chamber.x) / (chamber.radiusX + MARGIN);
      const dy = (y - chamber.y) / (chamber.radiusY + MARGIN);
      if (dx * dx + dy * dy <= 1) return chamber;
    }
    return null;
  }

  /** Opens the card of the chamber at (x, y); closes it where there is none. */
  openAt(x: number, y: number): void {
    this.#set(this.at(x, y)?.id ?? null);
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

  #set(id: number | null): void {
    if (id === this.#opened) return;
    this.#opened = id;
    for (const listener of this.#listeners) listener();
  }
}
