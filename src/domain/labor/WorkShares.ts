import type { Hashable, StateHasher } from '../core/StateHasher';
import { countOut, fitCrew } from './fitCrew';
import { SHARE_INDEX, SHARE_KINDS, type ShareKind } from './WorkKind';

/** A whole number per kind: the ratio new workers follow, or the workers assigned (MS-01b). */
export type ShareTable = Readonly<Record<ShareKind, number>>;

/** More than any colony has; a saved or asked number above it is an error. */
const MAX_SHARE = 1_000_000;
const KINDS = SHARE_KINDS.length;

/** Whether `value` has a whole number from 0 up for every kind. */
export function isCrewTable(value: unknown): value is ShareTable {
  if (typeof value !== 'object' || value === null) return false;
  const table = value as Record<string, unknown>;
  if (Object.keys(table).length !== KINDS) return false;
  return SHARE_KINDS.every((kind) => {
    const share = table[kind];
    return Number.isInteger(share) && (share as number) >= 0 && (share as number) <= MAX_SHARE;
  });
}

/** Whether `value` is a ratio to split by: a whole table, not all 0. */
export function isShareTable(value: unknown): value is ShareTable {
  return isCrewTable(value) && SHARE_KINDS.some((kind) => value[kind] > 0);
}

/**
 * The player's split of the whole colony's workers (M1-08, ADR-0026; M2-07f, ADR-0046), in
 * whole workers since MS-01b (ADR-0062): how many are assigned to each work, the rest free,
 * resting as the reserve. Beside it the ratio the player last set, which new workers follow.
 *
 * A new game, and a save from before the workers were counted, has only the ratio; the first
 * `fit` counts the workers out by it. From then on the numbers change only by the player's
 * hand, and as workers hatch and die (`fitCrew`).
 */
export class WorkShares implements Hashable {
  readonly #ratio = new Int32Array(KINDS);
  readonly #crew = new Int32Array(KINDS);
  readonly #weights = new Int32Array(KINDS);
  readonly #remainder = new Int32Array(KINDS);
  readonly #scratch = new Int32Array(KINDS);
  #counted = false;
  #version = 0;
  /** The plants whose aphids may be eaten, in rising order. */
  #eating: number[];

