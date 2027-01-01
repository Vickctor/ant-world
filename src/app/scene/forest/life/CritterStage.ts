import { CritterCrowd } from '@view3d/garden/CritterCrowd';
import { GlowView } from '@view3d/garden/GlowView';
import type { GroundVeil } from '@view3d/gfx/GardenVeil';
import { Group } from '@view3d/gfx/three';
import { UPRIGHT_FLOATS } from '@view3d/picking/uprightPick';
import type { Glimpses } from '../../watch/Glimpses';
import type { Critter } from './Critter';
import type { CritterPose } from './CritterPose';
import { CRITTERS, type CritterKind, TRAITS } from './critterKinds';
import type { Home } from './homes';
import { noise } from './noise';
import { SHAPE_OF } from './shapeOf';

/** The most animals, or groups of them, a click can find at once. */
const FOUND = 256;
/** What a click finds is wider than the animal: her feelers must come this near. */
const TOUCHED = 0.55;
/** The butterflies' wings: white, brimstone, blue, copper (linear); the others' are clear. */
const WINGS = [
  [0.75, 0.74, 0.66],
  [0.76, 0.62, 0.08],
  [0.16, 0.3, 0.72],
  [0.72, 0.24, 0.04],
] as const;
const CLEAR = [1, 1, 1] as const;
/** The female firefly looks like a small pale woodlouse. */
const CALLER_SIZE = 0.7;
const PALE = [1.7, 1.5, 1.1] as const;
/** A fly is so many times a midge. */
const FLY_SIZE = 2;
/** How far a firefly's shine reaches (mm). */
const SHINE_MM = 26;

/** Draws the small animals (M7-04, MV-03), one draw a kind, and finds them for a click. */
export class CritterStage {
  readonly object = new Group();
  /** Where they are now, as cylinders a click finds (uprightPick.ts), in `#drawn`'s order. */
  readonly cylinders = new Float64Array(FOUND * UPRIGHT_FLOATS);
  readonly #crowds: Readonly<Record<CritterKind, CritterCrowd>>;
  /** The males' lights and the females'. */
  readonly #glow = new GlowView(TRAITS.firefly.capacity * 2);
  readonly #drawn: Critter[] = [];

  constructor(veil: GroundVeil | null) {
    this.object.name = 'ForestLife';
    const crowds = CRITTERS.map((kind) => {
      const { capacity, roughness } = TRAITS[kind];
      return [kind, new CritterCrowd(SHAPE_OF[kind](), capacity, veil, roughness)] as const;
    });
    this.#crowds = Object.fromEntries(crowds) as Record<CritterKind, CritterCrowd>;
    for (const kind of CRITTERS) this.object.add(this.#crowds[kind].mesh);
    this.object.add(this.#glow.mesh);
  }

  /** Starts a frame. */
  begin(): void {
    for (const kind of CRITTERS) this.#crowds[kind].clear();
    this.#glow.clear();
    this.#drawn.length = 0;
  }

  /** One of `critter`'s at `pose`, `size` times its own; `glow`: how bright its light is. */
  put({ kind, home }: Critter, pose: CritterPose, size: number, glow: number): void {
    const crowd = this.#crowds[kind];
    const at = crowd.add(pose.x, pose.y, pose.z, pose.yaw, size, pose.wings);
    if (at < 0) return;
    const own = WINGS[Math.floor(noise(home.seed, 4) * WINGS.length)] ?? WINGS[0];
    crowd.tint(at, kind === 'butterfly' ? own : CLEAR);
    if (glow > 0) this.#glow.add(pose.x, pose.y, pose.z, SHINE_MM, glow);
  }

  /** The small fly a dragonfly is after. */
  putFly({ x, y, z, yaw, wings }: CritterPose): void {
    const at = this.#crowds.midges.add(x, y, z, yaw, FLY_SIZE, wings);
    if (at >= 0) this.#crowds.midges.tint(at, CLEAR);
  }

  /** The wingless female firefly in the grass, glowing. */
  putCaller({ x, y, z, seed }: Home, glow: number): void {
    const at = this.#crowds.woodlice.add(x, y + 1, z, noise(seed, 9) * 6.3, CALLER_SIZE, 0);
    if (at >= 0) this.#crowds.woodlice.tint(at, PALE);
    this.#glow.add(x, y + 4, z, SHINE_MM, glow);
  }

  /** …and a click finds it round (x, z), from `y` up. */
  find(critter: Critter, x: number, y: number, z: number): void {
    if (this.#drawn.length >= FOUND) return;
    const [radius, height] = TRAITS[critter.kind].reach;
    const o = this.#drawn.length * UPRIGHT_FLOATS;
    this.cylinders[o] = x;
    this.cylinders[o + 1] = z;
    this.cylinders[o + 2] = radius;
    this.cylinders[o + 3] = y - 2;
    this.cylinders[o + 4] = y + height;
    this.#drawn.push(critter);
  }

  /** Sends the frame up. */
  end(): void {
    this.cylinders.fill(0, this.#drawn.length * UPRIGHT_FLOATS);
    for (const kind of CRITTERS) this.#crowds[kind].flush();
    this.#glow.flush();
  }

  /** Those drawn now, for the journal (MV-06). */
  glimpse(into: Glimpses): void {
    const { cylinders } = this;
    for (let k = 0; k < this.#drawn.length; k++) {
      const one = this.#drawn[k];
      if (!one || one.here <= 0.9) continue;
      const o = k * UPRIGHT_FLOATS;
      into.add(one.kind, cylinders[o] ?? 0, (cylinders[o + 3] ?? 0) + 4, cylinders[o + 1] ?? 0);
    }
  }

  /** The animal at cylinder `k`, or null. */
  at(k: number): Critter | null {
    return this.#drawn[k] ?? null;
  }

  /** Which one (x, y, z) touches, or null. */
  touched(x: number, y: number, z: number): Critter | null {
    for (let k = 0; k < this.#drawn.length; k++) {
      const o = k * UPRIGHT_FLOATS;
      const [cx = 0, cz = 0, radius = 0, low = 0, high = 0] = this.cylinders.subarray(o, o + 5);
      if (y < low || y > high || Math.hypot(x - cx, z - cz) > radius * TOUCHED) continue;
      return this.at(k);
    }
    return null;
  }

  dispose(): void {
    for (const kind of CRITTERS) this.#crowds[kind].dispose();
    this.#glow.dispose();
  }
}
