import type { EventSink } from '../core/DomainEvent';
import type { DigSite } from '../labor/brain/Digging';
import type { SoilMaterialTable } from '../soil/SoilMaterial';
import { AIR } from '../soil/SoilMaterial';
import type { VoxelGrid } from '../soil/VoxelGrid';
import type { NestZones } from '../world/NestZones';
import { type DigMarkData, inMark, markArea, type NestDigging } from './NestDigging';
import { isDoorMark, type NestDoors } from './NestDoors';

/** The nest's walkable hollows (`NavSpace`), where the diggers stand. */
export interface DigFloor {
  isWalkable(cell: number): boolean;
  nearestWalkable(x: number, y: number, z: number, radius: number): number;
}

/** How deep the dug places reach back from the cut face (voxels; content/blueprints). */
export interface DigShape {
  /** A marked place, back from the cut face. */
  readonly chamberDepthVoxels: number;
  /** The way to it from the nearest hollow. */
  readonly tunnelDepthVoxels: number;
  /** The way's half width across the cut face. */
  readonly tunnelRadiusVoxels: number;
}

/** How a mark's digging stands (M3-02b). */
export interface DigStanding {
  /** Its soil voxels still there, and all of them at the start. */
  left: number;
  total: number;
  /** Voxels from the nearest hollow on the cut face to its rectangle; 0 once it is open. */
  gap: number;
}

/** Face neighbours, as (dx, dy, dz). */
const FACES = [1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1] as const;

/**
 * What to dig next for the first of the player's marks (M3-01, docs/ARCHITECTURE.md "Ásás és
 * földkupac"): the mark's soil back from the cut face, and while it touches no hollow yet,
 * a way to it from the nearest hollow on the cut face. The front is that soil next to a
 * hollow: the diggers stand in the hollow and dig it, so the nest grows from what is there,
 * and every hollow keeps touching the cut face, where the player sees it. Stones are left.
 *
 * Worked out again only when the voxels or the marks change; asked on the tick path, it
 * allocates nothing.
 */
export class DigPlan implements DigSite {
  readonly #grid: VoxelGrid;
  readonly #materials: SoilMaterialTable;
  readonly #digging: NestDigging;
  readonly #shape: DigShape;
  readonly #floor: DigFloor;
  readonly #zones: NestZones | null;
  readonly #doors: NestDoors | null;
  #front = new Int32Array(64);
  #frontCount = 0;
  #left = 0;
  #gridVersion = -1;
  #marksVersion = -1;
  /** The hollow on the cut face `#nearestHollow` found last. */
  #hollowX = -1;
  #hollowY = -1;
  readonly #standing: DigStanding = { left: 0, total: 0, gap: 0 };
  #standingOf = -1;
  #standingAt = -1;

  constructor(parts: {
    readonly grid: VoxelGrid;
    readonly materials: SoilMaterialTable;
    readonly digging: NestDigging;
    readonly shape: DigShape;
    readonly floor: DigFloor;
    /** Where a dug chamber becomes a zone (M3-02); null where there are none (tests). */
    readonly zones?: NestZones | null;
    /** Where a second way out opens (M8-04); null where there are none (tests). */
    readonly doors?: NestDoors | null;
  }) {
    this.#doors = parts.doors ?? null;
    this.#zones = parts.zones ?? null;
    const { grid, materials, digging, shape } = parts;
    this.#floor = parts.floor;
    this.#grid = grid;
    this.#materials = materials;
    this.#digging = digging;
    this.#shape = shape;
  }

  /** Voxels at the front now, best first. */
  get frontCount(): number {
    this.#update();
    return this.#frontCount;
  }

  /** The `k`th voxel of the front (its cell), best first. */
  front(k: number): number {
    this.#update();
    return this.#front[k] ?? -1;
  }

  /** Soil voxels the first mark still holds (its way not counted). */
  get left(): number {
    this.#update();
    return this.#left;
  }

