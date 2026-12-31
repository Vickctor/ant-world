import type { Hashable, StateHasher } from '../core/StateHasher';

/**
 * Who lies in wait for the ants: the antlion in its pit (MV-04), the toad beside their way and the
 * lizard on its stone (MV-05).
 */
export const AMBUSH_KINDS = ['antlion', 'toad', 'lizard'] as const;
export type AmbushKind = (typeof AMBUSH_KINDS)[number];

/** An animal that waits in one place for the ants to come (MV-04, ADR-0175), as plain data. */
export interface SavedAmbush {
  readonly id: number;
  readonly kind: AmbushKind;
  /** Where it waits (mm). */
  readonly x: number;
  readonly z: number;
  /** Garden times (ms): when it came, when it goes, and from when it strikes again. */
  readonly since: number;
  readonly until: number;
  readonly readyAt: number;
  /** Up to this garden time the rain keeps it from its work: its pit has fallen in. */
  readonly brokenUntil: number;
  /** The ants that came within its reach so far, and those of them it caught. */
  readonly tries: number;
  readonly caught: number;
  /** Whether the colony knows of it. */
  readonly known: boolean;
}

/** What the forest remembers of those that lie in wait. */
export interface SavedAmbushWatch {
  readonly nextId: number;
  /** Garden time up to which all this has been reckoned with; null before the first step. */
  readonly seenTo: number | null;
  /** From when the next of each kind may come; missing: not drawn yet. */
  readonly nextAt: Readonly<Partial<Record<AmbushKind, number>>>;
  readonly list: readonly SavedAmbush[];
}

export const NO_AMBUSHES: SavedAmbushWatch = { nextId: 1, seenTo: null, nextAt: {}, list: [] };

/** Those that lie in wait in the forest now, and when the next ones come (MV-04). */
export class AmbushWatch implements Hashable {
  nextId: number;
  seenTo: number | null;
  readonly nextAt: Partial<Record<AmbushKind, number>>;
  /** Replaced whole when one changes, so an answer given out stays as it was. */
  list: readonly SavedAmbush[];
  /** Where the last ant struck at was, for the picture; no rule reads it, no save keeps it. */
  aim: { readonly id: number; readonly x: number; readonly z: number } | null = null;

  constructor(saved: SavedAmbushWatch = NO_AMBUSHES) {
    this.nextId = saved.nextId;
    this.seenTo = saved.seenTo;
    this.nextAt = { ...saved.nextAt };
    this.list = saved.list;
  }

  /** Whether anything ever came: before that a game hashes as one without them. */
  get stirred(): boolean {
    return this.nextId > 1;
  }

  add(ambush: SavedAmbush): void {
    this.list = [...this.list, ambush];
  }

  change(id: number, change: Partial<SavedAmbush>): void {
    this.list = this.list.map((ambush) => (ambush.id === id ? { ...ambush, ...change } : ambush));
  }

  remove(id: number): void {
    this.list = this.list.filter((ambush) => ambush.id !== id);
  }

  data(): SavedAmbushWatch {
    const { nextId, seenTo, nextAt, list } = this;
    return { nextId, seenTo, nextAt: { ...nextAt }, list };
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.nextId).float64(this.seenTo ?? -1);
    hasher.float64(this.nextAt.antlion ?? -1);
    for (const kind of AMBUSH_KINDS) {
      const next = this.nextAt[kind];
      if (kind !== 'antlion' && next !== undefined) hasher.float64(next);
    }
    for (const ambush of this.list) {
      const { id, kind, x, z, since, until, readyAt, brokenUntil, tries, caught, known } = ambush;
      hasher.uint32(id).uint32(AMBUSH_KINDS.indexOf(kind)).float64(x).float64(z);
      hasher.float64(since).float64(until).float64(readyAt).float64(brokenUntil);
      hasher
        .uint32(tries)
        .uint32(caught)
        .uint32(known ? 1 : 0);
    }
  }
}
