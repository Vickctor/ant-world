import type { EventSink } from '../core/DomainEvent';
import type { Hashable, StateHasher } from '../core/StateHasher';
import { MS_PER_MINUTE } from '../core/units';
import { FOOD_KINDS, type FoodKind } from '../world/FoodItem';
import type { EarnedStamp, StampId } from './Stamp';

/** The stamps as plain data, for the save (schema 17). */
export interface SavedStamps {
  /** The garden's time the journal began at: the colony's first step with it; null before. */
  readonly sinceWorldMs: number | null;
  /** In the order they were earned. */
  readonly earned: readonly EarnedStamp[];
  /** The first this many of them the player has seen in the journal. */
  readonly seen: number;
  /** The foods the colony has tasted, in `FOOD_KINDS` order. */
  readonly tasted: readonly FoodKind[];
  /** A rain is falling that the colony lives through. */
  readonly raining: boolean;
}

/** Something the colony's work tells the journal: it took a bite or a sip of a food. */
export interface FoodTasting {
  taste(kind: FoodKind): void;
}

/**
 * The colony's stamps (M2-07, ADR-0041): which it has earned and when, how many of them the
 * player has seen, and the few things they remember that the colony does not (the foods it
 * has tasted, a rain it is living through). Model state: the stamps unlock upgrades (M2-08),
 * so they are saved and hashed.
 */
export class MilestoneTracker implements Hashable, FoodTasting {
  #sinceWorldMs: number | null;
  readonly #earned: EarnedStamp[];
  readonly #has = new Set<StampId>();
  #seen: number;
  readonly #tasted = new Set<FoodKind>();
  #raining: boolean;

  constructor(saved: SavedStamps | null = null) {
    this.#sinceWorldMs = saved?.sinceWorldMs ?? null;
    this.#earned = saved ? [...saved.earned] : [];
    for (const stamp of this.#earned) {
      if (this.#has.has(stamp.id)) throw new RangeError(`Stamp earned twice: ${stamp.id}`);
      this.#has.add(stamp.id);
    }
    const seen = saved?.seen ?? 0;
    if (!Number.isInteger(seen) || seen < 0 || seen > this.#earned.length) {
      throw new RangeError(`Bad count of seen stamps: ${seen}`);
    }
    this.#seen = seen;
    for (const kind of saved?.tasted ?? []) this.#tasted.add(kind);
    this.#raining = saved?.raining ?? false;
  }

  /** The garden's time the journal began at; null before the colony's first step. */
  get sinceWorldMs(): number | null {
    return this.#sinceWorldMs;
  }

  /** In the order they were earned. */
  get earned(): readonly EarnedStamp[] {
    return this.#earned;
  }

  /** How many of the earned stamps the player has not seen yet. */
  get unseen(): number {
    return this.#earned.length - this.#seen;
  }

  get raining(): boolean {
    return this.#raining;
  }

  set raining(value: boolean) {
    this.#raining = value;
  }

  has(id: StampId): boolean {
    return this.#has.has(id);
  }

  tasted(kind: FoodKind): boolean {
    return this.#tasted.has(kind);
  }

  taste(kind: FoodKind): void {
    this.#tasted.add(kind);
  }

  /** The journal begins at `worldMs` unless it has begun already. */
  begin(worldMs: number): void {
    if (this.#sinceWorldMs === null) this.#sinceWorldMs = worldMs;
  }

  /**
   * The colony earns `id` at `worldMs`, unless it has it already; returns whether it was new.
   * The time is kept to the minute: a step's wall time depends on how the frames fell, and a
   * game loaded from a save must go on exactly as the one that saved it.
   */
  earn(id: StampId, worldMs: number, events: EventSink): boolean {
    if (this.#has.has(id)) return false;
    this.#has.add(id);
    this.#earned.push({ id, worldMs: Math.floor(worldMs / MS_PER_MINUTE) * MS_PER_MINUTE });
    events.emit({ type: 'StampEarned', id });
    return true;
  }

  /** The player has looked at the journal's stamps. Returns whether that changed anything. */
  see(): boolean {
    if (this.#seen === this.#earned.length) return false;
    this.#seen = this.#earned.length;
    return true;
  }

  data(): SavedStamps {
    return {
      sinceWorldMs: this.#sinceWorldMs,
      earned: this.#earned.map((stamp) => ({ ...stamp })),
      seen: this.#seen,
      tasted: FOOD_KINDS.filter((kind) => this.#tasted.has(kind)),
      raining: this.#raining,
    };
  }

  hashInto(hasher: StateHasher): void {
    hasher.float64(this.#sinceWorldMs ?? -1).uint32(this.#earned.length);
    for (const stamp of this.#earned) hasher.string(stamp.id).float64(stamp.worldMs);
    hasher.uint32(this.#seen).bool(this.#raining);
    for (const kind of FOOD_KINDS) hasher.bool(this.#tasted.has(kind));
  }
}
