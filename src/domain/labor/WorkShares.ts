import type { Hashable, StateHasher } from '../core/StateHasher';
import { apportion } from './apportion';
import { SHARE_INDEX, SHARE_KINDS, type ShareKind } from './WorkKind';

/** The whole colony's workers, in percent. */
export const SHARE_TOTAL = 100;

/** How the player splits the colony's workers: whole percent per kind, together 100. */
export type ShareTable = Readonly<Record<ShareKind, number>>;

/** Whether `value` is a full share table: every kind, whole percent, together 100. */
export function isShareTable(value: unknown): value is ShareTable {
  if (typeof value !== 'object' || value === null) return false;
  const table = value as Record<string, unknown>;
  if (Object.keys(table).length !== SHARE_KINDS.length) return false;
  let sum = 0;
  for (const kind of SHARE_KINDS) {
    const share = table[kind];
    if (!Number.isInteger(share) || (share as number) < 0 || (share as number) > SHARE_TOTAL) {
      return false;
    }
    sum += share as number;
  }
  return sum === SHARE_TOTAL;
}

/**
 * The player's split of the whole colony's workers (M1-08, ADR-0026; M2-07f, ADR-0046): the
 * outside works, scouting, nursing and the reserve. `CrewPlan` turns it into how many do each;
 * a kind at 0% is not done at all.
 */
export class WorkShares implements Hashable {
  readonly #percent = new Uint8Array(SHARE_KINDS.length);
  readonly #remainder = new Int32Array(SHARE_KINDS.length);
  readonly #idle = new Int32Array(SHARE_KINDS.length);
  #version = 0;

  constructor(shares: ShareTable) {
    this.set(shares);
    this.#version = 0;
  }

  /** Grows with every change. */
  get version(): number {
    return this.#version;
  }

  /** The shares by their index in `SHARE_KINDS`, in percent. */
  get percent(): Readonly<Uint8Array> {
    return this.#percent;
  }

  /** Kind `k`'s share (its index in `SHARE_KINDS`), in percent. */
  at(k: number): number {
    return this.#percent[k] ?? 0;
  }

  of(kind: ShareKind): number {
    return this.at(SHARE_KINDS.indexOf(kind));
  }

  equals(shares: ShareTable): boolean {
    for (let k = 0; k < SHARE_KINDS.length; k++) {
      const kind = SHARE_KINDS[k];
      if (kind === undefined || shares[kind] !== this.at(k)) return false;
    }
    return true;
  }

  set(shares: ShareTable): void {
    if (!isShareTable(shares)) {
      throw new RangeError('Work shares must be whole percent for every kind, together 100');
    }
    for (let k = 0; k < SHARE_KINDS.length; k++) {
      const kind = SHARE_KINDS[k];
      if (kind !== undefined) this.#percent[k] = shares[kind];
    }
    this.#version++;
  }

  /**
   * Splits `cap` workers by the shares into whole quotas, written to `out` by kind (`apportion`:
   * the largest remainders, and at least one for a kind above 0% while another can spare one).
   */
  quotas(cap: number, out: Int32Array): void {
    apportion(cap, this.#percent, SHARE_KINDS.length, out, this.#remainder);
  }

  /**
   * As `quotas`, with the digging share resting in the reserve (M3-01): with nothing marked
   * to dig, the diggers rest with it, and the other works keep their quotas as without it.
   */
  quotasIdleDig(cap: number, out: Int32Array): void {
    const weights = this.#idle;
    weights.set(this.#percent);
    weights[SHARE_INDEX.reserve] =
      (weights[SHARE_INDEX.reserve] ?? 0) + (weights[SHARE_INDEX.dig] ?? 0);
    weights[SHARE_INDEX.dig] = 0;
    apportion(cap, weights, SHARE_KINDS.length, out, this.#remainder);
  }

  data(): ShareTable {
    const table: Record<string, number> = {};
    for (let k = 0; k < SHARE_KINDS.length; k++) {
      const kind = SHARE_KINDS[k];
      if (kind !== undefined) table[kind] = this.at(k);
    }
    return table as ShareTable;
  }

  hashInto(hasher: StateHasher): void {
    for (let k = 0; k < SHARE_KINDS.length; k++) hasher.uint32(this.at(k));
  }
}
