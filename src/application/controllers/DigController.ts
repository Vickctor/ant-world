import type { ChamberPurpose } from '@domain/world/Zone';
import type { SimulationPort } from '../SimulationPort';
import { Controller } from './Controller';

/** What the tool marks: a chamber of a purpose, or the second way out (M8-04). */
export type DigTool = ChamberPurpose | 'entrance';

/**
 * What is about to be marked: a chamber's purpose (null: the way out's shaft), its centre and
 * its rectangle (grid voxels).
 */
export interface DigDraft {
  readonly purpose: ChamberPurpose | null;
  readonly x: number;
  readonly y: number;
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/** Half width and half height of a chamber by purpose (voxels; content `dig.chambers`). */
export type ChamberRadii = Readonly<Record<ChamberPurpose, readonly [number, number]>>;

/** The way out's shaft at a column of the slice (`NestDoors.box`). */
export type ShaftAt = (x: number) => Pick<DigDraft, 'x0' | 'y0' | 'x1' | 'y1'>;

/**
 * The player's chamber tool (M3-02, ADR-0055): armed for a purpose from the colony panel, the
 * chamber's outline follows the pointer over the nest slice's cut face, and a click marks it
 * there (a `MarkChamber` command) and puts the tool away. The architect may refuse the place;
 * the panel then says why. The marks are model state; the armed tool and the outline are the
 * player's view, not saved.
 */
export class DigController extends Controller {
  readonly #port: SimulationPort;
  readonly #radii: ChamberRadii;
  readonly #shaft: ShaftAt;
  #armed: DigTool | null = null;
  #draft: DigDraft | null = null;

  constructor(port: SimulationPort, radii: ChamberRadii, shaft: ShaftAt) {
    super();
    this.#port = port;
    this.#radii = radii;
    this.#shaft = shaft;
  }

  /** What the tool is armed for, or null. */
  get armed(): DigTool | null {
    return this.#armed;
  }

  /** The chamber about to be marked, or null. */
  get draft(): DigDraft | null {
    return this.#draft;
  }

  /** Arms the tool for `tool`, or puts it away (null). */
  arm(tool: DigTool | null): void {
    if (this.#armed === tool) return;
    this.#armed = tool;
    this.#draft = null;
    this.changed();
  }

  /** The pointer over voxel (x, y): the chamber's outline moves there; null when not armed. */
  aimAt(x: number, y: number): DigDraft | null {
    const purpose = this.#armed;
    if (purpose === null) return null;
    if (purpose === 'entrance') {
      this.#draft = { purpose: null, x, y, ...this.#shaft(x) };
      return this.#draft;
    }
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

  /** The press was not meant for the tool (a second finger, M8-16): it stays armed. */
  drop(): void {
    this.#draft = null;
  }

  /** Lets go: marks the chamber or the way out, puts the tool away. False with none aimed. */
  finish(): boolean {
    const draft = this.#draft;
    if (!draft) return false;
    const { purpose, x, y } = draft;
    if (purpose === null) this.#port.send({ type: 'MarkEntrance', x });
    else this.#port.send({ type: 'MarkChamber', purpose, x, y });
    this.arm(null);
    return true;
  }

  clear(markId: number): void {
    this.#port.send({ type: 'ClearDigMark', markId });
  }
}
