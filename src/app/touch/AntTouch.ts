import type { TouchDeed, TouchKind } from '@application/antTouch';
import { ANT_TOUCH } from '@content/balance/antTouch';
import type { RenderSnapshot } from '@domain/sim/RenderSnapshot';
import { SparkleView } from '@view3d/fx/SparkleView';
import type { SparkKind } from '@view3d/fx/sparkLook';
import type { CrumbView } from '@view3d/garden/CrumbView';
import { Group, Vector3 } from '@view3d/gfx/three';
import type { AntEyeRig } from '@view3d/scene/AntEyeRig';
import type { EyeGesture } from '@view3d/scene/EyeGesture';
import type { CritterKind } from '../scene/forest/life/critterKinds';
import type { ForestLife } from '../scene/forest/life/ForestLife';
import type { AntSense } from './AntSense';
import { Crawlers } from './Crawlers';
import { type LooseKind, LooseThings } from './LooseThings';
import { SmallThingsView } from './SmallThingsView';

type Mm3 = [number, number, number];

export interface AntTouchParts {
  readonly sense: AntSense;
  readonly critters: ForestLife;
  /** The grains round the entrance, or null: none are drawn. */
  readonly crumbs: CrumbView | null;
}

/** How she is this frame. */
export interface AntTouchState {
  readonly rig: AntEyeRig;
  readonly gesture: EyeGesture;
  readonly ants: RenderSnapshot;
  readonly id: number;
  readonly inNest: boolean;
  /** She carries a load of the colony's: her jaws are full. */
  readonly loaded: boolean;
  readonly calm: boolean;
  readonly told: (kind: TouchKind, deed: TouchDeed) => void;
}

const SPARKS = 48;
/** A bite into a leaf stirs those who live under it this far round (mm). */
const FLUSH_MM = 16;
const MET_S = 1.6;
/** What she holds is drawn no bigger (mm) before her own eye: it would hide her way. */
const HELD_MM = 0.75;
/** A grain round the entrance smaller than this (mm) is nothing to her. */
const LEAST_GRAIN_MM = 0.55;
/** What comes off what she bites, and its size (mm). */
const BITS: Partial<Record<TouchKind, readonly [LooseKind, number]>> = {
  soil: ['crumb', 0.5],
  wood: ['chip', 1.3],
  moss: ['flake', 1.1],
  leaf: ['flake', 1.8],
  stem: ['flake', 1.4],
};
/** The little lights of a bite. */
const LIGHTS: Partial<Record<TouchKind, readonly [SparkKind, number]>> = {
  ...{ soil: ['grit', 7], stone: ['grit', 5], wood: ['grit', 8], moss: ['splash', 4] },
  ...{ leaf: ['splash', 4], stem: ['splash', 7], water: ['splash', 9], drop: ['splash', 14] },
  ladybird: ['ooze', 5],
};

/**
 * What the player's ant does with her antennae and jaws as she goes (M9-08, ADR-0124): she
 * feels what is before her, picks up the loose, bites bits off the rest, and the small animals
 * mind it. All of it in the picture only: the colony and the saved game know nothing of it.
 */
export class AntTouch {
  readonly object = new Group();
  readonly #parts: AntTouchParts;
  readonly #loose: LooseThings;
  readonly #crawlers: Crawlers;
  readonly #view = new SmallThingsView();
  readonly #sparks = new SparkleView(SPARKS);
  readonly #ahead = new Vector3();
  readonly #up = new Vector3();
  readonly #mouth: Mm3 = [0, 0, 0];
  readonly #tip: Mm3 = [0, 0, 0];
  readonly #drift: Mm3 = [0, 0, 0];
  #tapS = 0;
  /** An animal she has just felt is not outspoken by the ground this long (s). */
  #metS = 0;

