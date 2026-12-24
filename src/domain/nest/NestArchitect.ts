import type { RejectionCode } from '../sim/Command';
import { AIR, type SoilMaterialTable } from '../soil/SoilMaterial';
import { vaultHolds } from '../soil/StabilityRule';
import type { VoxelGridView } from '../soil/VoxelGrid';
import type { ChamberBox, NestZones } from '../world/NestZones';
import type { ChamberPurpose } from '../world/Zone';
import type { NestDigging } from './NestDigging';

/** The chambers the player marks (content/balance/labor.ts `dig.chambers`). */
export interface ChamberRules {
  /** Half width and half height by purpose (voxels). */
  readonly radii: Readonly<Record<ChamberPurpose, readonly [number, number]>>;
  /** The soil a chamber keeps from every hollow and every other mark (voxels). */
  readonly wallVoxels: number;
  readonly maxStoneShare: number;
  /** How far an arched roof carries beyond its soil's flat span (`StabilityRule`). */
  readonly vaultFactor: number;
  readonly maxZones: number;
}

/** The marks' limits shared with the plain rectangles (`dig.marks`). */
export interface ArchitectLimits {
  readonly maxMarks: number;
  /** Rows of soil left above every mark. */
  readonly roofVoxels: number;
  /** How far the chambers reach back from the cut face. */
  readonly depthVoxels: number;
}

/**
 * The nest architect (M3-02, ADR-0055): plans a chamber where the player clicked. Its size
 * comes from its purpose; the ellipse is centred on the click, dug back from the cut face, and
 * the way to it from the nearest hollow is left to `DigPlan`. It refuses a place, with the
 * reason, that lies outside the nest, under too thin a roof, too near a hollow or another
 * mark, in stone, or where the roof would not hold (`vaultHolds`). It does not move a refused
 * chamber elsewhere: the player picks again (the owner's decision).
 */
export class NestArchitect {
  readonly #grid: VoxelGridView;
  readonly #materials: SoilMaterialTable;
  readonly #rules: ChamberRules;
  readonly #limits: ArchitectLimits;
  readonly #reserved: ChamberBox | null;

  constructor(parts: {
    readonly grid: VoxelGridView;
    readonly materials: SoilMaterialTable;
    readonly rules: ChamberRules;
    readonly limits: ArchitectLimits;
    /** A place kept free for an upgrade's chamber (M3-02b). */
    readonly reserved?: ChamberBox | null;
  }) {
    this.#reserved = parts.reserved ?? null;
    this.#grid = parts.grid;
    this.#materials = parts.materials;
    this.#rules = parts.rules;
    this.#limits = parts.limits;
  }

  /** The chamber's rectangle for `purpose` centred on grid point (x, y). */
  box(purpose: ChamberPurpose, x: number, y: number): ChamberBox {
    const [rx, ry] = this.#rules.radii[purpose];
    return { x0: x - rx, y0: y - ry, x1: x + rx, y1: y + ry };
  }

