import { type IDBPDatabase, openDB } from 'idb';

const SAVES = 'saves';
const META = 'meta';
const RING_KEY = 'ring';
const DB_VERSION = 1;

/** A stored record and its place in the order of writes. */
export interface SaveSlot {
  /** Grows by one with every write; the highest is the latest save. */
  readonly seq: number;
  readonly save: unknown;
}

interface RingState {
  readonly next: number;
}

/**
 * The IndexedDB side of saving: a ring of `slots` records, the newest overwriting the oldest
 * in one transaction, so a failed write never touches the copies before it. Records are
 * stored as they are (structured clone): typed arrays stay raw bytes.
 */
export class SaveDatabase {
  readonly #name: string;
  readonly #slots: number;
  #db: Promise<IDBPDatabase> | null = null;
  /** The next sequence number, once read. */
  #next: number | null = null;

  constructor(name: string, slots: number) {
    if (!Number.isInteger(slots) || slots < 1) {
      throw new RangeError(`A save ring needs at least one slot, got ${slots}`);
    }
    this.#name = name;
    this.#slots = slots;
  }

  /** Every stored record, the latest first. */
  async readAll(): Promise<SaveSlot[]> {
    const db = await this.#open();
    const tx = db.transaction([SAVES, META], 'readonly');
    const [slots, ring] = await Promise.all([
      tx.objectStore(SAVES).getAll() as Promise<unknown[]>,
      tx.objectStore(META).get(RING_KEY) as Promise<RingState | undefined>,
      tx.done,
    ]);
    this.#next = ring?.next ?? 0;
    return slots.filter(isSlot).sort((a, b) => b.seq - a.seq);
  }

  /**
   * Writes `save` as the latest record, over the oldest slot of the ring. Once the ring is
   * known (after `readAll` or a first write), every request goes out at once, in the calling
   * task: a save started while the page is being left still reaches the database.
   */
  async write(save: unknown): Promise<void> {
    const db = await this.#open();
    const seq = this.#next ?? (await this.#readNext(db));
    const tx = db.transaction([SAVES, META], 'readwrite');
    const slot: SaveSlot = { seq, save };
    const written = Promise.all([
      tx.objectStore(SAVES).put(slot, seq % this.#slots),
      tx.objectStore(META).put({ next: seq + 1 } satisfies RingState, RING_KEY),
      tx.done,
    ]);
    tx.commit();
    this.#next = seq + 1;
    try {
      await written;
    } catch (error) {
      this.#next = null; // read it again next time
      throw error;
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

  async #readNext(db: IDBPDatabase): Promise<number> {
    const ring = (await db.get(META, RING_KEY)) as RingState | undefined;
    return ring?.next ?? 0;
  }

  #open(): Promise<IDBPDatabase> {
    if (this.#db === null) {
      const opening = openDB(this.#name, DB_VERSION, {
        upgrade(db) {
          db.createObjectStore(SAVES);
          db.createObjectStore(META);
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

function isSlot(value: unknown): value is SaveSlot {
  return typeof value === 'object' && value !== null && Number.isInteger((value as SaveSlot).seq);
}
