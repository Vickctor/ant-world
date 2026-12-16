import type { Unsubscribe } from '@domain/core/EventBus';
import type { ChamberPurpose } from '@domain/world/Zone';
import type { SimulationPort } from '../SimulationPort';

/** The chamber about to be marked: its purpose, its centre and its rectangle (grid voxels). */
export interface DigDraft {
  readonly purpose: ChamberPurpose;
  readonly x: number;
  readonly y: number;
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/** Half width and half height of a chamber by purpose (voxels; content `dig.chambers`). */
export type ChamberRadii = Readonly<Record<ChamberPurpose, readonly [number, number]>>;

/**
 * The player's chamber tool (M3-02, ADR-0055): armed for a purpose from the colony panel, the
 * chamber's outline follows the pointer over the nest slice's cut face, and a click marks it
 * there (a `MarkChamber` command) and puts the tool away. The architect may refuse the place;
 * the panel then says why. The marks are model state; the armed tool and the outline are the
 * player's view, not saved.
 */
export class DigController {
  readonly #port: SimulationPort;
  readonly #radii: ChamberRadii;
  readonly #listeners = new Set<() => void>();
  #armed: ChamberPurpose | null = null;
  #draft: DigDraft | null = null;

  constructor(port: SimulationPort, radii: ChamberRadii) {
    this.#port = port;
    this.#radii = radii;
  }

  /** The purpose the tool is armed for, or null. */
  get armed(): ChamberPurpose | null {
    return this.#armed;
  }

  /** The chamber about to be marked, or null. */
  get draft(): DigDraft | null {
    return this.#draft;
  }

  /** Arms the tool for `purpose`, or puts it away (null). */
  arm(purpose: ChamberPurpose | null): void {
    if (this.#armed === purpose) return;
    this.#armed = purpose;
    this.#draft = null;
    this.#changed();
  }

  /** The pointer over voxel (x, y): the chamber's outline moves there; null when not armed. */
  aimAt(x: number, y: number): DigDraft | null {
    const purpose = this.#armed;
    if (purpose === null) return null;
    const [rx, ry] = this.#radii[purpose];
    this.#draft = { purpose, x, y, x0: x - rx, y0: y - ry, x1: x + rx, y1: y + ry };
    return this.#draft;
  }

  /** A press on voxel (x, y); false when the tool is not armed. */
  begin(x: number, y: number): boolean {
    return this.aimAt(x, y) !== null;
  }

  /** The pointer over voxel (x, y) while pressed. */
  drag(x: number, y: number): void {
    if (this.#draft) this.aimAt(x, y);
  }

  /** Lets go: marks the chamber where it is, and puts the tool away. False with none aimed. */
  finish(): boolean {
    const draft = this.#draft;
    if (!draft) return false;
    this.#port.send({ type: 'MarkChamber', purpose: draft.purpose, x: draft.x, y: draft.y });
    this.arm(null);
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