  /** Why a chamber for `purpose` cannot go at (x, y), or null when it can. */
  check(
    digging: NestDigging,
    zones: NestZones,
    purpose: ChamberPurpose,
    x: number,
    y: number,
  ): RejectionCode | null {
    const box = this.box(purpose, x, y);
    const grid = this.#grid;
    if (box.x0 < 0 || box.x1 >= grid.sx || box.y0 < 0) return 'outside-nest';
    if (box.y1 + this.#limits.roofVoxels >= grid.sy) return 'too-shallow';
    if (digging.marks.length >= this.#limits.maxMarks) return 'too-many';
    if (zones.list.length + pendingChambers(digging) >= this.#rules.maxZones) return 'too-many';
    if (this.#nearMark(digging, box) || this.#nearHollow(box)) return 'too-close';
    if (this.#stoneShare(box) > this.#rules.maxStoneShare) return 'stony';
    const vault = { ...box, depthVoxels: this.#limits.depthVoxels };
    return vaultHolds(grid, this.#materials, vault, this.#rules.vaultFactor) ? null : 'unstable';
  }

  /**
   * Why a way out's shaft (`box`, M8-04) cannot be dug, its foot at `foot`: another mark too
   * near, or stone in it or on the way to it from the nearest hollow. It may open into a chamber.
   */
  checkShaft(
    digging: NestDigging,
    box: ChamberBox,
    foot: { readonly x: number; readonly y: number },
  ): RejectionCode | null {
    if (digging.marks.length >= this.#limits.maxMarks) return 'too-many';
    if (this.#nearMark(digging, box)) return 'too-close';
    for (let y = box.y0; y <= box.y1; y++) {
      for (let x = box.x0; x <= box.x1; x++) if (this.#stone(x, y)) return 'stony';
    }
    return this.#stoneOnWay(foot.x, foot.y) ? 'stony' : null;
  }

  /** Whether stone lies on the straight way to (x, y) from the nearest hollow. */
  #stoneOnWay(x: number, y: number): boolean {
    const grid = this.#grid;
    const face = grid.sz - 1;
    let [ax, ay] = [x, y];
    let best = Number.POSITIVE_INFINITY;
    for (let hy = 0; hy < grid.sy; hy++) {
      for (let hx = 0; hx < grid.sx; hx++) {
        const d = (hx - x) ** 2 + (hy - y) ** 2;
        if (d >= best || grid.materialAt(hx, hy, face) !== AIR) continue;
        [best, ax, ay] = [d, hx, hy];
      }
    }
    const steps = Math.ceil(Math.sqrt(best === Number.POSITIVE_INFINITY ? 0 : best)) * 2;
    for (let k = 0; k <= steps; k++) {
      const t = steps > 0 ? k / steps : 0;
      if (this.#stone(Math.round(ax + (x - ax) * t), Math.round(ay + (y - ay) * t))) return true;
    }
    return false;
  }

  /** Whether the cut face's voxel (x, y) is soil that cannot be dug. */
  #stone(x: number, y: number): boolean {
    const material = this.#grid.materialAt(x, y, this.#grid.sz - 1);
    return material !== AIR && !this.#materials.get(material).diggable;
  }

  /** Whether another mark lies within the wall of `box`. */
  #nearMark(digging: NestDigging, box: ChamberBox): boolean {
    const wall = this.#rules.wallVoxels;
    if (this.#reserved && !apart(this.#reserved, box, wall)) return true;
    for (const mark of digging.marks) if (!apart(mark, box, wall)) return true;
    return false;
  }

  /** Whether a hollow lies in the chamber's ellipse widened by its wall, back to its depth. */
  #nearHollow(box: ChamberBox): boolean {
    const grid = this.#grid;
    const wall = this.#rules.wallVoxels;
    const cx = (box.x0 + box.x1) / 2;
    const cy = (box.y0 + box.y1) / 2;
    const rx = (box.x1 - box.x0 + 1) / 2 + wall;
    const ry = (box.y1 - box.y0 + 1) / 2 + wall;
    const z0 = Math.max(0, grid.sz - this.#limits.depthVoxels);
    for (let y = Math.max(0, box.y0 - wall); y <= Math.min(grid.sy - 1, box.y1 + wall); y++) {
      for (let x = Math.max(0, box.x0 - wall); x <= Math.min(grid.sx - 1, box.x1 + wall); x++) {
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 > 1) continue;
        for (let z = z0; z < grid.sz; z++) if (grid.materialAt(x, y, z) === AIR) return true;
      }
    }
    return false;
  }

  /** The share of the chamber's ellipse at the cut face that cannot be dug (stone). */
  #stoneShare(box: ChamberBox): number {
    const grid = this.#grid;
    const face = grid.sz - 1;
    const cx = (box.x0 + box.x1) / 2;
    const cy = (box.y0 + box.y1) / 2;
    const rx = (box.x1 - box.x0 + 1) / 2;
    const ry = (box.y1 - box.y0 + 1) / 2;
    let cells = 0;
    let stone = 0;
    for (let y = box.y0; y <= box.y1; y++) {
      for (let x = box.x0; x <= box.x1; x++) {
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 > 1) continue;
        cells++;
        if (!this.#materials.get(grid.materialAt(x, y, face)).diggable) stone++;
      }
    }
    return cells > 0 ? stone / cells : 1;
  }
}

/** Whether at least `wall` voxels of soil lie between the two rectangles. */
function apart(a: ChamberBox, b: ChamberBox, wall: number): boolean {
  return a.x0 > b.x1 + wall || a.x1 < b.x0 - wall || a.y0 > b.y1 + wall || a.y1 < b.y0 - wall;
}

/** Chambers marked and not dug yet: each will be a zone. */
function pendingChambers(digging: NestDigging): number {
  let n = 0;
  for (const mark of digging.marks) if (mark.purpose !== null) n++;
  return n;
}
