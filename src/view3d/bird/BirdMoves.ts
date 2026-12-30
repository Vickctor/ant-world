import type { BirdAct, BirdVisit } from '@domain/bird/BirdVisit';
import { hash2, smoothstep } from '../shapes/noise';
import { type BirdPose, STANDING, stand } from './BirdPose';
import { arrivingAt, circlingAt, type FlightWays, flightWays, leavingAt } from './birdFlight';

type Ground = (x: number, z: number) => number;

/** The head's quick turns: a new look this often (s), there within this share of the time. */
const GLANCE = { everyS: 0.68, quick: 0.13, yaw: 0.95, pitch: 0.24, roll: 0.3 } as const;
const BLINK = { everyS: 2.3, longS: 0.13 } as const;
/** Now and then it bobs: a quick knee-bend with a flick of the wings and the tail. */
const BOB = { everyS: 1.7, chance: 0.45, longS: 0.24, deepMm: 5 } as const;
const HOP = { crouch: 0.2, land: 0.84, highMm: 17 } as const;
/** Wing beats a second. A robin's are faster; this many a screen can still show. */
const BEATS = 11;
/** The way it leans and banks in the air. */
const BANK_PER_TURN = 0.32;
const LOOK_AHEAD = 0.012;
const PECK_PITCH = -1.12;
/** Farther to a side than this (radians) its body turns after its beak. */
const PECK_SIDE = 0.3;
/** Down to (x, z) goes the beak. */
type Spot = { readonly x: number; readonly z: number };

/** What the bird does at any moment of its visit: pure functions of the time (MV-01). */
export class BirdMoves {
  readonly visit: BirdVisit;
  readonly #ways: FlightWays;
  readonly #heightAt: Ground;
  readonly #here = new Float64Array(3);
  readonly #next = new Float64Array(3);
  readonly #calm: boolean;
  /** The act of the last pose: the next one is most often in it too. */
  #at = 0;
  /** What the peck going on is for (MV-02); null: just the litter. */
  aim: Spot | null = null;

  /** `calm`: the player asked for less motion: no circling, no beating wings. */
  constructor(
    visit: BirdVisit,
    heightAt: Ground,
    trunks: readonly { readonly x: number; readonly z: number }[],
    calm = false,
  ) {
    this.visit = visit;
    this.#heightAt = heightAt;
    this.#calm = calm;
    this.#ways = flightWays(visit, trunks);
  }

