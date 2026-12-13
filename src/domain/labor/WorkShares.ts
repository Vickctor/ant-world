import type { Hashable, StateHasher } from '../core/StateHasher';
import { WORK_KINDS, type WorkKind } from './WorkKind';

/** The whole of the colony's outside work, in percent. */
export const SHARE_TOTAL = 100;

/** How the player splits the outside work: whole percent per kind, together 100. */
export type ShareTable = Readonly<Record<WorkKind, number>>;

/** Whether `value` is a full share table: every kind, whole percent, together 100. */
export function isShareTable(value: unknown): value is ShareTable {
  if (typeof value !== 'object' || value === null) return false;
  const table = value as Record<string, unknown>;
  if (Object.keys(table).length !== WORK_KINDS.length) return false;
  let sum = 0;
  for (const kind of WORK_KINDS) {
    const share = table[kind];
    if (!Number.isInteger(share) || (share as number) < 0 || (share as number) > SHARE_TOTAL) {
      return false;
    }
    sum += share as number;
  }
  return sum === SHARE_TOTAL;
}

/**
 * The player's split of the colony's outside work (M1-08, ADR-0026). The allocator turns it
 * into quotas of the workers outside; a kind at 0% is not done at all.
 */
export class WorkShares implements Hashable {
  readonly #percent = new Uint8Array(WORK_KINDS.length);
  readonly #remainder = new Int32Array(WORK_KINDS.length);
  #version = 0;

  constructor(shares: ShareTable) {
    this.set(shares);
    this.#version = 0;
  }

  /** Grows with every change. */
  get version(): number {
    return this.#version;
  }

  /** Kind `k`'s share (its index in `WORK_KINDS`), in percent. */
  at(k: number): number {
    return this.#percent[k] ?? 0;
  }

  of(kind: WorkKind): number {
    return this.at(WORK_KINDS.indexOf(kind));
  }

  equals(shares: ShareTable): boolean {
    for (let k = 0; k < WORK_KINDS.length; k++) {
      const kind = WORK_KINDS[k];
      if (kind === undefined || shares[kind] !== this.at(k)) return false;
    }
    return true;
  }

  set(shares: ShareTable): void {
    if (!isShareTable(shares)) {
      throw new RangeError('Work shares must be whole percent for every kind, together 100');
    }
    for (let k = 0; k < WORK_KINDS.length; k++) {
      const kind = WORK_KINDS[k];
      if (kind !== undefined) this.#percent[k] = shares[kind];
    }
    this.#version++;
  }

  /**
   * Splits `cap` workers by the shares into whole quotas, written to `out` by kind: each gets
   * the whole part of its share, and the workers left over go to the largest remainders (the
   * earlier kind on a tie). A kind at 0% gets none. In integers, so it is exact.
   */
  quotas(cap: number, out: Int32Array): void {
    const n = WORK_KINDS.length;
    let given = 0;
    for (let k = 0; k < n; k++) {
      const exact = cap * this.at(k);
      out[k] = Math.floor(exact / SHARE_TOTAL);
      this.#remainder[k] = exact % SHARE_TOTAL;
      given += out[k] ?? 0;
    }
    for (let left = cap - given; left > 0; left--) {
      let best = -1;
      for (let k = 0; k < n; k++) {
        const r = this.#remainder[k] ?? -1;
        if (r > 0 && (best < 0 || r > (this.#remainder[best] ?? -1))) best = k;
      }
      if (best < 0) break;
      out[best] = (out[best] ?? 0) + 1;
      this.#remainder[best] = -1;
    }
  }

  data(): ShareTable {
    const table: Record<string, number> = {};
    for (let k = 0; k < WORK_KINDS.length; k++) {
      const kind = WORK_KINDS[k];
      if (kind !== undefined) table[kind] = this.at(k);
    }
    return table as ShareTable;
  }

  hashInto(hasher: StateHasher): void {
    for (let k = 0; k < WORK_KINDS.length; k++) hasher.uint32(this.at(k));
  }
}
