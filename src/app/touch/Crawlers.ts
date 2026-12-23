import { ANT_TOUCH } from '@content/balance/antTouch';
import { isGone, placeAbout, type TouchGround } from './around';

/** The small animals of the soil about the player's ant (M9-08). */
export const CRAWLERS = ['springtail', 'woodlouse', 'mite'] as const;
export type CrawlerKind = (typeof CRAWLERS)[number];

interface Ways {
  /** How fast it walks (mm/s), and how far round its middle its body reaches (mm). */
  readonly pace: number;
  readonly radiusMm: number;
  /** How far a foot goes ahead of its middle place (mm). */
  readonly stepMm: number;
}
export const WAYS: Readonly<Record<CrawlerKind, Ways>> = {
  springtail: { pace: 5, radiusMm: 0.8, stepMm: 0.12 },
  woodlouse: { pace: 7, radiusMm: 4.2, stepMm: 0.45 },
  mite: { pace: 6, radiusMm: 1.1, stepMm: 0.3 },
};
/** Seconds between two of its changes of mind, a woodlouse stays rolled up, one takes to come. */
const TURN_S = 2.2;
const BALL_S = 6;
const COME_S = 0.8;
/** A woodlouse rolled up is this thick (mm, half); it rolls on when pushed. */
export const BALL_MM = 2.9;
/** A springtail's leap: up and along (mm/s). */
const LEAP = [95, 60] as const;
const FALL = 260;
/** It looks for a leaf to live under this many times before it stays in the open. */
const SHELTER_TRIES = 24;
/** The ant's own half breadth (mm). */
const ANT_MM = 1.4;

export interface Crawler {
  readonly kind: CrawlerKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  turn: number;
  /** Seconds to its next change of mind, and as a ball still. */
  mindS: number;
  ballS: number;
  walks: boolean;
  /** Where its legs are in their step (rad). */
  gait: number;
  /** In the air: its speeds (mm/s). */
  leaping: boolean;
  vx: number;
  vy: number;
  vz: number;
  here: number;
}

/**
 * Springtails that leap away, woodlice that roll up into a ball she can push, and red velvet
 * mites: they live about the player's ant, wherever she goes, and mind only her.
 */
export class Crawlers {
  readonly list: Crawler[] = [];
  readonly #ground: TouchGround;
  #settled = false;

  constructor(ground: TouchGround) {
    this.#ground = ground;
    for (const kind of CRAWLERS) {
      for (let k = 0; k < ANT_TOUCH.crawlers[kind]; k++) this.list.push(crawler(kind));
    }
  }

  clear(): void {
    for (const each of this.list) each.here = 0;
    this.#settled = false;
  }