  /** What it is doing at `ms` of the visit. */
  actAt(ms: number): BirdAct | null {
    const { acts } = this.visit;
    if (ms < (acts[this.#at]?.startMs ?? 0)) this.#at = 0;
    while (this.#at < acts.length - 1 && ms >= (acts[this.#at]?.endMs ?? 0)) this.#at++;
    return acts[this.#at] ?? null;
  }

  /** Which deed `actAt` last found. */
  get actIndex(): number {
    return this.#at;
  }

  /** Whether it is anywhere at `ms`: a hungry one flies over for `omenMs` before it lands. */
  isAbout(ms: number, omenMs: number): boolean {
    if (ms >= this.visit.lengthMs) return false;
    // Where the player asked for less motion it does not circle.
    return ms >= (this.visit.hungry && !this.#calm ? -omenMs : 0);
  }

  /** How it flies over the clearing `ms` (below 0) before its visit begins. */
  circleAt(ms: number, omenMs: number, pose: BirdPose): void {
    const act = this.visit.acts[0];
    if (!act) return;
    const t = 1 + ms / omenMs;
    circlingAt(this.#ways, t, this.#here);
    circlingAt(this.#ways, t + 0.004, this.#next);
    const floor = this.#heightAt(act.x, act.z);
    stand(pose, act.x, floor, act.z, act.yaw);
    this.#fly(floor, 1, act.yaw, pose);
    // It beats its wings a few times, then glides.
    const s = ms / 1_000;
    this.#beat(s, smoothstep(0.35, 0.6, Math.sin(s * 1.9)), pose);
    pose.wingLeft = pose.wingRight = 1;
    pose.pitch = 0.08;
    pose.tuck = 1;
    pose.tailFan = 0.45;
    // Banked into its circle.
    pose.roll = -0.38 * smoothstep(0.06, 0.12, t) * smoothstep(0.92, 0.86, t);
    pose.headPitch = -0.45;
  }

  /** How it holds itself at `ms` of the visit, into `pose`. */
  poseAt(ms: number, pose: BirdPose): void {
    const act = this.actAt(ms);
    if (!act) return;
    const t = Math.min(1, Math.max(0, (ms - act.startMs) / (act.endMs - act.startMs)));
    const s = ms / 1_000;
    stand(pose, act.x, this.#heightAt(act.x, act.z), act.z, act.yaw);
    pose.fluff = 0.12 + 0.06 * Math.sin(s * 5);
    if (act.deed === 'arrive') this.#arrive(act, t, s, pose);
    else if (act.deed === 'leave') this.#leave(act, t, s, pose);
    else {
      this.#mind(s, act.deed === 'look' ? 1 : 1 - inAndOut(t, 0.12), pose);
      if (act.deed === 'look') this.#bob(s, act, pose);
      else if (act.deed === 'hop') this.#hop(act, t, pose);
      else if (act.deed === 'peck') this.#peck(act, t, pose);
      else if (act.deed === 'preen') preen(sideOf(act, this.visit.seed), t, s, pose);
      else sing(t, s, pose);
    }
  }

  /** It looks about in quick turns and blinks; `share`: how much of its mind is on that. */
  #mind(s: number, share: number, pose: BirdPose): void {
    const { seed } = this.visit;
    const k = Math.floor(s / GLANCE.everyS);
    const turned = smoothstep(0, GLANCE.quick, s / GLANCE.everyS - k);
    const look = (salt: number): number => {
      const [a, b] = [hash2(k - 1, salt, seed) * 2 - 1, hash2(k, salt, seed) * 2 - 1];
      return a + (b - a) * turned;
    };
    pose.headYaw += look(1) * GLANCE.yaw * share;
    pose.headPitch += look(2) * GLANCE.pitch * share;
    pose.headRoll += look(3) * GLANCE.roll * share;
    const blink = (s + 0.4 * hash2(Math.floor(s / BLINK.everyS), 4, seed)) % BLINK.everyS;
    pose.lids = blink < BLINK.longS ? Math.sin((blink / BLINK.longS) * Math.PI) : 0;
  }

  #bob(s: number, act: BirdAct, pose: BirdPose): void {
    if (this.#calm) return;
    const k = Math.floor(s / BOB.everyS);
    const from = (k + 0.5) * BOB.everyS;
    const whole = from * 1_000 >= act.startMs && (from + BOB.longS) * 1_000 <= act.endMs;
    if (!whole || s < from || s > from + BOB.longS) return;
    if (hash2(k, 6, this.visit.seed) > BOB.chance) return;
    const dip = Math.sin(((s - from) / BOB.longS) * Math.PI);
    pose.lift -= BOB.deepMm * dip;
    pose.pitch += 0.12 * dip;
    pose.tailPitch += 0.55 * dip;
    pose.wingLeft = pose.wingRight = 0.09 * dip;
  }

  #hop(act: BirdAct, t: number, pose: BirdPose): void {
    const { crouch, land, highMm } = HOP;
    const v = Math.min(1, Math.max(0, (t - crouch) / (land - crouch)));
    const turned = smoothstep(0, 0.6, t);
    pose.x = act.x + (act.toX - act.x) * v;
    pose.z = act.z + (act.toZ - act.z) * v;
    pose.yaw = act.yaw + (act.toYaw - act.yaw) * turned;
    const [from, to] = [this.#heightAt(act.x, act.z), this.#heightAt(act.toX, act.toZ)];
    const air = 4 * v * (1 - v);
    pose.y = from + (to - from) * v + highMm * air;
    const bent = bump(t, 0, crouch * 1.6) + bump(t, land - 0.06, 1);
    pose.lift -= 8 * bent;
    pose.pitch -= 0.3 * air + 0.12 * bent;
    pose.tuck = 0.3 * air;
    pose.tailPitch += 0.3 * air;
    pose.wingLeft = pose.wingRight = 0.12 * air;
  }

  /** Down to the ground, a second jab, then up to swallow. */
  #peck(act: BirdAct, t: number, pose: BirdPose): void {
    const down = Math.max(jab(t, 0.08, 0.2, 0.3), jab(t, 0.32, 0.42, 0.58));
    const stoop = Math.max(down, 0.55 * inside(t, 0.16, 0.24, 0.36, 0.5));
    const { x, z } = this.aim ?? { x: act.toX, z: act.toZ };
    const [dx, dz] = [x - act.x, z - act.z];
    const side = angleBetween(act.yaw, Math.atan2(dx, dz));
    const over = Math.sign(side) * Math.max(0, Math.abs(side) - PECK_SIDE);
    pose.yaw += over * smoothstep(0, 0.14, t) * smoothstep(1, 0.8, t);
    const [c, s] = [Math.cos(pose.yaw), Math.sin(pose.yaw)];
    pose.tipX = dx * c - dz * s;
    pose.tipZ = dx * s + dz * c;
    pose.tipY = this.#heightAt(x, z) - pose.y - 0.4;
    pose.tipYaw = Math.atan2(pose.tipX, pose.tipZ);
    pose.tipPitch = PECK_PITCH;
    pose.reach = stoop;
    pose.pitch += (-0.42 - pose.pitch) * stoop;
    pose.lift -= 6 * stoop;
    pose.tailPitch += 0.2 * stoop;
    const swallow = inside(t, 0.6, 0.68, 0.88, 0.98);
    pose.headPitch += 0.42 * swallow;
    const working = swallow * Math.max(0, Math.sin(t * 58));
    pose.beak = Math.max(0.55 * working, 0.4 * inside(t, 0.1, 0.17, 0.2, 0.3));
  }

  #arrive(act: BirdAct, t: number, s: number, pose: BirdPose): void {
    const from = this.#calm ? 0.8 : 0;
    const at = from + (1 - from) * t;
    arrivingAt(this.#ways, at, this.#here);
    arrivingAt(this.#ways, Math.min(1, at + LOOK_AHEAD), this.#next);
    const floor = this.#heightAt(act.x, act.z);
    const braking = smoothstep(0.84, 0.95, at);
    this.#fly(floor, 1 - braking, act.yaw, pose);
    const landed = smoothstep(0.95, 1, at);
    // It glides over the clearing, then beats its wings against the air as it lands.
    const gliding = inside(at, 0.3, 0.36, 0.5, 0.56);
    this.#beat(s, (1 - gliding) * (1 - landed), pose);
    const fold = 1 - smoothstep(0.965, 1, at);
    pose.wingLeft = pose.wingRight = fold;
    pose.pitch = 0.1 + 0.95 * braking * (1 - landed) + (STANDING.pitch - 0.1) * landed;
    pose.lift = STANDING.lift - 9 * bump(at, 0.955, 1);
    pose.tuck = 1 - smoothstep(0.82, 0.94, at);
    pose.tailFan = 0.25 * (1 - landed) + 0.75 * braking * (1 - landed);
    pose.tailPitch += -0.35 * braking * (1 - landed);
  }

  #leave(act: BirdAct, t: number, s: number, pose: BirdPose): void {
    const jump = 0.11;
    const crouched = bump(t, 0, jump * 1.4);
    pose.lift -= 9 * crouched;
    pose.pitch -= 0.25 * crouched;
    if (t <= jump) return;
    const air = (t - jump) / (1 - jump);
    leavingAt(this.#ways, air, this.#here);
    leavingAt(this.#ways, Math.min(1, air + LOOK_AHEAD), this.#next);
    this.#fly(this.#heightAt(act.x, act.z), smoothstep(0, 0.16, air), act.yaw, pose);
    const open = smoothstep(0, 0.05, air);
    pose.wingLeft = pose.wingRight = open;
    this.#beat(s, open, pose);
    pose.pitch = STANDING.pitch + (0.32 - STANDING.pitch) * smoothstep(0.05, 0.3, air);
    pose.tuck = smoothstep(0.03, 0.2, air);
    pose.tailFan = 0.6 * bump(air, 0, 0.35);
  }

  /** Puts it at `#here`, `free` 1 facing along its way … 0 facing `yaw`, banked into its turn. */
  #fly(floor: number, free: number, yaw: number, pose: BirdPose): void {
    const [here, next] = [this.#here, this.#next];
    pose.x = here[0] ?? 0;
    pose.y = floor + (here[1] ?? 0);
    pose.z = here[2] ?? 0;
    const [dx, dz] = [(next[0] ?? 0) - pose.x, (next[2] ?? 0) - pose.z];
    const along = Math.hypot(dx, dz) > 1e-3 ? Math.atan2(dx, dz) : yaw;
    const off = angleBetween(yaw, along);
    pose.yaw = yaw + off * free;
    pose.roll = -Math.max(-1.6, Math.min(1.6, off)) * BANK_PER_TURN * free;
  }

  /** The wings' beat, `strong` 0 (they are held still) … 1. */
  #beat(s: number, strong: number, pose: BirdPose): void {
    const phase = s * BEATS * Math.PI * 2;
    const beat = this.#calm ? 0 : strong;
    pose.flap = 0.12 + beat * (0.12 + 0.85 * Math.sin(phase));
    pose.sweep = beat * 0.28 * Math.cos(phase);
  }
}

/** It turns its head back to a wing and draws the feathers through its beak, then shakes itself. */
function preen(side: 1 | -1, t: number, s: number, pose: BirdPose): void {
  const busy = inAndOut(Math.min(1, t / 0.8), 0.14);
  const along = 0.5 + 0.5 * Math.sin(t * 17);
  const nibble = Math.sin(s * 55) * busy;
  pose.reach = busy;
  pose.tipX = side * (24 - 3 * along);
  pose.tipY = pose.lift + 17 - 6 * along + 0.8 * nibble;
  pose.tipZ = 6 - 15 * along;
  pose.tipYaw = side * (2.35 + 0.25 * along);
  pose.tipPitch = -0.9;
  pose.beak = busy * (0.12 + 0.12 * nibble);
  pose.lids = Math.max(pose.lids, 0.35 * busy);
  pose.fluff = Math.max(pose.fluff, 0.75 * busy);
  if (side > 0) pose.wingLeft = 0.13 * busy;
  else pose.wingRight = 0.13 * busy;
  pose.roll += side * 0.1 * busy;
  // A last shake puts every feather back in its place.
  const shake = bump(t, 0.82, 1);
  pose.roll += 0.17 * shake * Math.sin(s * 80);
  pose.headRoll += 0.3 * shake * Math.sin(s * 80 + 1);
  pose.fluff = Math.max(pose.fluff, shake);
  pose.wingLeft += 0.07 * shake;
  pose.wingRight += 0.07 * shake;
}

function sing(t: number, s: number, pose: BirdPose): void {
  const song = inAndOut(t, 0.08);
  const note = Math.max(0, Math.sin(s * 21) * 0.6 + Math.sin(s * 33.7) * 0.5);
  pose.headPitch += (0.38 + 0.06 * note) * song;
  pose.beak = song * (0.18 + 0.75 * note);
  pose.fluff = Math.max(pose.fluff, 0.45 * song);
  pose.pitch += 0.1 * song;
  pose.tailPitch -= 0.12 * song * note;
}

function sideOf(act: BirdAct, seed: number): 1 | -1 {
  return hash2(act.startMs, 8, seed) < 0.5 ? -1 : 1;
}

/** 0 at both ends, 1 between: up and down over `edge` of the way. */
function inAndOut(t: number, edge: number): number {
  return smoothstep(0, edge, t) * smoothstep(1, 1 - edge, t);
}

/** Up from `a` to `b`, 1 until `c`, down until `d`. */
function inside(t: number, a: number, b: number, c: number, d: number): number {
  return smoothstep(a, b, t) * smoothstep(d, c, t);
}

/** A smooth bump between `from` and `to`. */
function bump(t: number, from: number, to: number): number {
  return t <= from || t >= to ? 0 : Math.sin(((t - from) / (to - from)) * Math.PI);
}

/** Fast down to 1 at `hit`, slower back. */
function jab(t: number, from: number, hit: number, to: number): number {
  if (t <= from || t >= to) return 0;
  return t < hit ? ((t - from) / (hit - from)) ** 2 : smoothstep(to, hit, t);
}

function angleBetween(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}