  /** `eating`: the plants whose aphids the tenders may take home as protein (M10-05). */
  constructor(ratio: ShareTable, crew: ShareTable | null = null, eating: readonly number[] = []) {
    this.set(ratio);
    this.#eating = [...eating].sort((a, b) => a - b);
    if (crew) {
      if (!isCrewTable(crew)) throw new RangeError('Assigned workers must be whole numbers');
      read(crew, this.#crew);
      this.#counted = true;
    }
    this.#version = 0;
  }

  /** Grows with every change. */
  get version(): number {
    return this.#version;
  }

  /** The plants whose aphids may be eaten (M10-05, ADR-0136). */
  get eating(): readonly number[] {
    return this.#eating;
  }

  eatsAt(plant: number): boolean {
    return this.#eating.includes(plant);
  }

  /** The player lets plant `plant`'s aphids be eaten, or not; false when nothing changes. */
  setEating(plant: number, on: boolean): boolean {
    if (on === this.eatsAt(plant)) return false;
    const next = this.#eating.filter((one) => one !== plant);
    if (on) next.push(plant);
    this.#eating = next.sort((a, b) => a - b);
    this.#version++;
    return true;
  }

  /** A moved copy of `base` keeps to the player's aphid choice. */
  eatLike(base: WorkShares): this {
    this.#eating = base.#eating;
    return this;
  }

  /** Kind `k`'s workers (its index in `SHARE_KINDS`); its ratio while they are not counted. */
  at(k: number): number {
    return (this.#counted ? this.#crew[k] : this.#ratio[k]) ?? 0;
  }

  of(kind: ShareKind): number {
    return this.at(SHARE_INDEX[kind]);
  }

  /** Splits anew by `ratio`; the workers are counted out by it at the next `fit`. */
  set(ratio: ShareTable): void {
    if (!isShareTable(ratio)) {
      throw new RangeError('A split must give every kind a whole number, not all 0');
    }
    read(ratio, this.#ratio);
    this.#counted = false;
    this.#version++;
  }

  /** Brings the numbers to the colony's `workers`: newcomers by the ratio, losses `fitCrew`'s way. */
  fit(workers: number): void {
    const next = this.#scratch;
    this.quotas(workers, next);
    if (this.#counted && same(next, this.#crew)) return;
    this.#crew.set(next);
    this.#counted = true;
    this.#version++;
  }

  /**
   * Assigns `count` of the colony's `workers` to `kind`, from the free ones or back to them: no
   * other work changes. No more than there are free, `kept` of them staying so (in the squads, MS-05b). The split so made is the ratio new workers
   * follow. False when nothing changes.
   */
  assign(kind: ShareKind, count: number, workers: number, kept = 0): boolean {
    this.fit(workers);
    const crew = this.#crew;
    const k = SHARE_INDEX[kind];
    const now = crew[k] ?? 0;
    const free = crew[SHARE_INDEX.reserve] ?? 0;
    const next = Math.min(count, now + Math.max(0, free - kept));
    if (kind === 'reserve' || next === now) return false;
    crew[k] = next;
    crew[SHARE_INDEX.reserve] = free + now - next;
    this.#ratio.set(crew);
    this.#version++;
    return true;
  }

  /** How many of `cap` workers do each kind, written to `out`: as `fit` would count them. */
  quotas(cap: number, out: Int32Array): void {
    if (!this.#counted) {
      countOut(this.#ratio, cap, out, this.#weights, this.#remainder);
      return;
    }
    out.set(this.#crew);
    fitCrew(out, this.#ratio, cap);
  }

  /**
   * As `quotas`, with the diggers resting in the reserve (M3-01): with nothing marked to dig
   * they rest with it, and the other works keep their numbers.
   */
  quotasIdleDig(cap: number, out: Int32Array): void {
    this.quotas(cap, out);
    out[SHARE_INDEX.reserve] = (out[SHARE_INDEX.reserve] ?? 0) + (out[SHARE_INDEX.dig] ?? 0);
    out[SHARE_INDEX.dig] = 0;
  }

  /** The ratio new workers follow. */
  ratio(): ShareTable {
    return table(this.#ratio);
  }

  /** The workers assigned to each kind; null until they are first counted. */
  crew(): ShareTable | null {
    return this.#counted ? table(this.#crew) : null;
  }

  /** The workers of a colony of `workers` by kind, counted or not (for queries). */
  crewOf(workers: number): ShareTable {
    this.quotas(workers, this.#scratch);
    return table(this.#scratch);
  }

  hashInto(hasher: StateHasher): void {
    for (let k = 0; k < KINDS; k++) if (this.#hashes(k)) hasher.uint32(this.#ratio[k] ?? 0);
    hasher.uint32(this.#counted ? 1 : 0);
    for (let k = 0; k < KINDS; k++) {
      if (this.#hashes(k)) hasher.uint32(this.#counted ? (this.#crew[k] ?? 0) : 0);
    }
    // None, it hashes as before there was a choice.
    for (const plant of this.#eating) hasher.uint32(plant);
  }

  /** A colony without guards hashes as before there were any (MS-10). */
  #hashes(k: number): boolean {
    const guard = SHARE_INDEX.guard;
    return k !== guard || (this.#ratio[guard] ?? 0) + (this.#crew[guard] ?? 0) > 0;
  }
}

function read(from: ShareTable, into: Int32Array): void {
  for (let k = 0; k < KINDS; k++) {
    const kind = SHARE_KINDS[k];
    if (kind !== undefined) into[k] = from[kind];
  }
}

function table(values: Int32Array): ShareTable {
  const result: Record<string, number> = {};
  for (let k = 0; k < KINDS; k++) {
    const kind = SHARE_KINDS[k];
    if (kind !== undefined) result[kind] = values[k] ?? 0;
  }
  return result as ShareTable;
}

function same(a: Int32Array, b: Int32Array): boolean {
  for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) return false;
  return true;
}