  /** `about`: they are out at all (not in the cold). */
  step(dt: number, x: number, z: number, about: boolean): void {
    for (const each of this.list) {
      if (each.here === 0 || isGone(each, x, z)) {
        each.here = 0;
        if (!about || !this.#hide(each, x, z)) continue;
        each.yaw = Math.random() * Math.PI * 2;
        each.ballS = 0;
        each.leaping = false;
        each.mindS = 0;
        each.y = this.#ground.underAt(each.x, each.z);
      }
      each.here = Math.min(1, each.here + dt / COME_S);
      if (each.leaping) this.#fly(each, dt);
      else {
        this.#meet(each, x, z);
        this.#crawl(each, dt);
      }
    }
    this.#settled = true;
  }

  /** Those hiding within `reach` of (x, z) run for it: she stirred their leaf. */
  flush(x: number, z: number, reach: number): void {
    for (const each of this.list) {
      const near = Math.hypot(each.x - x, each.z - z) < reach;
      if (each.here > 0 && near && !each.leaping) this.startle(each, x, z);
    }
  }

  /** Puts one about (x, z), under a fallen leaf where it finds one. */
  #hide(each: Crawler, x: number, z: number): boolean {
    let placed = false;
    for (let k = 0; k < SHELTER_TRIES; k++) {
      if (!placeAbout(each, x, z, !this.#settled, this.#ground)) continue;
      placed = true;
      if (this.#ground.sheltered(each.x, each.z)) break;
    }
    return placed;
  }

  /** The nearest to (x, z) whose body is within `reach` of it, or null. */
  near(x: number, z: number, reach: number): Crawler | null {
    let best: Crawler | null = null;
    let bestMm = reach;
    for (const each of this.list) {
      if (each.here === 0 || each.leaping) continue;
      const mm = Math.hypot(each.x - x, each.z - z) - WAYS[each.kind].radiusMm;
      if (mm >= bestMm) continue;
      best = each;
      bestMm = mm;
    }
    return best;
  }

  /** Touched from (x, z): each kind minds it in its own way. */
  startle(each: Crawler, x: number, z: number): void {
    const away = Math.atan2(each.z - z, each.x - x);
    if (each.kind === 'woodlouse') {
      each.ballS = BALL_S;
      return;
    }
    each.yaw = away + (Math.random() - 0.5);
    each.walks = true;
    each.mindS = TURN_S;
    if (each.kind !== 'springtail') return;
    each.leaping = true;
    each.vx = Math.cos(each.yaw) * LEAP[1];
    each.vz = Math.sin(each.yaw) * LEAP[1];
    each.vy = LEAP[0] * (0.8 + 0.4 * Math.random());
  }

  /** The ant is at (x, z): nobody lets her walk through them. */
  #meet(each: Crawler, x: number, z: number): void {
    const [dx, dz] = [each.x - x, each.z - z];
    const mm = Math.hypot(dx, dz);
    const radius = each.ballS > 0 ? BALL_MM : WAYS[each.kind].radiusMm;
    if (mm > radius + ANT_MM + 0.3 || mm < 1e-3) return;
    if (each.ballS <= 0) this.startle(each, x, z);
    const out = BALL_MM + ANT_MM;
    if (each.kind !== 'woodlouse' || mm >= out) return;
    each.x = x + (dx / mm) * out;
    each.z = z + (dz / mm) * out;
    each.y = this.#ground.underAt(each.x, each.z);
  }

  #crawl(each: Crawler, dt: number): void {
    if (each.ballS > 0) {
      each.ballS -= dt;
      return;
    }
    each.mindS -= dt;
    if (each.mindS <= 0) {
      each.mindS = TURN_S * (0.4 + Math.random());
      each.walks = Math.random() < 0.7;
      each.turn = (Math.random() - 0.5) * 1.8;
    }
    if (!each.walks) return;
    each.yaw += each.turn * dt;
    const { pace, stepMm } = WAYS[each.kind];
    const x = each.x + Math.cos(each.yaw) * pace * dt;
    const z = each.z + Math.sin(each.yaw) * pace * dt;
    if (this.#ground.blocked(x, z)) {
      each.yaw += Math.PI * 0.7;
      return;
    }
    each.x = x;
    each.z = z;
    each.gait = (each.gait + (pace * dt * Math.PI) / (2 * stepMm)) % (Math.PI * 2);
    // Up and down over what lies in its way, not in one jump.
    const floor = this.#ground.underAt(x, z);
    each.y += (floor - each.y) * Math.min(1, dt * 12);
  }

  #fly(each: Crawler, dt: number): void {
    each.vy -= FALL * dt;
    each.x += each.vx * dt;
    each.y += each.vy * dt;
    each.z += each.vz * dt;
    const floor = this.#ground.underAt(each.x, each.z);
    if (each.y > floor || each.vy > 0) return;
    each.y = floor;
    each.leaping = false;
  }
}

function crawler(kind: CrawlerKind): Crawler {
  return {
    ...{ kind, x: 0, y: 0, z: 0, yaw: 0, turn: 0, mindS: 0, ballS: 0, walks: true, gait: 0 },
    ...{ leaping: false, vx: 0, vy: 0, vz: 0, here: 0 },
  };
}