  /**
   * Takes the marks dug out away, in order, so the next one is dug; returns how many went.
   * A mark whose soil is all gone (or all stone) is done; a chamber's becomes a zone. Each one
   * is told to `events` (M3-03: the absence's summary names the chambers).
   */
  retireDone(events: EventSink | null = null): number {
    let done = 0;
    for (let mark = this.#digging.first; mark; mark = this.#digging.first) {
      this.#update();
      if (this.#left > 0) break;
      this.#digging.remove(mark.id);
      done++;
      if (isDoorMark(mark, this.#grid.sy)) {
        const x = (mark.x0 + mark.x1) / 2;
        this.#doors?.open(x);
        events?.emit({ type: 'EntranceDug', x, y: (mark.y0 + mark.y1) / 2 });
        continue;
      }
      if (mark.purpose !== null) this.#zones?.addChamber(mark.purpose, mark);
      events?.emit({
        type: 'DigMarkDone',
        purpose: mark.purpose,
        x: (mark.x0 + mark.x1) / 2,
        y: (mark.y0 + mark.y1) / 2,
      });
    }
    return done;
  }

  /** Whether voxel `cell` is soil the diggers may take. */
  diggable(cell: number): boolean {
    const material = this.#grid.material(cell);
    return material !== AIR && this.#materials.get(material).diggable;
  }

  /** How `mark`'s digging stands, in a reused object; worked out again when the nest changes. */
  standing(mark: DigMarkData): DigStanding {
    const out = this.#standing;
    if (this.#standingOf === mark.id && this.#standingAt === this.#grid.version) return out;
    this.#standingOf = mark.id;
    this.#standingAt = this.#grid.version;
    out.left = this.leftIn(mark);
    out.total = markArea(mark) * this.#shape.chamberDepthVoxels;
    out.gap = Math.sqrt(this.#nearestHollow(mark));
    return out;
  }

  /** The voxels of `mark` still to dig, over the chambers' depth (for the list of marks). */
  leftIn(mark: DigMarkData): number {
    const grid = this.#grid;
    let left = 0;
    for (let z = grid.sz - this.#shape.chamberDepthVoxels; z < grid.sz; z++) {
      for (let y = mark.y0; y <= mark.y1; y++) {
        for (let x = mark.x0; x <= mark.x1; x++) {
          if (!inMark(mark, x, y) || !grid.contains(x, y, z)) continue;
          if (this.diggable(grid.index(x, y, z))) left++;
        }
      }
    }
    return left;
  }

  /** The walkable hollow next to voxel `cell` a digger stands in; else the nearest one, or −1. */
  stand(cell: number): number {
    const grid = this.#grid;
    const { sx, sy } = grid;
    const x = cell % sx;
    const y = Math.floor(cell / sx) % sy;
    const z = Math.floor(cell / (sx * sy));
    for (let k = 0; k < FACES.length; k += 3) {
      const nx = x + (FACES[k] ?? 0);
      const ny = y + (FACES[k + 1] ?? 0);
      const nz = z + (FACES[k + 2] ?? 0);
      if (!grid.contains(nx, ny, nz)) continue;
      const next = grid.index(nx, ny, nz);
      if (this.#floor.isWalkable(next)) return next;
    }
    return this.#floor.nearestWalkable(x, y, z, 2);
  }

  #update(): void {
    const grid = this.#grid;
    if (grid.version === this.#gridVersion && this.#digging.version === this.#marksVersion) return;
    this.#gridVersion = grid.version;
    this.#marksVersion = this.#digging.version;
    this.#frontCount = 0;
    this.#left = 0;
    const mark = this.#digging.first;
    if (!mark) return;
    const touches = this.#scanMark(mark);
    // A mark dug out needs no way to it any more (it is taken off at the next plan).
    if (!touches && this.#left > 0) this.#scanWay(mark);
    this.#sortFront(mark);
  }

  /** The mark's soil: counts what is left, puts its front in; whether it touches a hollow. */
  #scanMark(mark: DigMarkData): boolean {
    const { sz } = this.#grid;
    let touches = false;
    for (let z = sz - this.#shape.chamberDepthVoxels; z < sz; z++) {
      for (let y = mark.y0; y <= mark.y1; y++) {
        for (let x = mark.x0; x <= mark.x1; x++) {
          if (inMark(mark, x, y) && this.#scanVoxel(x, y, z)) touches = true;
        }
      }
    }
    return touches;
  }

  /** One voxel of the mark: counted when soil, put in the front by a hollow (then true). */
  #scanVoxel(x: number, y: number, z: number): boolean {
    const cell = this.#grid.index(x, y, z);
    if (!this.diggable(cell)) return false;
    this.#left++;
    if (!this.#nextToHollow(x, y, z)) return false;
    this.#push(cell);
    return true;
  }

  /** The way from the nearest hollow on the cut face to the mark: its soil next to a hollow. */
  #scanWay(mark: DigMarkData): void {
    this.#nearestHollow(mark);
    const ax = this.#hollowX;
    const ay = this.#hollowY;
    if (ax < 0) return;
    const px = Math.min(Math.max(ax, mark.x0), mark.x1);
    const py = Math.min(Math.max(ay, mark.y0), this.#wayTop(mark));
    this.#scanBand(ax, ay, px, py);
  }

  /** The highest row the way may come to `mark` at: a way out's shaft at its foot (M8-04). */
  #wayTop(mark: DigMarkData): number {
    return isDoorMark(mark, this.#grid.sy) ? mark.y0 : mark.y1;
  }

  /** Finds the hollow on the cut face nearest to the mark; returns its squared distance. */
  #nearestHollow(mark: DigMarkData): number {
    const grid = this.#grid;
    const { sx, sy, sz } = grid;
    const face = sz - 1;
    let ax = -1;
    let ay = -1;
    let best = Number.POSITIVE_INFINITY;
    const top = this.#wayTop(mark);
    for (let y = 0; y < sy; y++) {
      for (let x = 0; x < sx; x++) {
        if (grid.material(grid.index(x, y, face)) !== AIR) continue;
        const d = gapSquared(mark, top, x, y);
        if (d < best) {
          best = d;
          ax = x;
          ay = y;
        }
      }
    }
    this.#hollowX = ax;
    this.#hollowY = ay;
    return best;
  }

  /** Puts in the soil next to a hollow within the way's width of the segment a → p. */
  #scanBand(ax: number, ay: number, px: number, py: number): void {
    const grid = this.#grid;
    const { sz } = grid;
    const r = this.#shape.tunnelRadiusVoxels;
    const reach = Math.ceil(r);
    const x0 = Math.max(0, Math.min(ax, px) - reach);
    const x1 = Math.min(grid.sx - 1, Math.max(ax, px) + reach);
    const y0 = Math.max(0, Math.min(ay, py) - reach);
    const y1 = Math.min(grid.sy - 1, Math.max(ay, py) + reach);
    for (let z = sz - this.#shape.tunnelDepthVoxels; z < sz; z++) {
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          if (segmentGapSquared(x, y, ax, ay, px, py) > r * r) continue;
          const cell = grid.index(x, y, z);
          if (this.diggable(cell) && this.#nextToHollow(x, y, z)) this.#push(cell);
        }
      }
    }
  }

  #nextToHollow(x: number, y: number, z: number): boolean {
    const grid = this.#grid;
    for (let k = 0; k < FACES.length; k += 3) {
      const nx = x + (FACES[k] ?? 0);
      const ny = y + (FACES[k + 1] ?? 0);
      const nz = z + (FACES[k + 2] ?? 0);
      if (grid.contains(nx, ny, nz) && grid.materialAt(nx, ny, nz) === AIR) return true;
    }
    return false;
  }

  #push(cell: number): void {
    if (this.#frontCount === this.#front.length) {
      const grown = new Int32Array(this.#front.length * 2);
      grown.set(this.#front);
      this.#front = grown;
    }
    this.#front[this.#frontCount++] = cell;
  }

  /** Best first: nearer the cut face, then nearer the mark's middle, then by cell. */
  #sortFront(mark: DigMarkData): void {
    const grid = this.#grid;
    const cx = (mark.x0 + mark.x1) / 2;
    const cy = (mark.y0 + mark.y1) / 2;
    const { sx, sy, sz } = grid;
    const key = (cell: number): number => {
      const x = cell % sx;
      const y = Math.floor(cell / sx) % sy;
      const z = Math.floor(cell / (sx * sy));
      return (sz - 1 - z) * 1e9 + ((x - cx) ** 2 + (y - cy) ** 2) * 1e3;
    };
    const front = Array.from(this.#front.subarray(0, this.#frontCount));
    front.sort((a, b) => key(a) - key(b) || a - b);
    this.#front.set(front);
  }
}

/** Squared distance from (x, y) to the mark's rectangle, up to its row `top`. */
function gapSquared(mark: DigMarkData, top: number, x: number, y: number): number {
  const dx = x < mark.x0 ? mark.x0 - x : x > mark.x1 ? x - mark.x1 : 0;
  const dy = y < mark.y0 ? mark.y0 - y : y > top ? y - top : 0;
  return dx * dx + dy * dy;
}

/** Squared distance from (x, y) to the segment a → p. */
function segmentGapSquared(x: number, y: number, ax: number, ay: number, px: number, py: number) {
  const ux = px - ax;
  const uy = py - ay;
  const length = ux * ux + uy * uy;
  const t = length > 0 ? Math.min(1, Math.max(0, ((x - ax) * ux + (y - ay) * uy) / length)) : 0;
  const dx = x - (ax + ux * t);
  const dy = y - (ay + uy * t);
  return dx * dx + dy * dy;
}
