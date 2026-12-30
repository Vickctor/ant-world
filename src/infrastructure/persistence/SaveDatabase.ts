import { type IDBPDatabase, openDB } from 'idb';
import { planDailyCopy } from './dailyCopies';

const SAVES = 'saves';
const META = 'meta';
/** The days' first saves (M2-04), by `YYYY-MM-DD`. */
const DAILY = 'daily';
/** The state before the last change (M2-04), under `PREVIOUS_KEY`. */
const KEPT = 'kept';
const STORES = [SAVES, META, DAILY, KEPT] as const;
const RING_KEY = 'ring';
const PREVIOUS_KEY = 'previous';
/** 1: the ring (M0-11); 2: the daily copies and the previous one (M2-04). */
const DB_VERSION = 2;

/** A stored record and its place in the order of writes. */
export interface SaveSlot {
  /** Grows by one with every write; the highest is the latest save. */
  readonly seq: number;
  readonly save: unknown;
}

/** A day's first save. */
export interface DailySlot {
  readonly day: string;
  readonly save: unknown;
}

/** The state before the last change, and what changed it. */
export interface KeptSlot {
  readonly cause: string;
  readonly save: unknown;
}

export interface StoredCopies {
  /** The ring, the latest first. */
  readonly ring: readonly SaveSlot[];
  /** The daily copies, the latest day first. */
  readonly daily: readonly DailySlot[];
  readonly previous: KeptSlot | null;
}

/** Where a stored record is. */
export type CopyRef =
  | { readonly store: 'ring'; readonly seq: number }
  | { readonly store: 'daily'; readonly day: string }
  | { readonly store: 'previous' };

/** One change in one transaction: what to keep as the previous state, what to play next. */
export interface StoredChange {
  readonly previous: KeptSlot | null;
  /** A new record, or a stored one, to write as the latest save; null for neither. */
  readonly next: { readonly record: unknown } | { readonly ref: CopyRef } | null;
}

interface RingState {
  readonly next: number;
}

/** What a write must know before it can issue its requests at once. */
interface Known {
  readonly next: number;
  /** The days with a copy, in any order. */
  readonly days: readonly string[];
}

/**
 * The IndexedDB side of saving: a ring of `slots` records, the newest overwriting the oldest
 * in one transaction, so a failed write never touches the copies before it (ADR-0018). Beside
 * it the first save of each of the last `days` days, written in the same transaction, and the
 * state before the last change (ADR-0036). Records are stored as they are (structured
 * clone): typed arrays stay raw bytes.
 */
export class SaveDatabase {
  readonly #name: string;
  readonly #slots: number;
  readonly #days: number;
  #db: Promise<IDBPDatabase> | null = null;
  /** Once read: the next sequence number and the days with a copy. */
  #known: Known | null = null;

  constructor(name: string, slots: number, days = 0) {
    if (!Number.isInteger(slots) || slots < 1) {
      throw new RangeError(`A save ring needs at least one slot, got ${slots}`);
    }
    this.#name = name;
    this.#slots = slots;
    this.#days = days;
  }

  /** The ring's records, the latest first. */
  async readAll(): Promise<SaveSlot[]> {
    return [...(await this.readCopies()).ring];
  }