  constructor(parts: AntTouchParts) {
    this.#parts = parts;
    const { critters } = parts;
    this.#loose = new LooseThings(parts.sense, (kind) => {
      if (kind === 'drop') return critters.dewy;
      return kind !== 'petal' || critters.blooming;
    });
    this.#crawlers = new Crawlers(parts.sense);
    this.object.name = 'AntTouch';
    this.object.add(this.#view.object, this.#sparks.object);
  }

  /** She got out: the next ride begins among other things. */
  close(): void {
    this.object.visible = false;
    this.#loose.clear();
    this.#crawlers.clear();
    this.#sparks.clear();
  }

  /** Each frame of a ride, once the camera is placed. */
  update(dt: number, state: AntTouchState): void {
    const { rig, gesture, inNest } = state;
    this.object.visible = true;
    this.#view.object.visible = !inNest;
    this.#place(rig);
    const { at } = rig.body;
    if (!inNest) {
      this.#loose.step(dt, at.x, at.z);
      this.#crawlers.step(dt, at.x, at.z, this.#parts.critters.mild);
    }
    if (gesture.advance(dt)) this.#bite(state);
    this.#feel(dt, state);
    if (state.loaded && this.#loose.held) this.#let(state);
    this.#carry(rig);
    if (!inNest) this.#view.update(this.#loose, this.#crawlers);
    this.#sparks.update(dt);
  }

  dispose(): void {
    this.#view.dispose();
    this.#sparks.dispose();
  }

  #place(rig: AntEyeRig): void {
    const { at, turn } = rig.body;
    this.#ahead.set(0, 0, 1).applyQuaternion(turn);
    this.#up.set(0, 1, 0).applyQuaternion(turn);
    const reach = ANT_TOUCH.mouthMm + ANT_TOUCH.reachMm * 0.4;
    for (const [out, far, high] of [
      [this.#mouth, ANT_TOUCH.mouthMm, ANT_TOUCH.mouthUpMm],
      [this.#tip, reach, 0.35],
    ] as const) {
      out[0] = at.x + this.#ahead.x * far + this.#up.x * high;
      out[1] = at.y + this.#ahead.y * far + this.#up.y * high;
      out[2] = at.z + this.#ahead.z * far + this.#up.z * high;
    }
  }

  /** What she holds goes with her jaws; from her own eye it is seen before her. */
  #carry(rig: AntEyeRig): void {
    const { held } = this.#loose;
    if (!held) return;
    const inside = rig.behindMm < 1.5;
    const [x, y, z] = this.#mouth;
    const back = inside ? 0.75 : 0.25;
    held.here = inside ? Math.min(1, HELD_MM / held.mm) : 1;
    held.x = x - this.#ahead.x * back;
    held.y = y - this.#ahead.y * back - (inside ? 0.5 : 0.2);
    held.z = z - this.#ahead.z * back;
    held.yaw = Math.atan2(this.#ahead.x, this.#ahead.z);
  }

  /** While her antennae are out they tap on what is there, one after the other. */
  #feel(dt: number, state: AntTouchState): void {
    if (!state.gesture.feeling) {
      this.#tapS = ANT_TOUCH.tapS * 0.6;
      return;
    }
    this.#tapS += dt;
    this.#metS -= dt;
    if (this.#tapS < ANT_TOUCH.tapS) return;
    this.#tapS = 0;
    const [x, , z] = this.#tip;
    let kind = this.#living(state);
    if (kind) this.#metS = MET_S;
    const loose = kind || state.inNest ? null : this.#loose.near(x, z, ANT_TOUCH.reachMm * 0.6);
    kind ??= loose?.kind ?? this.#grain(false) ?? this.#fast(state);
    if (!state.calm) this.#sparks.spawn('touch', ...this.#tip);
    if (kind !== 'soil' || this.#metS <= 0) state.told(kind, 'felt');
  }

  #bite(state: AntTouchState): void {
    if (this.#loose.held) {
      this.#let(state);
      return;
    }
    const kind = this.#living(state) ?? this.#take(state) ?? this.#fast(state);
    const [bit, mm] = BITS[kind] ?? [null, 0];
    if (bit && !state.inNest) {
      const { x, z } = this.#ahead;
      const [side, up] = [(Math.random() - 0.5) * 26, 34 + Math.random() * 16];
      const size = mm * (0.8 + Math.random() * 0.5);
      this.#loose.breakOff(bit, size, this.#mouth, [x * 12 + z * side, up, z * 12 - x * side]);
    }
    if (kind === 'leaf') this.#crawlers.flush(this.#tip[0], this.#tip[2], FLUSH_MM);
    this.#light(kind, state.calm);
    state.told(kind, 'bitten');
  }

  /** Lets what she holds fall before her. */
  #let({ told }: AntTouchState): void {
    const { held } = this.#loose;
    if (!held) return;
    held.here = 1;
    this.#loose.toss(held, [this.#ahead.x * 18, 8, this.#ahead.z * 18]);
    told(held.kind, 'dropped');
  }

  /** A nestmate or a small animal at her antennae, which minds it. */
  #living({ rig, ants, id, inNest }: AntTouchState): TouchKind | null {
    const [x, y, z] = this.#tip;
    const { origin } = rig;
    const own: Mm3 = [x - origin.x, y - origin.y, z - origin.z];
    if (this.#parts.sense.mateBy(ants, id, inNest, own)) return 'nestmate';
    if (inNest) return null;
    const crawler = this.#crawlers.near(x, z, ANT_TOUCH.reachMm);
    if (crawler) {
      const { at } = rig.body;
      this.#crawlers.startle(crawler, at.x, at.z);
      return crawler.kind;
    }
    const critter = this.#parts.critters.touch(x, y, z);
    return critter && touchOf(critter);
  }

  /** Picks up the loose thing before her; a drop bursts and is drunk. */
  #take({ inNest, loaded }: AntTouchState): TouchKind | null {
    if (inNest) return null;
    const [x, , z] = this.#mouth;
    const loose = this.#loose.near(x, z, ANT_TOUCH.reachMm * 0.7);
    if (!loose) return this.#grain(!loaded);
    if (loose.kind === 'drop') loose.here = 0;
    else if (!loaded) this.#loose.held = loose;
    return loose.kind;
  }

  /** A grain drawn round the entrance; `take`: it is a loose thing of hers from now on. */
  #grain(take: boolean): TouchKind | null {
    const [x, y, z] = this.#mouth;
    const reach = ANT_TOUCH.reachMm * 0.5;
    const grain = this.#parts.crumbs?.near(x, z, reach, LEAST_GRAIN_MM, take);
    if (!grain) return null;
    const kind = grain.stone ? 'pebble' : 'crumb';
    if (take) this.#loose.held = this.#loose.breakOff(kind, grain.mm, [x, y, z], [0, 0, 0]);
    return kind;
  }

  #fast({ inNest }: AntTouchState): TouchKind {
    const [x, , z] = this.#tip;
    return inNest ? 'soil' : this.#parts.sense.at(x, z);
  }

  #light(kind: TouchKind, calm: boolean): void {
    const [spark, count] = LIGHTS[kind] ?? [null, 0];
    if (!spark || calm) return;
    const drift = this.#drift;
    for (let k = 0; k < count; k++) {
      drift[0] = this.#ahead.x * 2 + (Math.random() - 0.5) * 16;
      drift[1] = this.#ahead.y * 2 + Math.random() * 9;
      drift[2] = this.#ahead.z * 2 + (Math.random() - 0.5) * 16;
      this.#sparks.spawn(spark, ...this.#mouth, Math.random() * 0.05, drift);
    }
  }
}

/** What her antennae make of a small animal of the forest; null for one that is never down here. */
function touchOf(kind: CritterKind): TouchKind | null {
  switch (kind) {
    case 'woodlice':
      return 'woodlouse';
    case 'springtails':
      return 'springtail';
    case 'dragonfly':
    case 'midges':
    case 'firefly':
      return null;
    default:
      return kind;
  }
}
