import { ANT_TOUCH } from '@content/balance/antTouch';
import { isGone, placeAbout, type TouchGround } from './around';

export const LOOSE_KINDS = ['pebble', 'crumb', 'husk', 'chip', 'petal', 'flake', 'drop'] as const;
export type LooseKind = (typeof LOOSE_KINDS)[number];

/** Their sizes (mm across), from … to. */
const SIZES: Readonly<Record<LooseKind, readonly [number, number]>> = {
  pebble: [0.8, 1.9],
  crumb: [0.7, 1.6],
  husk: [1.3, 2.2],
  chip: [1.2, 2.4],
  petal: [2.2, 3.6],
  flake: [1.6, 3],
  drop: [0.9, 1.9],
};
/** What it keeps of its fall when it hits the ground, and the speed it lies still at (mm/s). */
const BOUNCE = 0.35;
const STILL = 2;
/** Seconds it takes to come. */
const COME_S = 0.6;

export interface LooseThing {
  kind: LooseKind;
  x: number;
  y: number;
  z: number;
  mm: number;
  yaw: number;
  vx: number;
  vy: number;
  vz: number;
  moving: boolean;
  /** 0 not here … 1 here. */
  here: number;
  /** A number of its own, for its colour. */
  tone: number;
}

/**
 * The small loose things about the player's ant (M9-08): pebbles, crumbs, husks, petals, dew.
 * She pushes them aside, picks them up and lets them fall. Made once; a step makes nothing.
 */
export class LooseThings {
  readonly list: LooseThing[] = [];
  /** The one in her jaws. */
  held: LooseThing | null = null;
  readonly #ground: TouchGround;
  readonly #lies: (kind: LooseKind) => boolean;
  /** From here on in `list` are the bits she bit off. */
  readonly #bits: number;
  #nextBit = 0;
  #settled = false;

  /** `lies`: whether a kind is about at all now (petals in bloom, drops in the dew). */
  constructor(ground: TouchGround, lies: (kind: LooseKind) => boolean) {
    this.#ground = ground;
    this.#lies = lies;
    for (const kind of LOOSE_KINDS) {
      for (let k = 0; k < ANT_TOUCH.loose[kind]; k++) this.list.push(thing(kind));
    }
    this.#bits = this.list.length;
    for (let k = 0; k < ANT_TOUCH.bits; k++) this.list.push(thing('chip'));
  }

  /** The ride is over: the next one begins among others. */
  clear(): void {
    for (const each of this.list) each.here = 0;
    this.held = null;
    this.#settled = false;
  }

  /** Her middle is at (x, z). */
  step(dt: number, x: number, z: number): void {
    for (let k = 0; k < this.list.length; k++) {
      const each = this.list[k];
      if (!each || each === this.held) continue;
      if (each.here === 0 || isGone(each, x, z)) {
        each.here = 0;
        if (k >= this.#bits || !this.#lies(each.kind)) continue;
        this.#come(each, x, z);
      }
      each.here = Math.min(1, each.here + dt / COME_S);
      this.#push(each, x, z);
      if (each.moving) this.#move(each, dt);
    }
    this.#settled = true;
  }

  /** The nearest to (x, z) whose edge is within `reach` of it, or null. */
  near(x: number, z: number, reach: number): LooseThing | null {
    let best: LooseThing | null = null;
    let bestMm = reach;
    for (const each of this.list) {
      if (each.here === 0 || each === this.held) continue;
      const mm = Math.hypot(each.x - x, each.z - z) - each.mm / 2;
      if (mm >= bestMm) continue;
      best = each;
      bestMm = mm;
    }
    return best;
  }

  /** A bit comes off at (x, y, z) and flies off with (vx, vy, vz) mm/s. */
  breakOff(
    kind: LooseKind,
    mm: number,
    at: readonly [number, number, number],
    speed: readonly [number, number, number],
  ): LooseThing | null {
    let bit = this.list[this.#bits + this.#nextBit];
    this.#nextBit = (this.#nextBit + 1) % ANT_TOUCH.bits;
    if (bit && bit === this.held) {
      bit = this.list[this.#bits + this.#nextBit];
      this.#nextBit = (this.#nextBit + 1) % ANT_TOUCH.bits;
    }
    if (!bit) return null;
    bit.kind = kind;
    bit.mm = mm;
    bit.here = 1;
    bit.tone = Math.random();
    [bit.x, bit.y, bit.z] = at;
    this.toss(bit, speed);
    return bit;
  }

  toss(each: LooseThing, [vx, vy, vz]: readonly [number, number, number]): void {
    if (each === this.held) this.held = null;
    each.vx = vx;
    each.vy = vy;
    each.vz = vz;
    each.moving = true;
  }

  #come(each: LooseThing, x: number, z: number): void {
    if (!placeAbout(each, x, z, !this.#settled, this.#ground)) return;
    const [from, to] = SIZES[each.kind];
    each.mm = from + (to - from) * Math.random() ** 2;
    each.yaw = Math.random() * Math.PI * 2;
    each.tone = Math.random();
    each.y = this.#rest(each);
    each.moving = false;
    each.here = this.#settled ? 0.01 : 1;
  }

  /** Her body shoves what lies in its way. */
  #push(each: LooseThing, x: number, z: number): void {
    const { bodyMm, pushMmPerS } = ANT_TOUCH.motion;
    const [dx, dz] = [each.x - x, each.z - z];
    const mm = Math.hypot(dx, dz);
    if (mm > bodyMm + each.mm / 2 || mm < 1e-3) return;
    each.vx = (dx / mm) * pushMmPerS;
    each.vz = (dz / mm) * pushMmPerS;
    each.moving = true;
  }

  #move(each: LooseThing, dt: number): void {
    const { fallMmPerS2, slow } = ANT_TOUCH.motion;
    each.vy -= fallMmPerS2 * dt;
    each.x += each.vx * dt;
    each.y += each.vy * dt;
    each.z += each.vz * dt;
    const floor = this.#rest(each);
    if (each.y > floor) return;
    each.y = floor;
    each.vy = -each.vy * BOUNCE;
    const keep = Math.exp(-slow * dt);
    each.vx *= keep;
    each.vz *= keep;
    each.yaw += Math.hypot(each.vx, each.vz) * dt * 0.5;
    const speed = Math.hypot(each.vx, each.vz);
    if (speed < STILL && each.vy < fallMmPerS2 * 0.05) each.moving = false;
  }

  /** How high its middle is when it lies at its place. */
  #rest({ kind, x, z, mm }: LooseThing): number {
    const flat = kind === 'petal' || kind === 'flake' ? 0.06 : kind === 'chip' ? 0.14 : 0.32;
    return this.#ground.floorAt(x, z) + mm * flat;
  }
}

function thing(kind: LooseKind): LooseThing {
  return {
    ...{ kind, x: 0, y: 0, z: 0, mm: 1, yaw: 0, vx: 0, vy: 0, vz: 0 },
    ...{ moving: false, here: 0, tone: 0 },
  };
}
