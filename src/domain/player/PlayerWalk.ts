import type { NavGraph } from '../nav/NavGraph';
import type { PlantNav } from '../world/PlantNav';
import { REGION_NEST, REGION_PLANT, REGION_SURFACE } from '../world/Region';
import type { GroundObstacle, SurfaceNav } from '../world/SurfaceNav';
import type { NestWalk } from './NestWalk';

/** The obstacles this near (mm) are looked at; the list is drawn up anew after half as much. */
const NEAR_MM = 60;
/** The walkable cell the crowd's ways start from is looked for this far (cells). */
const CELL_SEARCH = 12;
/** She stays this far inside the ground's edge (mm). */
const EDGE_MM = 8;
/** Less than this share of a step along a plant: she cannot go on there. */
const STUCK_SHARE = 0.3;

/** A stalk's foot, where she climbs onto it from the ground (mm). */
interface StalkFoot {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
}

export interface PlayerWalkParts {
  readonly surface: Pick<SurfaceNav, 'conform' | 'nearestWalkable'>;
  readonly halfMm: number;
  /** What she walks round on the ground, without the plants she climbs. */
  readonly obstacles: readonly GroundObstacle[];
  readonly plants: readonly PlantNav[];
  /** The nest under the entrance (M9-03), and how near its middle she goes in (mm). */
  readonly nest: NestWalk;
  readonly entrance: { readonly x: number; readonly z: number; readonly radiusMm: number };
  readonly clearanceMm: number;
  readonly climbMm: number;
  readonly stepOffMm: number;
}

/**
 * The free walk of the player's ant (M9-02): any way she likes over the ground, sliding along the
 * stones, up and down the stalks, and through the entrance into the nest (M9-03). The crowd walks from cell to
 * cell; she only tells which cell she is by, so that they and she can meet. Allocates nothing.
 */
export class PlayerWalk {
  readonly #parts: PlayerWalkParts;
  readonly #feet: readonly StalkFoot[];
  readonly #near: GroundObstacle[] = [];
  #nearX = Number.NaN;
  #nearZ = Number.NaN;
  readonly #probe = new Float32Array(6);
  /** The entrance is plugged (MS-07): nobody goes in or out. */
  shut = false;

  constructor(parts: PlayerWalkParts) {
    this.#parts = parts;
    this.#feet = parts.plants.map(stalkFoot);
  }

  /**
   * Walks `mm` along the unit `dir` in `region`, from the position at `frame[0]` with the up at
   * `frame[3]`, and writes both; returns the region she is in then.
   */
  step(region: number, frame: Float32Array, dir: Float32Array, mm: number): number {
    if (region === REGION_NEST) return this.#inNest(frame, dir, mm);
    if (region >= REGION_PLANT) return this.#onPlant(region, frame, dir, mm);
    return this.#onGround(frame, dir, mm);
  }

  /** The cell of `region` she is by; −1 where there is none. */
  cellBy(region: number, frame: Float32Array): number {
    const [x = 0, , z = 0] = frame;
    if (region === REGION_SURFACE) return this.#parts.surface.nearestWalkable(x, z, CELL_SEARCH);
    if (region === REGION_NEST) return this.#parts.nest.cellBy(frame);
    const nav = this.#parts.plants[region - REGION_PLANT];
    return nav ? nearestCell(nav, frame, this.#probe) : -1;
  }

  /** Whether she can be walked in `region`. */
  knows(region: number): boolean {
    if (region === REGION_SURFACE || region === REGION_NEST) return true;
    return this.#parts.plants[region - REGION_PLANT] !== undefined;
  }

  #onGround(frame: Float32Array, dir: Float32Array, mm: number): number {
    const flat = Math.hypot(dir[0] ?? 0, dir[2] ?? 0) || 1;
    const dx = (dir[0] ?? 0) / flat;
    const dz = (dir[2] ?? 0) / flat;
    if (mm > 0) {
      const plant = this.#climbed(frame, dx, dz);
      if (plant >= 0) return REGION_PLANT + plant;
      if (this.#wentIn(frame, dx, dz)) return REGION_NEST;
      this.#slide(frame, dx * mm, dz * mm);
    }
    this.#parts.surface.conform(frame, 0, frame, 3);
    return REGION_SURFACE;
  }

  /** Walking at the entrance's middle, close to it, she goes down the shaft. */
  #wentIn(frame: Float32Array, dx: number, dz: number): boolean {
    const { entrance, nest } = this.#parts;
    if (this.shut) return false;
    const ox = (frame[0] ?? 0) - entrance.x;
    const oz = (frame[2] ?? 0) - entrance.z;
    const away = Math.hypot(ox, oz);
    if (away > entrance.radiusMm || ox * dx + oz * dz >= 0) return false;
    nest.enter(frame, ox / (away || 1), oz / (away || 1));
    return true;
  }

