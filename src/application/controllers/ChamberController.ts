import type { Unsubscribe } from '@domain/core/EventBus';
import type { ChamberInfo } from '../chamberInfo';
import type { DigMarkInfo } from '../diggingInfo';
import type { SimulationPort } from '../SimulationPort';

/** A click this many voxels outside a chamber's ellipse still means it. */
const MARGIN = 1;

/**
 * The nest chamber (M3-02c) or the still undug, marked one whose card is open: the player's
 * view, not model state.
 */
export class ChamberController {
  readonly #port: SimulationPort;
  readonly #listeners = new Set<() => void>();
  #opened: number | null = null;
  #openedMark: number | null = null;

  constructor(port: SimulationPort) {
    this.#port = port;
  }

  /** The open chamber's id (`ChamberInfo.id`), or null. */
  get opened(): number | null {
    return this.#opened;
  }

  /** The open dig mark's id (`DigMarkInfo.id`), or null. */
  get openedMark(): number | null {
    return this.#openedMark;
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

  /** The marked chamber at nest voxel (x, y), dug or waiting, or null. */
  markAt(x: number, y: number): DigMarkInfo | null {
    for (const mark of this.#port.query({ type: 'Digging' })?.marks ?? []) {
      const dx = (x - (mark.x0 + mark.x1) / 2) / ((mark.x1 - mark.x0) / 2 + MARGIN);
      const dy = (y - (mark.y0 + mark.y1) / 2) / ((mark.y1 - mark.y0) / 2 + MARGIN);
      const round = mark.purpose !== null;
      if (round ? dx * dx + dy * dy <= 1 : Math.max(Math.abs(dx), Math.abs(dy)) <= 1) return mark;
    }
    return null;
  }

  /** Whether a click at (x, y) opens a card. */
  anyAt(x: number, y: number): boolean {
    return this.at(x, y) !== null || this.markAt(x, y) !== null;
  }

  /** Opens the card of the chamber or the mark at (x, y); closes it where there is none. */
  openAt(x: number, y: number): void {
    const chamber = this.at(x, y);
    this.#set(chamber?.id ?? null, chamber ? null : (this.markAt(x, y)?.id ?? null));
  }

  /** Has the colony winter in the open chamber, or in the warmest one again (M10-02). */
  pickWinter(on: boolean): void {
    if (this.#opened === null) return;
    this.#port.send({ type: 'SetWinterChamber', zone: on ? this.#opened : null });
  }

  /** Takes the open mark away: nobody digs there any more. */
  removeMark(): void {
    if (this.#openedMark === null) return;
    this.#port.send({ type: 'ClearDigMark', markId: this.#openedMark });
    this.close();
  }

  close(): void {
    this.#set(null, null);
  }

  onChange(listener: () => void): Unsubscribe {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  #set(id: number | null, mark: number | null): void {
    if (id === this.#opened && mark === this.#openedMark) return;
    this.#opened = id;
    this.#openedMark = mark;
    for (const listener of this.#listeners) listener();
  }
}
