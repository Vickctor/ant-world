import type { Hashable, StateHasher } from '../core/StateHasher';

/** A cobweb spider's web across the ants' way, as plain data (M7-06, schema 59). */
export interface SavedWeb {
  readonly id: number;
  /** Its middle and how far its sticky threads reach (mm). */
  readonly x: number;
  readonly z: number;
  readonly radiusMm: number;
  /** Garden times (ms): when it was spun, and from when the spider is hungry again. */
  readonly since: number;
  readonly hungryAt: number;
  /** The ants caught in it so far. */
  readonly caught: number;
  /** How much of it the ants have torn down, 0 … 1. */
  readonly torn: number;
}

/** What the forest remembers of its web spider. */
export interface SavedWebWatch {
  /** The garden day a new web may come from; null before the colony's first day with it. */
  readonly nextDay: number | null;
  readonly nextId: number;
  readonly web: SavedWeb | null;
}

export const NO_WEBS: SavedWebWatch = { nextDay: null, nextId: 1, web: null };

/** The forest's web spider (M7-06, ADR-0130): the web standing now, and when the next may come. */
export class WebWatch implements Hashable {
  nextDay: number | null;
  nextId: number;
  web: SavedWeb | null;

  constructor(saved: SavedWebWatch = NO_WEBS) {
    this.nextDay = saved.nextDay;
    this.nextId = saved.nextId;
    this.web = saved.web;
  }

  data(): SavedWebWatch {
    return { nextDay: this.nextDay, nextId: this.nextId, web: this.web };
  }

  hashInto(hasher: StateHasher): void {
    hasher.float64(this.nextDay ?? -1).uint32(this.nextId);
    const { web } = this;
    if (!web) return;
    hasher
      .uint32(web.id)
      .float64(web.x)
      .float64(web.z)
      .float64(web.radiusMm)
      .float64(web.since)
      .float64(web.hungryAt)
      .uint32(web.caught)
      .float64(web.torn);
  }
}
