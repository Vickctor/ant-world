import type {
  ChamberInfo,
  ChamberState,
  ChambersInfo,
  ChamberTurn,
  ChamberTurningInfo,
  ChamberUse,
  StorePlan,
  TreasuryInfo,
} from '../chamberInfo';
import type { ChamberController } from '../controllers/ChamberController';
import type { SimulationPort } from '../SimulationPort';
import { type DigMarkRow, digMarkRow } from './DigPresenter';
import { Presenter } from './Presenter';

/** Why mould grows, for the card; with neither cause it is only what is left of it. */
export interface MouldCause {
  /** The chamber wet enough for it: this one if it is, else the wettest. */
  readonly wet: {
    readonly here: boolean;
    readonly use: ChamberUse;
    readonly sunny: boolean;
    readonly depthCm: number;
    readonly percent: number;
  } | null;
  /** More waste in the nest than it bears without mould (mg). */
  readonly waste: { readonly mg: number; readonly fromMg: number } | null;
  readonly wetFromPercent: number;
}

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
    /** What is being carried out of it (M8-25b). */
    readonly sugarLeavingMg: number;
    readonly proteinLeavingMg: number;
  } | null;
  /** What a store chamber keeps, and what it cannot give up; null elsewhere. */
  readonly plan: StorePlan | null;
  /** What it is being made into, what else it could be, and whether that waits (M8-23). */
  readonly turning: ChamberTurningInfo | null;
  readonly turns: readonly ChamberTurn[];
  readonly stuck: boolean;
  /** How many ants a rest chamber gives room for; null elsewhere. */
  readonly restRoom: number | null;
  /** What lies in a waste chamber; null elsewhere. */
  readonly wasteMg: number | null;
  readonly moisturePercent: number | null;
  readonly tempC: number | null;
  /** The colony winters here (M4-02b): its workers, the room, and whether it is crowded. */
  readonly winter: { readonly ants: number; readonly room: number } | null;
  /** Picked to winter in, and whether it may be (M10-02). */
  readonly chosen: boolean;
  readonly pickable: boolean;
  /** Mould lies among the waste here (M10-03), and why; null without it. */
  readonly mould: MouldCause | null;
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

  constructor(port: SimulationPort, controller: ChamberController) {
    super(NONE);
    this.#port = port;
    this.#controller = controller;
    this.listen(controller.onChange(() => this.refresh()));
  }

  protected compute(): ChamberViewModel {
    const { opened: id, openedMark } = this.#controller;
    if (openedMark !== null) return this.#markCard(openedMark);
    const chambers = id === null ? null : this.#port.query({ type: 'Chambers' });
    const chamber = chambers?.chambers.find((c) => c.id === id);
    if (!chambers || !chamber) return NONE;
    const treasury = chamber.use === 'treasury' ? chambers.treasury : null;
    const card = cardOf(chamber, treasury, mouldCause(chamber, chambers));
    return { card, mark: null };
  }

  /** The open mark's card; nothing once it is dug out or taken away. */
  #markCard(id: number): ChamberViewModel {
    const marks = this.#port.query({ type: 'Digging' })?.marks ?? [];
    const k = marks.findIndex((one) => one.id === id);
    const found = marks[k];
    if (!found) return NONE;
    const idle = this.#port.query({ type: 'Directives' })?.shares?.dig === 0;
    const mark = { ...digMarkRow(found, k), marks: marks.length, idle };
    return { card: null, mark };
  }
}

/** What the mould in `chamber` grows from. */
function mouldCause(chamber: ChamberInfo, { chambers, mould }: ChambersInfo): MouldCause | null {
  if (!chamber.mouldy || !mould) return null;
  const { wetFrom, wasteMg, wasteFromMg } = mould;
  let wet = chamber;
  if ((chamber.moisture ?? 0) < wetFrom) {
    for (const other of chambers) if ((other.moisture ?? 0) > (wet.moisture ?? 0)) wet = other;
  }
  const { use, sunny, depthMm, moisture } = wet;
  const percent = Math.round((moisture ?? 0) * 100);
  const depthCm = Math.round(depthMm / 10);
  const soaked = (moisture ?? 0) >= wetFrom;
  return {
    wet: soaked ? { here: wet === chamber, use, sunny, depthCm, percent } : null,
    waste:
      wasteMg > wasteFromMg ? { mg: Math.round(wasteMg), fromMg: Math.round(wasteFromMg) } : null,
    wetFromPercent: Math.round(wetFrom * 100),
  };
}

function cardOf(
  chamber: ChamberInfo,
  treasury: TreasuryInfo | null,
  mould: MouldCause | null,
): ChamberCardModel {
  const { id, use, sunny, queen, state, young, food, moisture, tempC, winter } = chamber;
  const { chosen, pickable, turning, turns, stuck, restRoom, wasteMg } = chamber;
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
      sugarLeavingMg: Math.ceil(food.sugar.leavingMg),
      proteinLeavingMg: Math.ceil(food.protein.leavingMg),
    },
    plan: chamber.plan,
    ...{ turning, turns, stuck, restRoom },
    wasteMg: wasteMg === null ? null : Math.round(wasteMg * 10) / 10,
    moisturePercent: moisture === null ? null : Math.round(moisture * 100),
    tempC,
    winter,
    chosen,
    pickable,
    mould,
    treasury,
  };
}
