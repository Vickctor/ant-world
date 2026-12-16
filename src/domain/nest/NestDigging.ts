import type { Hashable, StateHasher } from '../core/StateHasher';
import { CHAMBER_PURPOSES, type ChamberPurpose } from '../world/Zone';

/**
 * A place the player marked to be dug (M3-01): a rectangle on the nest slice's cut face, in
 * voxels of the nest grid (x across, y up), both corners inside. The ants dig it back from
 * the cut face as deep as a chamber reaches, so it stays in sight. A chamber (M3-02, with a
 * purpose) is the ellipse inside its rectangle, and becomes one of the nest's zones when dug.
 */
export interface DigMarkData {
  readonly id: number;
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  /** What the chamber is for; null for a plain rectangle (M3-01). */
  readonly purpose: ChamberPurpose | null;
}

/** Whether grid point (x, y) lies in `mark`: its rectangle, or a chamber's ellipse in it. */
export function inMark(mark: DigMarkData, x: number, y: number): boolean {
  if (x < mark.x0 || x > mark.x1 || y < mark.y0 || y > mark.y1) return false;
  if (mark.purpose === null) return true;
  const dx = (2 * x - mark.x0 - mark.x1) / (mark.x1 - mark.x0 + 1);
  const dy = (2 * y - mark.y0 - mark.y1) / (mark.y1 - mark.y0 + 1);
  return dx * dx + dy * dy <= 1;
}

/** The voxels of a mark's face: its rectangle, or a chamber's ellipse in it. */
export function markArea(mark: DigMarkData): number {
  let area = 0;
  for (let y = mark.y0; y <= mark.y1; y++) {
    for (let x = mark.x0; x <= mark.x1; x++) if (inMark(mark, x, y)) area++;
  }
  return area;
}

/** The digging as the save holds it (schema 25; chambers' purposes from schema 27). */
export interface SavedDigging {
  /** The id the next mark gets; ids are never reused. */
  readonly nextId: number;
  /** In the order they are dug. */
  readonly marks: readonly DigMarkData[];
  /** Voxels begun: their cell and the pellets already taken from them, by cell. */
  readonly begun: readonly (readonly [number, number])[];
  /** The soil carried out to the entrance, mm³: the mound's (M3-01b). */
  readonly moundMm3: number;
}

export const NO_DIGGING: SavedDigging = { nextId: 1, marks: [], begun: [], moundMm3: 0 };

/**
 * The colony's digging (M3-01): the player's marks in the order they are dug, the voxels the
 * diggers have begun (a 2 mm voxel is many pellets), and the soil carried out, which the mound
 * grows from. The voxels themselves change only through `VoxelGrid.set`.
 */
export class NestDigging implements Hashable {
  readonly #marks: DigMarkData[] = [];
  readonly #begun = new Map<number, number>();
  #nextId: number;
  #moundMm3: number;
  #version = 0;

  constructor(saved: SavedDigging) {
    this.#nextId = saved.nextId;
    for (const mark of saved.marks) {
      if (!Number.isInteger(mark.id) || mark.id < 1 || mark.id >= this.#nextId) {
        throw new RangeError(`Dig mark id ${mark.id} is not below the next id ${this.#nextId}`);
      }
      if (this.byId(mark.id)) throw new RangeError(`Two dig marks with id ${mark.id}`);
      if (mark.x1 < mark.x0 || mark.y1 < mark.y0) throw new RangeError('A dig mark is empty');
      this.#marks.push({ ...mark });
    }
    for (const [cell, pellets] of saved.begun) {
      if (!(pellets > 0)) throw new RangeError(`Voxel ${cell} is begun with no pellet taken`);
      this.#begun.set(cell, pellets);
    }
    if (!(saved.moundMm3 >= 0)) throw new RangeError('The mound has no negative soil');
    this.#moundMm3 = saved.moundMm3;
  }

  get marks(): readonly DigMarkData[] {
    return this.#marks;
  }

  get nextId(): number {
    return this.#nextId;
  }

  /** The mark dug now, or null. */
  get first(): DigMarkData | null {
    return this.#marks[0] ?? null;
  }

  /** Grows with every change of the marks, so the plan and the view follow. */
  get version(): number {
    return this.#version;
  }

  /** The soil carried out to the entrance so far (mm³). */
  get moundMm3(): number {
    return this.#moundMm3;
  }

  byId(id: number): DigMarkData | null {
    for (const mark of this.#marks) if (mark.id === id) return mark;
    return null;
  }

  add(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    purpose: ChamberPurpose | null = null,
  ): DigMarkData {
    const mark = { id: this.#nextId++, x0, y0, x1, y1, purpose };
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

  /** Pellets already taken from voxel `cell`. */
  taken(cell: number): number {
    return this.#begun.get(cell) ?? 0;
  }

  /**
   * One pellet more from voxel `cell`, of `perVoxel`; returns true when that was its last, and
   * the voxel is to be taken out of the grid.
   */
  takePellet(cell: number, perVoxel: number): boolean {
    const taken = this.taken(cell) + 1;
    if (taken >= perVoxel) {
      this.#begun.delete(cell);
      return true;
    }
    this.#begun.set(cell, taken);
    return false;
  }

  /** Forgets a begun voxel that is no longer soil. */
  forget(cell: number): void {
    this.#begun.delete(cell);
  }

  /** Soil carried out to the entrance (mm³). */
  deposit(mm3: number): void {
    if (mm3 > 0) this.#moundMm3 += mm3;
  }

  save(): SavedDigging {
    const begun = [...this.#begun.entries()].sort((a, b) => a[0] - b[0]);
    return {
      nextId: this.#nextId,
      marks: this.#marks.map((mark) => ({ ...mark })),
      begun,
      moundMm3: this.#moundMm3,
    };
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.#nextId).uint32(this.#marks.length);
    for (const m of this.#marks) {
      hasher.uint32(m.id).uint32(m.x0).uint32(m.y0).uint32(m.x1).uint32(m.y1);
      hasher.uint32(m.purpose === null ? 0 : CHAMBER_PURPOSES.indexOf(m.purpose) + 1);
    }
    const cells = [...this.#begun.keys()].sort((a, b) => a - b);
    hasher.uint32(cells.length);
    for (const cell of cells) hasher.uint32(cell).uint32(this.#begun.get(cell) ?? 0);
    hasher.float64(this.#moundMm3);
  }
}
