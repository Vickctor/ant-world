import type { StampCondition, StampGroup, StampId } from '@domain/progress/Stamp';
import { STAMP_GROUPS } from '@domain/progress/Stamp';
import type { StampsInfo } from '../queries/journalAnswers';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

/** One stamp of the book (content/balance/stamps.ts): which, its row, what earns it. */
export interface BookStamp {
  readonly id: StampId;
  readonly group: StampGroup;
  readonly when: StampCondition;
}

/** A stamp's place in the field journal. */
export interface StampCell {
  readonly id: StampId;
  /** The size stamps' face value: the workers they stand for; null for the others. */
  readonly value: number | null;
  /** When it was earned, the garden's time (to the minute); null before. */
  readonly earned: { readonly worldMs: number } | null;
  /** Earned since the player last looked at the journal. */
  readonly fresh: boolean;
}

export interface StampRow {
  readonly group: StampGroup;
  readonly stamps: readonly StampCell[];
}

export interface StampsViewModel {
  /** The journal's rows in order; empty without a colony. */
  readonly rows: readonly StampRow[];
  /** The garden's time the journal began at, for the day a stamp came on. */
  readonly sinceWorldMs: number | null;
  readonly earned: number;
  readonly total: number;
  /** Stamps the player has not looked at yet (the book button's dot). */
  readonly unseen: number;
}

const NONE: StampsViewModel = { rows: [], sinceWorldMs: null, earned: 0, total: 0, unseen: 0 };

/**
 * The field journal's stamps (M2-07, ADR-0041): every stamp of the book in its row, earned or
 * an empty place with its goal, and how many are new. Looking at them tells the model, so the
 * book button's dot goes.
 */
export class StampsPresenter extends Presenter<StampsViewModel> {
  readonly #port: SimulationPort;
  readonly #book: readonly BookStamp[];
  #info: StampsInfo | null = null;

  constructor(port: SimulationPort, book: readonly BookStamp[]) {
    super(NONE);
    this.#port = port;
    this.#book = book;
  }

  /** The player looks at the stamps: the new ones are not new any more. */
  see(): void {
    if (this.getSnapshot().unseen > 0) this.#port.send({ type: 'SeeStamps' });
  }

  protected compute(previous: StampsViewModel): StampsViewModel {
    const info = this.#port.query({ type: 'Stamps' });
    if (!info) return NONE;
    if (info === this.#info) return previous;
    this.#info = info;
    return {
      rows: this.#rows(info),
      sinceWorldMs: info.sinceWorldMs,
      earned: info.earned.length,
      total: this.#book.length,
      unseen: info.unseen,
    };
  }

  #rows(info: StampsInfo): StampRow[] {
    const freshFrom = info.earned.length - info.unseen;
    const cells = new Map<StampId, StampCell>();
    for (const stamp of this.#book) {
      cells.set(stamp.id, {
        id: stamp.id,
        value: faceValue(stamp.when),
        earned: null,
        fresh: false,
      });
    }
    info.earned.forEach((stamp, k) => {
      const cell = cells.get(stamp.id);
      if (!cell) return;
      cells.set(stamp.id, {
        ...cell,
        earned: { worldMs: stamp.worldMs },
        fresh: k >= freshFrom,
      });
    });
    return STAMP_GROUPS.map((group) => ({
      group,
      stamps: this.#book
        .filter((stamp) => stamp.group === group)
        .map((stamp) => cells.get(stamp.id))
        .filter((cell): cell is StampCell => cell !== undefined),
    })).filter((row) => row.stamps.length > 0);
  }
}

function faceValue(when: StampCondition): number | null {
  return when.kind === 'workers' ? when.count : null;
}
