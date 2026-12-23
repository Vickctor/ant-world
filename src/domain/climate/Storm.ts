import type { Hashable, StateHasher } from '../core/StateHasher';

/** A cloudburst as plain data (schema 57, M5-03a). */
export interface SavedStorm {
  /** The first and the last garden hour it pours in (slots of the weather). */
  readonly fromSlot: number;
  readonly toSlot: number;
  /** Nobody was there to see it coming: it is no worse than a hard rain. */
  readonly mild: boolean;
  /** The last ten-minute slot whose water has been reckoned with; null before the first. */
  readonly doneSlot: number | null;
  /** Ten-minute slots the water ran in at the open entrance, and what it cost. */
  readonly floodedSlots: number;
  readonly ants: number;
  readonly sugarMg: number;
  readonly proteinMg: number;
  /** It has passed, and has been told. */
  readonly over: boolean;
}

/** A cloudburst that has cost nothing yet. */
export function newStorm(fromSlot: number, toSlot: number, mild: boolean): SavedStorm {
  return {
    ...{ fromSlot, toSlot, mild, doneSlot: null, floodedSlots: 0 },
    ...{ ants: 0, sugarMg: 0, proteinMg: 0, over: false },
  };
}

/**
 * A cloudburst (M5-03a, ADR-0127): from its omen on the weather knows the hours it will pour
 * in, so the forecast, the self-closing entrance and the soil all reckon with the same rain.
 */
export class Storm implements Hashable {
  readonly fromSlot: number;
  readonly toSlot: number;
  mild: boolean;
  doneSlot: number | null;
  floodedSlots: number;
  ants: number;
  sugarMg: number;
  proteinMg: number;
  over: boolean;

  constructor(saved: SavedStorm) {
    this.fromSlot = saved.fromSlot;
    this.toSlot = saved.toSlot;
    this.mild = saved.mild;
    this.doneSlot = saved.doneSlot;
    this.floodedSlots = saved.floodedSlots;
    this.ants = saved.ants;
    this.sugarMg = saved.sugarMg;
    this.proteinMg = saved.proteinMg;
    this.over = saved.over;
  }

  /** Whether it pours in garden hour `slot`. */
  covers(slot: number): boolean {
    return slot >= this.fromSlot && slot <= this.toSlot;
  }

  /** Whether its water runs deep and fast: not after a mild one. */
  burstsIn(slot: number): boolean {
    return !this.mild && this.covers(slot);
  }

  data(): SavedStorm {
    const { fromSlot, toSlot, mild, doneSlot, floodedSlots } = this;
    const { ants, sugarMg, proteinMg, over } = this;
    return {
      ...{ fromSlot, toSlot, mild, doneSlot, floodedSlots },
      ...{ ants, sugarMg, proteinMg, over },
    };
  }

  hashInto(hasher: StateHasher): void {
    hasher.float64(this.fromSlot).float64(this.toSlot).bool(this.mild).bool(this.over);
    hasher
      .float64(this.doneSlot ?? -1)
      .float64(this.floodedSlots)
      .float64(this.ants);
    hasher.float64(this.sugarMg).float64(this.proteinMg);
  }
}
