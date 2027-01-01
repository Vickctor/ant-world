import type { ChamberPurpose, StoreKeeps } from '@domain/world/Zone';
import { ChamberSigns } from '../ChamberSigns';
import type { ChamberInfo } from '../chamberInfo';
import type { DigMarkInfo } from '../diggingInfo';
import type { SimulationPort } from '../SimulationPort';
import { Controller } from './Controller';
import type { SettingsController } from './SettingsController';

/** A click this many voxels outside a chamber's ellipse still means it. */
const MARGIN = 1;

/** Where the player's wish for all the signs is kept. */
export type SignSetting = Pick<SettingsController, 'chamberSigns' | 'setChamberSigns'>;

/**
 * The nest chamber (M3-02c) or the still undug, marked one whose card is open: the player's
 * view, not model state.
 */
export class ChamberController extends Controller {
  readonly #port: SimulationPort;
  readonly #settings: SignSetting;
  #opened: number | null = null;
  #openedMark: number | null = null;
  #toShow: number | null = null;
  /** The signs over the chambers (M8-22). */
  readonly signs = new ChamberSigns();

  constructor(port: SimulationPort, settings: SignSetting) {
    super();
    this.#port = port;
    this.#settings = settings;
  }

  /** The open chamber's id (`ChamberInfo.id`), or null. */
  get opened(): number | null {
    return this.#opened;
  }

  /** The open dig mark's id (`DigMarkInfo.id`), or null. */
  get openedMark(): number | null {
    return this.#openedMark;
  }

  /** The chamber the camera is asked to go to (M8-22), until it is there. */
  get toShow(): number | null {
    return this.#toShow;
  }

  /** Whether every chamber has its sign, or only the open one. */
  get allSigns(): boolean {
    return this.#settings.chamberSigns;
  }

  setAllSigns(on: boolean): void {
    if (on === this.allSigns) return;
    this.#settings.setChamberSigns(on);
    this.changed();
  }

  /** Whether chamber `id` has its sign now. */
  hasSign(id: number): boolean {
    return this.allSigns || id === this.#opened;
  }

  /** Opens the card of chamber `id`. */
  open(id: number): void {
    this.#set(id, null);
  }

  /** Opens the card of chamber `id`, and asks for the camera to go there. */
  show(id: number): void {
    this.#toShow = id;
    this.open(id);
  }

  /** The camera is there. */
  shown(): void {
    this.#toShow = null;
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

  /** Has the open store chamber keep both foods, or only one (M8-25b). */
  setKeeps(keeps: StoreKeeps): void {
    if (this.#opened === null) return;
    this.#port.send({ type: 'SetStoreKeeps', zone: this.#opened, keeps });
  }

  /** Makes the open chamber one for `purpose` (M8-23); its own purpose calls that off. */
  turnInto(purpose: ChamberPurpose): void {
    const id = this.#opened;
    if (id === null) return;
    const at = this.#port.query({ type: 'Chambers' })?.chambers.find((one) => one.id === id);
    this.#port.send({ type: 'TurnChamber', zone: id, purpose });
    // A chamber without a purpose becomes a new one: its card closes, a click opens the new.
    if (at?.use === 'hollow') this.close();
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

  #set(id: number | null, mark: number | null): void {
    if (id === this.#opened && mark === this.#openedMark) return;
    this.#opened = id;
    this.#openedMark = mark;
    this.changed();
  }
}