  /** In the nest; out of the shaft she stands by the entrance, on the side she climbed up. */
  #inNest(frame: Float32Array, dir: Float32Array, mm: number): number {
    const { entrance, nest, surface } = this.#parts;
    nest.step(frame, dir, mm, this.shut);
    if (this.shut || !nest.isOut(frame, dir, mm)) return REGION_NEST;
    // Over the lip she heads away from the hole: against her wall's up, or as she goes already.
    const over = (frame[4] ?? 0) > 0.5;
    const ux = over ? (dir[0] ?? 0) : -(frame[3] ?? 0);
    const uz = over ? (dir[2] ?? 0) : -(frame[5] ?? 0);
    const length = Math.hypot(ux, uz) || 1;
    const out = entrance.radiusMm + this.#parts.climbMm;
    frame[0] = entrance.x + (ux / length) * out;
    frame[2] = entrance.z + (uz / length) * out;
    surface.conform(frame, 0, frame, 3);
    return REGION_SURFACE;
  }

  /** The plant whose stalk she walks at and is close enough to climb, with her on it; or −1. */
  #climbed(frame: Float32Array, dx: number, dz: number): number {
    const [x = 0, , z = 0] = frame;
    for (let k = 0; k < this.#feet.length; k++) {
      const foot = this.#feet[k];
      if (!foot) continue;
      const ox = x - foot.x;
      const oz = z - foot.z;
      const gap = Math.hypot(ox, oz);
      if (gap > foot.radius + this.#parts.climbMm || ox * dx + oz * dz >= 0) continue;
      frame[1] = foot.y + this.#parts.climbMm;
      this.#parts.plants[k]?.conform(frame, 0, frame, 3);
      return k;
    }
    return -1;
  }

  /** Moves by (dx, dz) and out of what stands in the way, along its rim. */
  #slide(frame: Float32Array, dx: number, dz: number): void {
    const [fromX = 0, , fromZ = 0] = frame;
    const most = this.#parts.halfMm - EDGE_MM;
    let x = clamp(fromX + dx, most);
    let z = clamp(fromZ + dz, most);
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

  #onPlant(region: number, frame: Float32Array, dir: Float32Array, mm: number): number {
    const nav = this.#parts.plants[region - REGION_PLANT];
    if (!nav) return region;
    const [x = 0, y = 0, z = 0] = frame;
    for (let k = 0; k < 3; k++) frame[k] = (frame[k] ?? 0) + (dir[k] ?? 0) * mm;
    nav.conform(frame, 0, frame, 3);
    const gone = Math.hypot((frame[0] ?? 0) - x, (frame[1] ?? 0) - y, (frame[2] ?? 0) - z);
    if (gone >= mm * STUCK_SHARE) return region;
    return this.#steppedOff(frame, dir, region) ? REGION_SURFACE : region;
  }

  /** She cannot go on along the plant: low enough, she steps down onto the ground. */
  #steppedOff(frame: Float32Array, dir: Float32Array, region: number): boolean {
    const probe = this.#probe;
    probe.set(frame.subarray(0, 6));
    const foot = this.#feet[region - REGION_PLANT];
    this.#parts.surface.conform(probe, 0, probe, 3);
    if ((frame[1] ?? 0) - (probe[1] ?? 0) > this.#parts.stepOffMm) return false;
    if (foot && Math.hypot((probe[0] ?? 0) - foot.x, (probe[2] ?? 0) - foot.z) < foot.radius * 2) {
      // Off the stalk: out along her back, clear of climbing it again.
      const out = foot.radius + this.#parts.climbMm;
      probe[0] = foot.x + (frame[3] ?? 0) * out;
      probe[2] = foot.z + (frame[5] ?? 0) * out;
    } else {
      probe[0] = (probe[0] ?? 0) + (dir[0] ?? 0);
      probe[2] = (probe[2] ?? 0) + (dir[2] ?? 0);
    }
    this.#parts.surface.conform(probe, 0, probe, 3);
    frame.set(probe);
    return true;
  }
}

/** Where the stalk of `nav`'s plant begins: between two points across it. */
function stalkFoot(nav: PlantNav): StalkFoot {
  const { stem } = nav;
  const a = new Float32Array(6);
  const b = new Float32Array(6);
  stem.surfacePoint(stem.stalkStartMm + 1, 0, a, 0);
  stem.surfacePoint(stem.stalkStartMm + 1, Math.PI, b, 0);
  const [ax = 0, ay = 0, az = 0] = a;
  const [bx = 0, by = 0, bz = 0] = b;
  return {
    x: (ax + bx) / 2,
    y: (ay + by) / 2,
    z: (az + bz) / 2,
    radius: Math.hypot(ax - bx, ay - by, az - bz) / 2,
  };
}

function nearestCell(nav: NavGraph, frame: Float32Array, anchor: Float32Array): number {
  const [x = 0, y = 0, z = 0] = frame;
  let best = -1;
  let bestGap = Number.POSITIVE_INFINITY;
  for (let cell = 0; cell < nav.cellCount; cell++) {
    nav.anchor(cell, anchor, 0);
    const [ax = 0, ay = 0, az = 0] = anchor;
    const gap = Math.hypot(ax - x, ay - y, az - z);
    if (gap < bestGap) {
      best = cell;
      bestGap = gap;
    }
  }
  return best;
}

function clamp(value: number, most: number): number {
  return Math.min(most, Math.max(-most, value));
}
