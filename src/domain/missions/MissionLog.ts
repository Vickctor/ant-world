import type { Hashable, StateHasher } from '../core/StateHasher';
import type { ChainId } from './Chain';
import { MISSION_KINDS, type MissionId } from './Mission';

/** One place of the missions page; places follow `MISSION_KINDS`. */
export interface MissionSlot {
  /** The mission open here, or null while the place waits. */
  readonly id: MissionId | null;
  /** How far it is: counted things, up to its goal. */
  readonly count: number;
  /**
   * Since when the state it asks for has lasted (garden ms), the minutes counted before a break
   * among them; null while it does not hold.
   */
  readonly since: number | null;
  /** The garden time from which an empty place gets a new mission. */
  readonly fromMs: number;
}

export interface DoneMission {
  readonly id: MissionId;
  /** Garden time. */
  readonly worldMs: number;
}

/** The missions as plain data, for the save (schema 35). */
export interface SavedMissions {
  readonly slots: readonly MissionSlot[];
  /** The latest done ones, oldest first. */
  readonly recent: readonly DoneMission[];
  /** How many have been done in all. */
  readonly done: number;
  /** How many of those the player has seen in the journal. */
  readonly seen: number;
  /** When the player last swapped one (garden ms); null if never. */
  readonly swappedAt: number | null;
  /** Upgrade points not spent yet. */
  readonly points: number;
  /** The great missions done (schema 66, M10-07), in the order they were. */
  readonly chain: readonly ChainId[];
  /** How many of those the player has seen in the journal. */
  readonly chainSeen: number;
}

/** No mission dealt yet: the first ones come at the next step. */
export const NO_MISSIONS: SavedMissions = {
  slots: [],
  recent: [],
  done: 0,
  seen: 0,
  swappedAt: null,
  points: 0,
  chain: [],
  chainSeen: 0,
};

const EMPTY: MissionSlot = { id: null, count: 0, since: null, fromMs: 0 };

/**
 * The colony's short missions (MS-22a, ADR-0068): the three open places and how far each is,
 * the latest done ones, and the upgrade points earned with them. Model state: saved and hashed.
 */
export class MissionLog implements Hashable {
  readonly #slots: MissionSlot[];
  readonly #recent: DoneMission[];
  readonly #remembered: number;
  #done: number;
  #seen: number;
  #swappedAt: number | null;
  #points: number;
  readonly #chain: ChainId[];
  #chainSeen: number;

  constructor(saved: SavedMissions, remembered: number) {
    this.#slots = MISSION_KINDS.map((_, k) => ({ ...(saved.slots[k] ?? EMPTY) }));
    this.#recent = saved.recent.slice(-remembered).map((done) => ({ ...done }));
    this.#remembered = remembered;
    if (saved.seen > saved.done) throw new RangeError(`Bad count of seen missions: ${saved.seen}`);
    this.#done = saved.done;
    this.#seen = saved.seen;
    this.#swappedAt = saved.swappedAt;
    this.#points = saved.points;
    this.#chain = [...saved.chain];
    this.#chainSeen = saved.chainSeen;
  }

  /** The great missions done. */
  get chain(): readonly ChainId[] {
    return this.#chain;
  }

  /** A great mission is done, new to the player. */
  finishChain(id: ChainId): void {
    if (this.#chain.includes(id)) return;
    this.#chain.push(id);
  }

  get slots(): readonly MissionSlot[] {
    return this.#slots;
  }

  /** The latest done ones, oldest first. */
  get recent(): readonly DoneMission[] {
    return this.#recent;
  }

  get done(): number {
    return this.#done;
  }

  /** The short missions done that the player has not seen. */
  get unseen(): number {
    return this.#done - this.#seen;
  }

  get chainUnseen(): number {
    return this.#chain.length - this.#chainSeen;
  }

  get swappedAt(): number | null {
    return this.#swappedAt;
  }

  get points(): number {
    return this.#points;
  }

  /** Puts mission `id` in place `slot`, from its beginning. */
  open(slot: number, id: MissionId): void {
    this.#slots[slot] = { id, count: 0, since: null, fromMs: this.#at(slot).fromMs };
  }

  /** The player asked for `id` in place `slot` instead of the one there. */
  swap(slot: number, id: MissionId, worldMs: number): void {
    this.open(slot, id);
    this.#swappedAt = worldMs;
  }

  /** The mission in `slot` moves to `count`; `since`: its state has lasted from then. */
  move(slot: number, count: number, since: number | null): void {
    const place = this.#at(slot);
    if (place.count === count && place.since === since) return;
    this.#slots[slot] = { ...place, count, since };
  }

  /** The mission in `slot` is done at `worldMs`; a new one may come from `fromMs`. */
  finish(slot: number, worldMs: number, fromMs: number): void {
    const { id } = this.#at(slot);
    if (id === null) throw new RangeError(`Mission place ${slot} is empty`);
    this.#slots[slot] = { ...EMPTY, fromMs };
    this.#recent.push({ id, worldMs });
    if (this.#recent.length > this.#remembered) this.#recent.shift();
    this.#done++;
  }

  earn(points: number): void {
    this.#points += points;
  }

  /** Spends `points` on an upgrade's level (M5-04). */
  spend(points: number): void {
    if (!(points >= 0 && points <= this.#points)) {
      throw new RangeError(`Cannot spend ${points} of ${this.#points} upgrade points`);
    }
    this.#points -= points;
  }

  /** The player has seen the done missions. */
  see(): void {
    this.#seen = this.#done;
    this.#chainSeen = this.#chain.length;
  }

  data(): SavedMissions {
    return {
      slots: this.#slots.map((slot) => ({ ...slot })),
      recent: this.#recent.map((done) => ({ ...done })),
      done: this.#done,
      seen: this.#seen,
      swappedAt: this.#swappedAt,
      points: this.#points,
      chain: [...this.#chain],
      chainSeen: this.#chainSeen,
    };
  }

  hashInto(hasher: StateHasher): void {
    for (const { id, count, since, fromMs } of this.#slots) {
      hasher
        .string(id ?? '')
        .uint32(count)
        .float64(since ?? -1)
        .float64(fromMs);
    }
    hasher.uint32(this.#recent.length);
    for (const { id, worldMs } of this.#recent) hasher.string(id).float64(worldMs);
    hasher.uint32(this.#done).uint32(this.#seen).uint32(this.#points);
    hasher.float64(this.#swappedAt ?? -1);
    // Only once one is done, so games without them hash as before.
    if (this.#chain.length === 0) return;
    for (const id of this.#chain) hasher.string(id);
    hasher.uint32(this.#chainSeen);
  }

  #at(slot: number): MissionSlot {
    const place = this.#slots[slot];
    if (!place) throw new RangeError(`No mission place ${slot}`);
    return place;
  }
}
