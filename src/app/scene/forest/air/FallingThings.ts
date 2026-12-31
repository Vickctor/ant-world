import { CritterCrowd } from '@view3d/garden/CritterCrowd';
import type { GroundVeil } from '@view3d/gfx/GardenVeil';
import { Group } from '@view3d/gfx/three';
import type { ViewFocus } from '@view3d/scene/ViewFocus';
import { dropShape } from '../../../touch/smallShapes';
import type { Home } from '../life/homes';
import { noise } from '../life/noise';
import { acornShape, fallingLeafShape, fluffShape } from './airShapes';
import { type FallTimes, fallShares } from './fallShares';
import { FALL_WAYS, FALLS, type Fall, type FallKind, type FallPose, fallAt, isOver } from './falls';

/** How many of each are under way at most, and how long a place waits for its next one (s). */
const SLOTS: Readonly<Record<FallKind, number>> = { leaf: 9, acorn: 3, fluff: 5, drop: 8 };
const WAITS_S: Readonly<Record<FallKind, number>> = { leaf: 7, acorn: 26, fluff: 9, drop: 5 };
/** They come this near the place looked at (mm), and only while the camera is so near (mm). */
const ABOUT_MM = 360;
const SEEN_MM = 1_300;
/** So many blossoms are looked at for one near enough for a drop. */
const BLOSSOM_TRIES = 6;
/** Autumn's colours, a summer's leaf, water; the others have their own (linear). */
const TINTS = [
  [0.62, 0.34, 0.05],
  [0.5, 0.15, 0.03],
  [0.33, 0.16, 0.06],
] as const;
const GREEN = [0.22, 0.32, 0.07] as const;
const WATER = [0.7, 0.86, 0.94] as const;

/** An oak's crown over the ground (mm). */
export interface OakCrown {
  readonly x: number;
  readonly z: number;
  readonly reachMm: number;
}

/** What the falling things need of the forest. */
export interface FallGround {
  readonly heightAt: (x: number, z: number) => number;
  readonly oaks: readonly OakCrown[];
  readonly blossoms: readonly Home[];
}

/**
 * What comes down or drifts by round the place looked at (MV-03): single leaves, acorns under the
 * oaks, dandelion seeds on the breeze, drops off the blossoms after a rain. Only for the eye.
 */
export class FallingThings {
  readonly object = new Group();
  readonly #ground: FallGround;
  readonly #crowds: Readonly<Record<FallKind, CritterCrowd>>;
  readonly #falls: Fall[];
  readonly #shares: Record<FallKind, number> = { leaf: 0, acorn: 0, fluff: 0, drop: 0 };
  readonly #pose: FallPose = { x: 0, y: 0, z: 0, yaw: 0, fold: 0, size: 0 };
  #begun = 0;

  constructor(ground: FallGround, veil: GroundVeil | null) {
    this.object.name = 'FallingThings';
    this.#ground = ground;
    this.#crowds = {
      leaf: new CritterCrowd(fallingLeafShape(), SLOTS.leaf, veil, 0.8),
      acorn: new CritterCrowd(acornShape(), SLOTS.acorn, veil, 0.35),
      fluff: new CritterCrowd(fluffShape(), SLOTS.fluff, veil, 0.9),
      drop: new CritterCrowd(dropShape(), SLOTS.drop, veil, 0.05, 0.6),
    };
    this.#falls = FALLS.flatMap((kind) =>
      Array.from({ length: SLOTS[kind] }, (_, k) => ({
        ...{ kind, x: 0, z: 0, groundY: 0, highMm: 0, seed: k },
        ageS: -noise(k, 8) * WAITS_S[kind],
      })),
    );
    for (const kind of FALLS) this.object.add(this.#crowds[kind].mesh);
  }

  /** How many of `kind` are in the picture. */
  count(kind: FallKind): number {
    return this.#crowds[kind].count;
  }

  /** Once per frame; `wind` 0 … 1; `calm`: the player asked for less motion, nothing falls. */
  update(dt: number, times: FallTimes, wind: number, focus: ViewFocus | null, calm: boolean): void {
    for (const kind of FALLS) this.#crowds[kind].clear();
    const seen = !calm && focus !== null && focus.distance < SEEN_MM;
    this.object.visible = seen;
    if (seen) {
      fallShares(times, this.#shares);
      for (const fall of this.#falls) this.#step(fall, dt, times, wind, focus);
    }
    for (const kind of FALLS) this.#crowds[kind].flush();
  }

  dispose(): void {
    for (const kind of FALLS) this.#crowds[kind].dispose();
  }

  #step(fall: Fall, dt: number, times: FallTimes, wind: number, focus: ViewFocus): void {
    const waited = fall.ageS < 0;
    fall.ageS += dt;
    if (waited && fall.ageS >= 0 && !this.#begin(fall, focus)) this.#wait(fall);
    if (fall.ageS < 0) return;
    const pose = fallAt(fall, wind, this.#pose);
    const crowd = this.#crowds[fall.kind];
    const at = crowd.add(pose.x, pose.y, pose.z, pose.yaw, pose.size, pose.fold);
    if (at >= 0) crowd.tint(at, fall.kind === 'drop' ? WATER : leafTint(fall.seed, times));
    if (isOver(fall)) this.#wait(fall);
  }

  /** The place is free for a while. */
  #wait(fall: Fall): void {
    fall.ageS = -(0.3 + noise(++this.#begun, 8)) * WAITS_S[fall.kind];
  }

  /** The next one near `focus`; false where or when none comes. */
  #begin(fall: Fall, focus: ViewFocus): boolean {
    const { kind } = fall;
    const seed = ++this.#begun;
    if (noise(seed, 9) >= this.#shares[kind]) return false;
    fall.seed = seed;
    fall.ageS = 0;
    if (kind === 'drop') return this.#hang(fall, focus);
    const turn = noise(seed, 10) * Math.PI * 2;
    const far = Math.sqrt(noise(seed, 11)) * ABOUT_MM;
    const [x, z] = [focus.x + Math.cos(turn) * far, focus.z + Math.sin(turn) * far];
    if (kind === 'acorn' && !this.#ground.oaks.some((oak) => isUnder(oak, x, z))) return false;
    this.#lay(fall, x, z, FALL_WAYS[kind].fromMm * (0.7 + 0.6 * noise(seed, 12)));
    return true;
  }

  /** A drop on a blossom near the place looked at. */
  #hang(fall: Fall, focus: ViewFocus): boolean {
    const { blossoms } = this.#ground;
    for (let k = 0; k < BLOSSOM_TRIES; k++) {
      const home = blossoms[Math.floor(noise(fall.seed, 13 + k) * blossoms.length)];
      if (!home || Math.hypot(home.x - focus.x, home.z - focus.z) > ABOUT_MM * 2) continue;
      this.#lay(fall, home.x, home.z, 0);
      fall.highMm = home.y - fall.groundY;
      return true;
    }
    return false;
  }

  #lay(fall: Fall, x: number, z: number, highMm: number): void {
    fall.x = x;
    fall.z = z;
    fall.groundY = this.#ground.heightAt(x, z);
    fall.highMm = highMm;
  }
}

function leafTint(seed: number, { leaves }: FallTimes): readonly [number, number, number] {
  if (noise(seed, 7) >= leaves.turned) return GREEN;
  return TINTS[Math.floor(noise(seed, 6) * TINTS.length)] ?? TINTS[0];
}

function isUnder({ x, z, reachMm }: OakCrown, atX: number, atZ: number): boolean {
  return Math.hypot(x - atX, z - atZ) < reachMm;
}
