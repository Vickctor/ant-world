import type { Hashable, StateHasher } from '../core/StateHasher';

export const MARK_KINDS = ['gather', 'avoid'] as const;
/**
 * The player's marks on the garden (docs/PLAN.md "A kolónia irányítása"): gather here (the
 * jobs there come first, scouts look there first) or avoid (no job there, and the ants walk
 * round it).
 */
export type MarkKind = (typeof MARK_KINDS)[number];

export function isMarkKind(value: unknown): value is MarkKind {
  return typeof value === 'string' && (MARK_KINDS as readonly string[]).includes(value);
}

/** One mark: a circle on the garden (mm). */
export interface MarkData {
  readonly id: number;
  readonly kind: MarkKind;
  readonly x: number;
  readonly z: number;
  readonly radiusMm: number;
}

export interface SavedMarks {
  /** The id the next mark gets; ids are never reused. */
  readonly nextId: number;
  readonly marks: readonly MarkData[];
}

/**
 * The garden's marks (M1-08, ADR-0026), in the order they were made. Asked on the tick path
 * whether a point lies in one (`covers`); allocates nothing there.
 */
export class MarkRegistry implements Hashable {
  readonly #marks: MarkData[] = [];
  #nextId: number;
  #version = 0;

  constructor(saved: SavedMarks | null) {
    this.#nextId = saved?.nextId ?? 1;
    for (const mark of saved?.marks ?? []) {
      if (!Number.isInteger(mark.id) || mark.id < 1 || mark.id >= this.#nextId) {
        throw new RangeError(`Mark id ${mark.id} is not below the next id ${this.#nextId}`);
      }
      if (this.byId(mark.id)) throw new RangeError(`Two marks with id ${mark.id}`);
      if (!(mark.radiusMm > 0)) throw new RangeError(`Mark ${mark.id} has no size`);
      this.#marks.push({ ...mark });
    }
  }

  get marks(): readonly MarkData[] {
    return this.#marks;
  }

  get nextId(): number {
    return this.#nextId;
  }

  /** Grows with every change, so the view and the ants' ways follow. */
  get version(): number {
    return this.#version;
  }

  byId(id: number): MarkData | null {
    for (const mark of this.#marks) if (mark.id === id) return mark;
    return null;
  }

  add(kind: MarkKind, x: number, z: number, radiusMm: number): MarkData {
    const mark = { id: this.#nextId++, kind, x, z, radiusMm };
    this.#marks.push(mark);
    this.#version++;
    return mark;
  }

  /** Takes a mark away; false when there was none with that id. */
  remove(id: number): boolean {
    const at = this.#marks.findIndex((mark) => mark.id === id);
    if (at < 0) return false;
    this.#marks.splice(at, 1);
    this.#version++;
    return true;
  }

  /** Whether (x, z) lies inside a mark of `kind`. */
  covers(kind: MarkKind, x: number, z: number): boolean {
    for (const mark of this.#marks) {
      if (mark.kind !== kind) continue;
      const dx = x - mark.x;
      const dz = z - mark.z;
      if (dx * dx + dz * dz < mark.radiusMm * mark.radiusMm) return true;
    }
    return false;
  }

  /** How many marks of `kind` there are. */
  count(kind: MarkKind): number {
    let n = 0;
    for (const mark of this.#marks) if (mark.kind === kind) n++;
    return n;
  }

  /** The `n`th mark of `kind` (in the order they were made), or null. */
  nth(kind: MarkKind, n: number): MarkData | null {
    let k = 0;
    for (const mark of this.#marks) {
      if (mark.kind !== kind) continue;
      if (k === n) return mark;
      k++;
    }
    return null;
  }

  save(): SavedMarks {
    return { nextId: this.#nextId, marks: this.#marks.map((mark) => ({ ...mark })) };
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.#nextId).uint32(this.#marks.length);
    for (const mark of this.#marks) {
      hasher
        .uint32(mark.id)
        .uint32(mark.kind === 'avoid' ? 1 : 0)
        .float64(mark.x)
        .float64(mark.z)
        .float64(mark.radiusMm);
    }
  }
}
