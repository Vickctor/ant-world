import type { Hashable, StateHasher } from '../core/StateHasher';
import type { PortalSides, SubRegions, WayFrom } from '../nav/Pathfinder';
import type { BigForest } from './BigForest';
import type { CoarseForestNav } from './CoarseForestNav';
import { FineForestNav } from './FineForestNav';
import { forestObstacles } from './forestGround';
import type { RegionId } from './Region';
import type { GroundObstacle } from './SurfaceNav';

/** A fine region as the save holds it: the forest region it holds (−1: none), last used. */
export interface SavedFineSlot {
  readonly region: number;
  readonly usedMs: number;
}

/** How the fine regions are lent (content/balance/navigation.ts `fineForest`). */
export interface FineForestBalance {
  readonly slots: number;
  /** A region no ant is in or walks to is let go this long after the last one. */
  readonly idleMs: number;
}

/** A goal moved onto a fine region: the region id and its cell. */
export interface FineGoal {
  region: RegionId;
  cell: number;
}

/** Coarse cells along a region's side (a 50 cm region, 10 cm cells: 5). */
const MAX_RING = 32;
/** How far (fine cells) round a point a free fine cell is looked for. */
const SEARCH_CELLS = 3;

/** One side of a way, written in place (a way is used at once, then forgotten). */
interface MutableCell {
  region: RegionId;
  cell: number;
}

/**
 * The 20 m forest's fine grids where the ants are (M7-02c2c2, ADR-0101): a few graphs, lent to
 * the forest's regions an ant walks to (`refine`) and let go `idleMs` after the last ant left
 * (`sweep`). Each lent region is a region of the world, joined to the coarse grid at the
 * coarse cells round its edge, where a coarse cell's middle meets a fine cell's: an ant steps
 * from one grid onto the other without a jump. Which region each graph holds goes into the
 * save, because the ants on it do.
 */
export class FineForest implements SubRegions, Hashable {
  readonly parent: RegionId;
  readonly first: RegionId;
  readonly count: number;
  readonly slots: readonly FineForestNav[];
  readonly #forest: BigForest;
  readonly #coarse: CoarseForestNav;
  readonly #obstacles: readonly GroundObstacle[];
  readonly #idleMs: number;
  readonly #regionsPerSide: number;
  /** By forest region: the slot holding it, or −1. */
  readonly #slotOf: Int16Array;
  readonly #usedMs: Float64Array;
  /** Per slot: its ways, as coarse cell, fine cell and where they meet (mm). */
  readonly #ringCoarse: Int32Array;
  readonly #ringFine: Int32Array;
  readonly #ringX: Float32Array;
  readonly #ringZ: Float32Array;
  readonly #ringCount: Uint8Array;
  readonly #here: MutableCell = { region: 0, cell: 0 };
  readonly #there: MutableCell = { region: 0, cell: 0 };
  readonly #way: PortalSides = { here: this.#here, there: this.#there };
  #forget: (region: RegionId) => void = () => {};
  readonly #anchor = new Float32Array(6);

  constructor(
    forest: BigForest,
    coarse: { readonly region: RegionId; readonly nav: CoarseForestNav },
    first: RegionId,
    cellMm: number,
    clearanceMm: number,
    balance: FineForestBalance,
  ) {
    this.#forest = forest;
    this.#coarse = coarse.nav;
    this.parent = coarse.region;
    this.first = first;
    this.count = balance.slots;
    this.#idleMs = balance.idleMs;
    this.#obstacles = forestObstacles(forest);
    this.slots = Array.from(
      { length: this.count },
      () => new FineForestNav(forest, cellMm, clearanceMm),
    );
    this.#regionsPerSide = Math.round(forest.blueprint.sizeMm / forest.blueprint.regionMm);
    this.#slotOf = new Int16Array(this.#regionsPerSide ** 2).fill(-1);
    this.#usedMs = new Float64Array(this.count);
    this.#ringCoarse = new Int32Array(this.count * MAX_RING);
    this.#ringFine = new Int32Array(this.count * MAX_RING);
    this.#ringX = new Float32Array(this.count * MAX_RING);
    this.#ringZ = new Float32Array(this.count * MAX_RING);
    this.#ringCount = new Uint8Array(this.count);
  }

  /** What drops a region's distance fields when its graph is lent anew (the pathfinder's). */
  bind(forget: (region: RegionId) => void): void {
    this.#forget = forget;
  }

  /** Whether `region` is one of the lent ones. */
  holds(region: RegionId): boolean {
    return region >= this.first && region < this.first + this.count;
  }