  /** The latest record alone: read beside the running game, so it reads no more than it must. */
  async readLatest(): Promise<unknown> {
    const db = await this.#open();
    const tx = db.transaction([SAVES, META], 'readonly');
    const ring = (await tx.objectStore(META).get(RING_KEY)) as RingState | undefined;
    const slot: unknown = ring && (await tx.objectStore(SAVES).get((ring.next - 1) % this.#slots));
    await tx.done;
    return isSlot(slot) ? slot.save : null;
  }

  /** Every stored record. */
  async readCopies(): Promise<StoredCopies> {
    const db = await this.#open();
    const tx = db.transaction(STORES, 'readonly');
    const [slots, ring, daily, previous] = await Promise.all([
      tx.objectStore(SAVES).getAll() as Promise<unknown[]>,
      tx.objectStore(META).get(RING_KEY) as Promise<RingState | undefined>,
      tx.objectStore(DAILY).getAll() as Promise<unknown[]>,
      tx.objectStore(KEPT).get(PREVIOUS_KEY) as Promise<unknown>,
      tx.done,
    ]);
    const days = daily.filter(isDailySlot).sort((a, b) => (a.day < b.day ? 1 : -1));
    this.#known = { next: ring?.next ?? 0, days: days.map((slot) => slot.day) };
    return {
      ring: slots.filter(isSlot).sort((a, b) => b.seq - a.seq),
      daily: days,
      previous: isKeptSlot(previous) ? previous : null,
    };
  }

  /**
   * Writes `save` as the latest record, over the oldest slot of the ring, and as the copy of
   * `day` if it is that day's first. Once the database is known (after a read or a first
   * write), every request goes out at once, in the calling task: a save started while the page
   * is being left still reaches the database.
   */
  async write(save: unknown, day: string | null = null): Promise<void> {
    const db = await this.#open();
    const known = this.#known ?? (await this.#readKnown(db));
    const seq = known.next;
    const daily = day === null ? null : planDailyCopy(known.days, day, this.#days);
    const tx = db.transaction([SAVES, META, DAILY], 'readwrite');
    const requests: Promise<unknown>[] = [
      tx.objectStore(SAVES).put({ seq, save } satisfies SaveSlot, seq % this.#slots),
      tx.objectStore(META).put({ next: seq + 1 } satisfies RingState, RING_KEY),
    ];
    if (daily && day !== null) {
      requests.push(tx.objectStore(DAILY).put({ day, save } satisfies DailySlot, day));
      for (const old of daily.drop) requests.push(tx.objectStore(DAILY).delete(old));
    }
    const written = Promise.all([...requests, tx.done]);
    tx.commit();
    this.#known = { next: seq + 1, days: daily ? daily.keep : known.days };
    try {
      await written;
    } catch (error) {
      this.#known = null; // read it again next time
      throw error;
    }
  }

  /**
   * One change in one transaction (ADR-0036): the previous state is read before it is
   * overwritten, so bringing it back swaps the two.
   */
  async replace(change: StoredChange): Promise<void> {
    const db = await this.#open();
    const tx = db.transaction(STORES, 'readwrite');
    const done = tx.done;
    try {
      const next = change.next && (await nextRecord(tx, change.next));
      if (change.previous) await tx.objectStore(KEPT).put(change.previous, PREVIOUS_KEY);
      if (next !== null) {
        const ring = (await tx.objectStore(META).get(RING_KEY)) as RingState | undefined;
        const seq = ring?.next ?? 0;
        const slot: SaveSlot = { seq, save: next.record };
        await tx.objectStore(SAVES).put(slot, seq % this.#slots);
        await tx.objectStore(META).put({ next: seq + 1 } satisfies RingState, RING_KEY);
      }
      await done;
    } catch (error) {
      try {
        tx.abort();
      } catch {
        // It had already ended.
      }
      await done.catch(() => {});
      throw error;
    } finally {
      this.#known = null; // the ring moved: read it again next time
    }
  }

  /** Removes the whole database (the save measurement cleans up after itself). */
  async destroy(): Promise<void> {
    await this.close();
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase(this.#name);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async close(): Promise<void> {
    const db = this.#db;
    this.#db = null;
    if (db) {
      (await db).close();
    }
  }

  async #readKnown(db: IDBPDatabase): Promise<Known> {
    const tx = db.transaction([META, DAILY], 'readonly');
    const [ring, days] = await Promise.all([
      tx.objectStore(META).get(RING_KEY) as Promise<RingState | undefined>,
      tx.objectStore(DAILY).getAllKeys(),
      tx.done,
    ]);
    const known = { next: ring?.next ?? 0, days: days.map(String) };
    this.#known = known;
    return known;
  }

  #open(): Promise<IDBPDatabase> {
    if (this.#db === null) {
      const opening = openDB(this.#name, DB_VERSION, {
        upgrade(db) {
          for (const store of STORES) {
            if (!db.objectStoreNames.contains(store)) db.createObjectStore(store);
          }
        },
        // A newer build in another tab wants to upgrade: let it.
        blocking: () => {
          void this.close();
        },
      });
      // A failed open is retried on the next call.
      opening.catch(() => {
        if (this.#db === opening) {
          this.#db = null;
        }
      });
      this.#db = opening;
    }
    return this.#db;
  }
}

type ChangeTransaction = ReturnType<IDBPDatabase['transaction']>;

/** The record a change writes as the latest save; a stored one is read in the same transaction. */
async function nextRecord(
  tx: ChangeTransaction,
  next: NonNullable<StoredChange['next']>,
): Promise<{ record: unknown }> {
  if ('record' in next) return next;
  const ref = next.ref;
  if (ref.store === 'previous') {
    const kept: unknown = await tx.objectStore(KEPT).get(PREVIOUS_KEY);
    if (isKeptSlot(kept)) return { record: kept.save };
  } else if (ref.store === 'daily') {
    const daily: unknown = await tx.objectStore(DAILY).get(ref.day);
    if (isDailySlot(daily)) return { record: daily.save };
  } else {
    const slots = (await tx.objectStore(SAVES).getAll()) as unknown[];
    const slot = slots.filter(isSlot).find((item) => item.seq === ref.seq);
    if (slot) return { record: slot.save };
  }
  throw new Error(`No stored copy at ${copyId(ref)}`);
}

/** The copy's name outside the database: `ring:12`, `daily:2026-12-15`, `previous`. */
export function copyId(ref: CopyRef): string {
  if (ref.store === 'previous') return 'previous';
  return ref.store === 'ring' ? `ring:${ref.seq}` : `daily:${ref.day}`;
}

export function parseCopyId(id: string): CopyRef | null {
  if (id === 'previous') return { store: 'previous' };
  const [store, key] = id.split(':', 2);
  if (store === 'daily' && key) return { store: 'daily', day: key };
  const seq = Number(key);
  return store === 'ring' && Number.isInteger(seq) ? { store: 'ring', seq } : null;
}

function isSlot(value: unknown): value is SaveSlot {
  return typeof value === 'object' && value !== null && Number.isInteger((value as SaveSlot).seq);
}

function isDailySlot(value: unknown): value is DailySlot {
  return (
    typeof value === 'object' && value !== null && typeof (value as DailySlot).day === 'string'
  );
}

function isKeptSlot(value: unknown): value is KeptSlot {
  return (
    typeof value === 'object' && value !== null && typeof (value as KeptSlot).cause === 'string'
  );
}
