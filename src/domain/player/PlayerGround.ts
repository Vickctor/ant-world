import type { NavGraph } from '../nav/NavGraph';
import { inFar, REGION_SURFACE, type RegionId } from '../world/Region';
import type { GroundObstacle } from '../world/SurfaceNav';

/** The obstacles this near (mm) are looked at; the list is drawn up anew after half as much. */
const NEAR_MM = 60;
/** The walkable cell the crowd's ways start from is looked for this far (cells). */
const CELL_SEARCH = 12;
const FAR_CELL_SEARCH = 3;
/** She stays this far inside the ground's edge (mm). */
const EDGE_MM = 8;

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

  constructor(parts: PlayerGroundParts) {
    this.#parts = parts;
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

  /** The cell she is by; −1 where there is none. */
  cellBy(frame: Float32Array): number {
    const [x = 0, , z = 0] = frame;
    const far = this.#farAt(frame);
    if (far) return far.cells.nearestWalkable(x, z, FAR_CELL_SEARCH);
    return this.#parts.surface.nearestWalkable(x, z, CELL_SEARCH);
  }

  /** Moves by (dx, dz) and out of what stands in the way, along its rim. */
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
    for (const o of this.#parts.obstacles) {
      if (Math.hypot(x - o.x, z - o.z) < o.radius + NEAR_MM) this.#near.push(o);
    }
  }
}

function clamp(value: number, most: number): number {
  return Math.min(most, Math.max(-most, value));
}