  /**
   * Moves a goal at (x, z) on the coarse grid onto the fine grid of its forest region, lending
   * one if it has none; false (the goal stays coarse) when every graph is lent, or no way
   * from the coarse grid reaches the fine cell there.
   */
  refine(x: number, z: number, out: FineGoal): boolean {
    const region = this.#regionAt(x, z);
    if (region < 0) return false;
    let slot = this.#slotOf[region] ?? -1;
    if (slot < 0) slot = this.#lend(region);
    if (slot < 0) return false;
    const nav = this.slots[slot];
    const cell = nav ? nav.nearestWalkable(x, z, SEARCH_CELLS) : -1;
    if (!nav || cell < 0 || !this.#joined(slot, nav.componentOf(cell))) return false;
    out.region = this.first + slot;
    out.cell = cell;
    return true;
  }

  /**
   * Once per tick: keeps every region an ant is in or walks to (`regions`, `goals`: by ant)
   * and lets go of those idle for `idleMs`.
   */
  sweep(nowMs: number, regions: Uint8Array, goals: Uint8Array, ants: number): void {
    for (let i = 0; i < ants; i++) {
      this.#touch(regions[i] ?? 0, nowMs);
      this.#touch(goals[i] ?? 0, nowMs);
    }
    for (let slot = 0; slot < this.count; slot++) {
      const nav = this.slots[slot];
      if (!nav || nav.region < 0) continue;
      if (nowMs - (this.#usedMs[slot] ?? 0) >= this.#idleMs) this.#letGo(slot, nav);
    }
  }

  #touch(region: number, nowMs: number): void {
    if (this.holds(region)) this.#usedMs[region - this.first] = nowMs;
  }

  exit(sub: RegionId, cell: number, x: number, z: number): PortalSides {
    const slot = sub - this.first;
    const nav = this.slots[slot];
    const part = nav ? nav.componentOf(cell) : -1;
    const best = nav ? this.#nearestWay(slot, part, cell, x, z) : -1;
    if (nav && best >= 0) return this.#write(sub, best);
    // No way from here (it should not happen): out at once, onto the coarse cell beneath.
    this.#here.region = sub;
    this.#here.cell = cell;
    this.#there.region = this.parent;
    this.#there.cell = nav ? this.#coarseUnder(nav, cell) : 0;
    return this.#way;
  }

  entry(sub: RegionId, ant: WayFrom): PortalSides | null {
    const slot = sub - this.first;
    const nav = this.slots[slot];
    if (!nav) return null;
    const part = nav.componentOf(ant.goal);
    if (part < 0) return null;
    if (nav.holds(ant.x, ant.z)) {
      const under = nav.nearestWalkable(ant.x, ant.z, SEARCH_CELLS);
      if (under >= 0 && nav.componentOf(under) === part) {
        this.#here.region = this.parent;
        this.#here.cell = ant.cell;
        this.#there.region = sub;
        this.#there.cell = under;
        return this.#way;
      }
    }
    const best = this.#nearestEntry(slot, part, nav, ant);
    if (best < 0) return null;
    this.#write(sub, best);
    return this.#flip();
  }

  /** Of a slot's ways into part `part`, the shortest from the ant to its goal through it. */
  #nearestEntry(slot: number, part: number, nav: FineForestNav, ant: WayFrom): number {
    nav.anchor(ant.goal, this.#anchor, 0);
    return this.#shortest(slot, part, ant.x, ant.z, this.#anchor[0] ?? 0, this.#anchor[2] ?? 0);
  }

  /** Of a slot's ways from part `part`, the shortest from `cell` on towards (x, z). */
  #nearestWay(slot: number, part: number, cell: number, x: number, z: number): number {
    const nav = this.slots[slot];
    if (!nav) return -1;
    nav.anchor(cell, this.#anchor, 0);
    return this.#shortest(slot, part, this.#anchor[0] ?? 0, this.#anchor[2] ?? 0, x, z);
  }

  /** The slot's way of part `part` on the shortest line from (ax, az) to (bx, bz); −1: none. */
  #shortest(slot: number, part: number, ax: number, az: number, bx: number, bz: number): number {
    const nav = this.slots[slot];
    let best = -1;
    let shortest = Number.POSITIVE_INFINITY;
    const n = this.#ringCount[slot] ?? 0;
    for (let k = slot * MAX_RING; k < slot * MAX_RING + n; k++) {
      if (nav?.componentOf(this.#ringFine[k] ?? 0) !== part) continue;
      const rx = this.#ringX[k] ?? 0;
      const rz = this.#ringZ[k] ?? 0;
      const length = Math.hypot(rx - ax, rz - az) + Math.hypot(bx - rx, bz - rz);
      if (length < shortest) {
        shortest = length;
        best = k;
      }
    }
    return best;
  }

  /** Way `k` of `slot` as seen from the fine side. */
  #write(sub: RegionId, k: number): PortalSides {
    this.#here.region = sub;
    this.#here.cell = this.#ringFine[k] ?? 0;
    this.#there.region = this.parent;
    this.#there.cell = this.#ringCoarse[k] ?? 0;
    return this.#way;
  }

  /** The way just written, seen from its other side. */
  #flip(): PortalSides {
    const { region, cell } = this.#here;
    this.#here.region = this.#there.region;
    this.#here.cell = this.#there.cell;
    this.#there.region = region;
    this.#there.cell = cell;
    return this.#way;
  }

  /** Whether a way joins part `part` of `slot` to the coarse grid. */
  #joined(slot: number, part: number): boolean {
    return this.#shortest(slot, part, 0, 0, 0, 0) >= 0;
  }

