import type { TouchKind } from '@application/antTouch';
import { SNAPSHOT_POSE_FLOATS, SNAPSHOT_VISUAL_BYTES } from '@application/SnapshotBuffer';
import { ANT_TOUCH } from '@content/balance/antTouch';
import type { RenderSnapshot } from '@domain/sim/RenderSnapshot';
import type { GardenGround } from '@domain/world/GardenGround';
import { REGION_NEST } from '@domain/world/Region';
import type { SolidGround } from '../solid/solidGround';
import type { TouchGround } from './around';

/** She touches a nestmate whose middle is this near her mouth (mm). */
const MATE_MM = 2.6;
/** A thing is higher than this over the ground (mm); less is the ground. */
const OVER_MM = 0.12;

/** What stands or lies fast before the player's ant (M9-08): not the loose and living things. */
export class AntSense implements TouchGround {
  readonly #ground: GardenGround;
  readonly #solid: () => SolidGround;
  readonly #trunks: readonly { x: number; z: number; radius: number }[];

  constructor(ground: GardenGround, solid: () => SolidGround) {
    this.#ground = ground;
    this.#solid = solid;
    this.#trunks = (ground.forest?.trunks ?? []).map(({ x, z, radiusMm }) => ({
      ...{ x, z },
      radius: radiusMm,
    }));
  }

  floorAt(x: number, z: number): number {
    const { outer } = this.#ground;
    if (outer?.isOuter(x, z)) return outer.heightAt(x, z);
    return Math.max(this.#ground.heightAt(x, z), this.#solid().topAt(x, z));
  }

  underAt(x: number, z: number): number {
    return this.sheltered(x, z) ? this.#ground.heightAt(x, z) : this.floorAt(x, z);
  }

  sheltered(x: number, z: number): boolean {
    if (this.#ground.outer?.isOuter(x, z)) return false;
    return this.#solid().kindAt(x, z) === 'leaf';
  }

  blocked(x: number, z: number): boolean {
    return within(this.#ground.obstacles, x, z, 1) || within(this.#ground.water, x, z, 1);
  }

  /** What is at (x, z) on the ground. */
  at(x: number, z: number): TouchKind {
    const reach = ANT_TOUCH.reachMm;
    if (within(this.#ground.water, x, z, reach)) return 'water';
    if (within(this.#trunks, x, z, reach + 2)) return 'wood';
    if (this.#ground.outer?.isOuter(x, z)) return 'soil';
    const solid = this.#solid();
    if (within(solid.stems, x, z, reach)) return 'stem';
    const over = solid.topAt(x, z) - this.#ground.heightAt(x, z);
    return (over > OVER_MM && solid.kindAt(x, z)) || 'soil';
  }

  /** Whether another ant than `id` is by (x, y, z), a point of the region she is in. */
  mateBy(
    { antCount, antId, antPose, antVisual }: RenderSnapshot,
    id: number,
    inNest: boolean,
    [x, y, z]: readonly [number, number, number],
  ): boolean {
    for (let i = 0; i < antCount; i++) {
      if (antId[i] === id) continue;
      if ((antVisual[i * SNAPSHOT_VISUAL_BYTES] === REGION_NEST) !== inNest) continue;
      const p = i * SNAPSHOT_POSE_FLOATS;
      const [dx, dz] = [(antPose[p] ?? 0) - x, (antPose[p + 2] ?? 0) - z];
      if (Math.hypot(dx, (antPose[p + 1] ?? 0) - y, dz) < MATE_MM) return true;
    }
    return false;
  }
}

function within(
  list: readonly { readonly x: number; readonly z: number; readonly radius: number }[],
  x: number,
  z: number,
  reach: number,
): boolean {
  for (const o of list) if (Math.hypot(x - o.x, z - o.z) < o.radius + reach) return true;
  return false;
}
