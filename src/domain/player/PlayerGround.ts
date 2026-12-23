import type { NavGraph } from '../nav/NavGraph';
import { inFar, REGION_SURFACE, type RegionId } from '../world/Region';
import type { GroundObstacle } from '../world/SurfaceNav';
import { Footing } from './Footing';
import type { SolidThings } from './SolidThings';

/** The obstacles this near (mm) are looked at; the list is drawn up anew after half as much. */
const NEAR_MM = 60;
/** The walkable cell the crowd's ways start from is looked for this far (cells). */
const CELL_SEARCH = 12;
const FAR_CELL_SEARCH = 3;
/** She stays this far inside the ground's edge (mm). */
const EDGE_MM = 8;
/** Steeper than this (mm up a mm) she climbs a thing's side straight up, not on. */
const STEEP = 1.6;
/** A rise she does not feel (mm). */
const LEVEL_MM = 1e-3;

/** A grid on the ground: the fine forest's, or the 20 m forest's coarse one. */
export interface GroundCells extends Pick<NavGraph, 'conform'> {
  nearestWalkable(x: number, z: number, radius: number): number;
}

export interface PlayerGroundParts {
  readonly surface: GroundCells;
  readonly halfMm: number;
  /** What she walks round, on the whole ground, without the plants she climbs. */
  readonly obstacles: readonly GroundObstacle[];
  readonly clearanceMm: number;
  /** What lies on the ground, for her to climb (M9-07); made when first asked for. */
  readonly things: () => SolidThings;
  /** The 20 m forest round the fine one (M9-04); null without. */
  readonly far: {
    readonly region: RegionId;
    readonly cells: GroundCells;
    readonly innerHalfMm: number;
    readonly halfMm: number;
  } | null;
}

/**
 * The ground under the player's ant (M9-02): the fine forest, and from M9-04 the 20 m one round it
 * as one, for she knows no cells. She slides along what stands in her way. Allocates nothing.
 */
export class PlayerGround {
  readonly #parts: PlayerGroundParts;
  readonly #near: GroundObstacle[] = [];
  readonly #most: number;
  #nearX = Number.NaN;
  #nearZ = Number.NaN;
  readonly #footing: Footing;
  readonly #probe = new Float32Array(6);

  constructor(parts: PlayerGroundParts) {
    this.#parts = parts;
    this.#footing = new Footing(parts.things);
    this.#most = (parts.far?.halfMm ?? parts.halfMm) - EDGE_MM;
  }