  /**
   * Lends the first free graph to forest region `region`; −1 when none is free. It counts as
   * used at the next sweep, if an ant walks to it by then (unused, it goes at that sweep).
   */
  #lend(region: number): number {
    for (let slot = 0; slot < this.count; slot++) {
      if ((this.slots[slot]?.region ?? 0) < 0) {
        this.#load(slot, region);
        this.#usedMs[slot] = 0;
        return slot;
      }
    }
    return -1;
  }

  #load(slot: number, region: number): void {
    const nav = this.slots[slot];
    if (!nav) return;
    const regionMm = this.#forest.blueprint.regionMm;
    const x0 = (region % this.#regionsPerSide) * regionMm - this.#forest.halfMm;
    const z0 = Math.floor(region / this.#regionsPerSide) * regionMm - this.#forest.halfMm;
    nav.load(region, x0, z0, this.#obstacles);
    this.#slotOf[region] = slot;
    this.#ring(slot, nav, x0, z0, regionMm);
    this.#forget(this.first + slot);
  }

  /** The ways round a slot's edge: each free coarse cell there whose middle is a free fine cell. */
  #ring(slot: number, nav: FineForestNav, x0: number, z0: number, regionMm: number): void {
    const coarseMm = this.#coarse.cellMm;
    const cells = Math.round(regionMm / coarseMm);
    let n = 0;
    for (let j = 0; j < cells; j++) {
      for (let i = 0; i < cells; i++) {
        if (i > 0 && j > 0 && i < cells - 1 && j < cells - 1) continue;
        const x = x0 + (i + 0.5) * coarseMm;
        const z = z0 + (j + 0.5) * coarseMm;
        const coarse = this.#coarse.cellAt(x, z);
        const fine = nav.nearestWalkable(x, z, 1);
        if (!this.#coarse.isWalkable(coarse) || fine < 0 || n >= MAX_RING) continue;
        const k = slot * MAX_RING + n++;
        this.#ringCoarse[k] = coarse;
        this.#ringFine[k] = fine;
        this.#ringX[k] = x;
        this.#ringZ[k] = z;
      }
    }
    this.#ringCount[slot] = n;
  }

  #letGo(slot: number, nav: FineForestNav): void {
    this.#slotOf[nav.region] = -1;
    nav.unload();
    this.#ringCount[slot] = 0;
    this.#forget(this.first + slot);
  }

  #coarseUnder(nav: FineForestNav, cell: number): number {
    nav.anchor(cell, this.#anchor, 0);
    const x = this.#anchor[0] ?? 0;
    const z = this.#anchor[2] ?? 0;
    const under = this.#coarse.cellAt(x, z);
    return this.#coarse.isWalkable(under) ? under : this.#coarse.nearestWalkable(x, z, 2);
  }

  #regionAt(x: number, z: number): number {
    const { regionMm } = this.#forest.blueprint;
    const half = this.#forest.halfMm;
    const col = Math.floor((x + half) / regionMm);
    const row = Math.floor((z + half) / regionMm);
    const side = this.#regionsPerSide;
    if (col < 0 || row < 0 || col >= side || row >= side) return -1;
    return this.#forest.isOuter(x, z) ? col + row * side : -1;
  }

  save(): SavedFineSlot[] {
    return this.slots.map((nav, slot) => ({
      region: nav.region,
      usedMs: nav.region >= 0 ? (this.#usedMs[slot] ?? 0) : 0,
    }));
  }

  /** Lends the graphs as the save had them, before the ants on them are put back. */
  restore(saved: readonly SavedFineSlot[]): void {
    saved.forEach((entry, slot) => {
      const nav = this.slots[slot];
      if (!nav || entry.region < 0 || entry.region >= this.#slotOf.length) return;
      if ((this.#slotOf[entry.region] ?? -1) >= 0) return;
      this.#load(slot, entry.region);
      this.#usedMs[slot] = entry.usedMs;
    });
  }

  hashInto(hasher: StateHasher): void {
    this.slots.forEach((nav, slot) => {
      hasher.uint32(nav.region + 1).float64(nav.region >= 0 ? (this.#usedMs[slot] ?? 0) : 0);
    });
  }
}
