import { upgradeFor } from '@domain/nest/chamberLock';
import type { RejectionCode } from '@domain/sim/Command';
import type { ChamberPurpose } from '@domain/world/Zone';
import type { DigController, DigTool } from '../controllers/DigController';
import type { DiggingInfo } from '../diggingInfo';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

/** One mark of the list: its place in the order and how much of it is dug. */
export interface DigMarkRow {
  readonly id: number;
  /** 1 for the place dug now, then the ones waiting. */
  readonly order: number;
  /** Whole percent of its soil dug out. */
  readonly percentDug: number;
  /** What the chamber is for (M3-02); null for a plain place (an older save's). */
  readonly purpose: ChamberPurpose | null;
  /** The upgrade it is dug for (M3-02b): it cannot be taken away. */
  readonly upgrade: 'sunChamber' | null;
  /** The second way out (M8-04). */
  readonly entrance: boolean;
}

export interface DigViewModel {
  /** False without a nest to dig: the section stays away. */
  readonly available: boolean;
  /** What the tool is armed for, or null. */
  readonly armed: DigTool | null;
  readonly marks: readonly DigMarkRow[];
  readonly maxMarks: number;
  /** The soil carried out to the mound: pellets, and whole mm³. */
  readonly pellets: number;
  readonly moundMm3: number;
  /** The latest dig mark the model refused, until the tool is armed again. */
  readonly rejection: RejectionCode | null;
  /** The chamber purposes the player can mark now: some wait for an upgrade (M5-05a, M8-24). */
  readonly purposes: readonly ChamberPurpose[];
}

/** In the order they are offered. */
const PURPOSES: readonly ChamberPurpose[] = [
  ...(['brood', 'store', 'rest', 'queen'] as const),
  ...(['wintering', 'waste', 'treasury'] as const),
];
const BASIC = PURPOSES.filter((purpose) => upgradeFor(purpose) === null);

const DIG_COMMANDS: readonly string[] = ['MarkDig', 'MarkChamber', 'MarkEntrance', 'ClearDigMark'];

/**
 * The colony panel's digging (M3-01, ADR-0053): the dig tool, the marks in the order they are
 * dug with how far each is, and the soil carried out so far.
 */
export class DigPresenter extends Presenter<DigViewModel> {
  readonly #port: SimulationPort;
  readonly #controller: DigController;
  readonly #maxMarks: number;
  #rejection: RejectionCode | null = null;
  #info: DiggingInfo | null = null;

  constructor(port: SimulationPort, controller: DigController, maxMarks: number) {
    super({
      available: false,
      armed: null,
      marks: [],
      maxMarks,
      pellets: 0,
      moundMm3: 0,
      rejection: null,
      purposes: BASIC,
    });
    this.#port = port;
    this.#controller = controller;
    this.#maxMarks = maxMarks;
    const stopRejections = port.on('CommandRejected', (event) => {
      if (!DIG_COMMANDS.includes(event.command)) return;
      this.#rejection = event.reason;
      this.refresh();
    });
    const stopTool = controller.onChange(() => {
      if (controller.armed) this.#rejection = null;
      this.refresh();
    });
    this.listen(stopRejections, stopTool);
  }

  protected compute(previous: DigViewModel): DigViewModel {
    const info = this.#port.query({ type: 'Digging' });
    const armed = this.#controller.armed;
    const rejection = this.#rejection;
    const purposes = this.#open(previous.purposes);
    if (
      previous.purposes === purposes &&
      info === this.#info &&
      previous.armed === armed &&
      previous.rejection === rejection &&
      previous.available === (info !== null)
    ) {
      return previous;
    }
    this.#info = info;
    return {
      available: info !== null,
      armed,
      marks: info ? info.marks.map((mark, k) => digMarkRow(mark, k)) : [],
      maxMarks: this.#maxMarks,
      pellets: info?.pellets ?? 0,
      moundMm3: info ? Math.round(info.moundMm3) : 0,
      rejection,
      purposes,
    };
  }

  /** The purposes open now; the same list as `before` while nothing opened. */
  #open(before: readonly ChamberPurpose[]): readonly ChamberPurpose[] {
    const items = this.#port.query({ type: 'Upgrades' })?.items;
    const open = PURPOSES.filter((purpose) => {
      const upgrade = upgradeFor(purpose);
      return !upgrade || (items?.find(({ id }) => id === upgrade)?.level ?? 0) > 0;
    });
    return open.join() === before.join() ? before : open;
  }
}

/** A mark as the lists and its card show it; `k`: its place among the marks. */
export function digMarkRow(mark: DiggingInfo['marks'][number], k: number): DigMarkRow {
  const dug = mark.totalVoxels > 0 ? 1 - mark.leftVoxels / mark.totalVoxels : 1;
  const percentDug = Math.floor(Math.max(0, dug) * 100);
  const { id, purpose, upgrade, entrance } = mark;
  return { id, order: k + 1, percentDug, purpose, upgrade, entrance };
}
