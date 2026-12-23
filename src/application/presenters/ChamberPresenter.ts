import type { ChamberInfo, ChamberState, ChamberUse, TreasuryInfo } from '../chamberInfo';
import type { ChamberController } from '../controllers/ChamberController';
import type { SimulationPort } from '../SimulationPort';
import { type DigMarkRow, digMarkRow } from './DigPresenter';
import { Presenter } from './Presenter';

/** The open chamber's card, in the whole numbers it shows. */
export interface ChamberCardModel {
  readonly id: number;
  readonly use: ChamberUse;
  /** The sun chamber (M3-02b). */
  readonly sunny: boolean;
  readonly queen: boolean;
  readonly depthCm: number;
  readonly state: ChamberState;
  readonly young: {
    readonly egg: number;
    readonly larva: number;
    readonly pupa: number;
    readonly room: number;
  } | null;
  readonly food: {
    readonly sugarMg: number;
    readonly sugarRoomMg: number;
    readonly proteinMg: number;
    readonly proteinRoomMg: number;
  } | null;
  readonly moisturePercent: number | null;
  readonly tempC: number | null;
  /** The colony winters here (M4-02b): its workers, the room, and whether it is crowded. */
  readonly winter: { readonly ants: number; readonly room: number } | null;
  /** Picked to winter in, and whether it may be (M10-02). */
  readonly chosen: boolean;
  readonly pickable: boolean;
  /** Mould lies among the waste here (M10-03). */
  readonly mouldy: boolean;
  /** A treasury's rare materials and the treasuries' room (M5-05a), mg; null elsewhere. */
  readonly treasury: TreasuryInfo | null;
}

/** The card of a marked chamber not dug out yet. */
export interface DigMarkCardModel extends DigMarkRow {
  /** How many marks there are, this one among them. */
  readonly marks: number;
  /** Nobody is given to digging: it does not get on. */
  readonly idle: boolean;
}

export interface ChamberViewModel {
  readonly card: ChamberCardModel | null;
  /** At most one of the two is open. */
  readonly mark: DigMarkCardModel | null;
}

const NONE: ChamberViewModel = { card: null, mark: null };

/** The card of the chamber the player clicked in the slice (M3-02c, ADR-0056). */
export class ChamberPresenter extends Presenter<ChamberViewModel> {
  readonly #port: SimulationPort;
  readonly #controller: ChamberController;
  readonly #stop: () => void;
  #key = '';

  constructor(port: SimulationPort, controller: ChamberController) {
    super(NONE);
    this.#port = port;
    this.#controller = controller;
    this.#stop = controller.onChange(() => this.refresh());
  }

  dispose(): void {
    this.#stop();
  }

  protected compute(previous: ChamberViewModel): ChamberViewModel {
    const { opened: id, openedMark } = this.#controller;
    if (openedMark !== null) return this.#markCard(openedMark, previous);
    const chambers = id === null ? null : this.#port.query({ type: 'Chambers' });
    const chamber = chambers?.chambers.find((c) => c.id === id);
    if (!chamber) return NONE;
    const card = cardOf(chamber, chamber.use === 'treasury' ? (chambers?.treasury ?? null) : null);
    const key = JSON.stringify(card);
    if (key === this.#key && previous.card) return previous;
    this.#key = key;
    return { card, mark: null };
  }

  /** The open mark's card; nothing once it is dug out or taken away. */
  #markCard(id: number, previous: ChamberViewModel): ChamberViewModel {
    const marks = this.#port.query({ type: 'Digging' })?.marks ?? [];
    const k = marks.findIndex((one) => one.id === id);
    const found = marks[k];
    if (!found) return NONE;
    const idle = this.#port.query({ type: 'Directives' })?.shares?.dig === 0;
    const mark = { ...digMarkRow(found, k), marks: marks.length, idle };
    const key = JSON.stringify(mark);
    if (key === this.#key && previous.mark) return previous;
    this.#key = key;
    return { card: null, mark };
  }
}

function cardOf(chamber: ChamberInfo, treasury: TreasuryInfo | null): ChamberCardModel {
  const { id, use, sunny, queen, state, young, food, moisture, tempC, winter } = chamber;
  const { chosen, pickable, mouldy } = chamber;
  return {
    id,
    use,
    sunny,
    queen,
    state,
    depthCm: Math.round(chamber.depthMm / 10),
    young,
    food: food && {
      sugarMg: Math.round(food.sugar.mg),
      sugarRoomMg: Math.round(food.sugar.roomMg),
      proteinMg: Math.round(food.protein.mg),
      proteinRoomMg: Math.round(food.protein.roomMg),
    },
    moisturePercent: moisture === null ? null : Math.round(moisture * 100),
    tempC,
    winter,
    chosen,
    pickable,
    mouldy,
    treasury,
  };
}