  /** Whether `region` is the ground: the fine forest's, or any grid of the 20 m one. */
  owns(region: number): boolean {
    return region === REGION_SURFACE || inFar(region, this.#parts.far?.region ?? -1);
  }

  /** The region she is in at `frame`'s place. */
  regionAt(frame: Float32Array): RegionId {
    return this.#farAt(frame)?.region ?? REGION_SURFACE;
  }

  /** Puts her on the ground at `frame`'s place, her up at `frame[3]`. */
  settle(frame: Float32Array): void {
    (this.#farAt(frame)?.cells ?? this.#parts.surface).conform(frame, 0, frame, 3);
  }

  /**
   * Walks by (dx, dz) from where she stands: over what lies in her way, up its steep sides and
   * down them again (M9-07), round what is too big or too thin to climb.
   */
  walk(frame: Float32Array, dx: number, dz: number): void {
    const mm = Math.hypot(dx, dz);
    const most = mm * STEEP + LEVEL_MM;
    const [x = 0, y = 0, z = 0] = frame;
    const here = this.#standAt(x, z);
    // Never under the bare ground; under a thing she climbs out of it.
    const stand = Math.max(y, this.#probe[1] ?? 0);
    this.slide(frame, dx, dz);
    let there = this.#standAt(frame[0] ?? 0, frame[2] ?? 0);
    if (mm > 0 && Math.abs(there - stand) <= most) {
      there = this.#shorten(frame, x, z, there, stand, mm);
    }
    const up = here > stand + most || there > stand + most;
    const down = there < stand - most;
    if (up || (down && stand > here + most)) {
      // At a thing's side: straight up or down it.
      frame[0] = x;
      frame[2] = z;
      there = up ? Math.min(Math.max(here, there), stand + mm) : Math.max(here, stand - mm);
    } else if (down) there = stand - mm;
    this.settle(frame);
    this.#footing.tilt(frame, frame[1] ?? 0);
    frame[1] = Math.max(frame[1] ?? 0, there);
  }

  /**
   * Uphill she comes as far along the slope from (x, z) as on the level; how high she is then.
   * At the rim of a side, where a shorter step would drop her back, she takes the whole one.
   */
  #shorten(
    frame: Float32Array,
    x: number,
    z: number,
    there: number,
    stand: number,
    mm: number,
  ): number {
    const share = 1 / Math.hypot(1, (there - stand) / mm);
    const nearX = x + ((frame[0] ?? 0) - x) * share;
    const nearZ = z + ((frame[2] ?? 0) - z) * share;
    const near = this.#standAt(nearX, nearZ);
    if (Math.abs(near - stand) > mm * STEEP + LEVEL_MM) return there;
    frame[0] = nearX;
    frame[2] = nearZ;
    return near;
  }

  /** How high she stands at (x, z), on the ground or on what lies on it. */
  #standAt(x: number, z: number): number {
    const probe = this.#probe;
    probe[0] = x;
    probe[2] = z;
    this.settle(probe);
    return Math.max(probe[1] ?? 0, this.#footing.heightAt(x, z));
  }

  /** The cell she is by; −1 where there is none. */
  cellBy(frame: Float32Array): number {
    const [x = 0, , z = 0] = frame;
    const far = this.#farAt(frame);
    if (far) return far.cells.nearestWalkable(x, z, FAR_CELL_SEARCH);
    return this.#parts.surface.nearestWalkable(x, z, CELL_SEARCH);
  }

  /** Moves by (dx, dz), level, and out of what stands in the way, along its rim. */
  slide(frame: Float32Array, dx: number, dz: number): void {
    let x = clamp((frame[0] ?? 0) + dx, this.#most);
    let z = clamp((frame[2] ?? 0) + dz, this.#most);
    this.#gather(x, z);
    let inside = 0;
    // Twice: out of one stone may be into its neighbour.
    for (let pass = 0; pass < 2; pass++) {
      inside = 0;
      for (const o of this.#near) {
        const reach = o.radius + this.#parts.clearanceMm;
        const ox = x - o.x;
        const oz = z - o.z;
        const gap = Math.hypot(ox, oz);
        if (gap >= reach) continue;
        inside++;
        const out = gap > 1e-6 ? reach / gap : 0;
        x = o.x + ox * out;
        z = o.z + oz * out;
      }
      if (inside === 0) break;
    }
    // Wedged between two of them: she stays where she was.
    if (inside > 1) return;
    frame[0] = x;
    frame[2] = z;
  }

  #farAt(frame: Float32Array): PlayerGroundParts['far'] {
    const { far } = this.#parts;
    const out = Math.max(Math.abs(frame[0] ?? 0), Math.abs(frame[2] ?? 0));
    return far && out >= far.innerHalfMm ? far : null;
  }

  /** Draws up what stands near (x, z), when she has come far enough since the last time. */
  #gather(x: number, z: number): void {
    if (Math.hypot(x - this.#nearX, z - this.#nearZ) < NEAR_MM / 2) return;
    this.#nearX = x;
    this.#nearZ = z;
    this.#near.length = 0;
    const { obstacles, things } = this.#parts;
    for (const list of [obstacles, things().stems]) {
      for (const o of list) {
        if (Math.hypot(x - o.x, z - o.z) < o.radius + NEAR_MM) this.#near.push(o);
      }
    }
  }
}

function clamp(value: number, most: number): number {
  return Math.min(most, Math.max(-most, value));
}
