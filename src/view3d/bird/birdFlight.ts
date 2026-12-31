import type { BirdVisit } from '@domain/bird/BirdVisit';
import { hash2, smoothstep } from '../shapes/noise';

/** A point of the way in the air: x, height over the landing place, z (mm). */
type Point = readonly [x: number, high: number, z: number];

/** Where it comes from and goes to: this far and high (mm). */
const FAR = { mm: 1_500, high: 460 } as const;
const GONE = { mm: 1_700, high: 640 } as const;
/** The way in: over the clearing, round behind it, and down along the way it will face. */
const OVER = { aside: 70, high: 250 } as const;
const ROUND = { behind: 300, aside: 170, high: 270 } as const;
const FINAL = { behind: 130, high: 92 } as const;
/** It keeps clear of the big trunks by this angle (radians). */
const TRUNK_CLEAR = 0.32;
/** The shares of the time at which it is at the points of its way in. */
const TIMES_IN = [0, 0.36, 0.63, 0.86, 1] as const;

export interface FlightWays {
  readonly arrive: readonly Point[];
  readonly leave: readonly Point[];
}

/** The way this visit's bird comes and goes; `trunks`: what it flies round. */
export function flightWays(
  visit: BirdVisit,
  trunks: readonly { readonly x: number; readonly z: number }[],
): FlightWays {
  const [first, last] = [visit.acts[0], visit.acts.at(-1)];
  if (!first || !last) return { arrive: [], leave: [] };
  const from = clearAngle(visit.seed, 1, first.x, first.z, trunks);
  const [ahead, aside] = [facing(first.yaw), facing(first.yaw + Math.PI / 2)];
  const side = hash2(visit.seed, 5, 3) < 0.5 ? -1 : 1;
  const at = (behind: number, sideways: number, high: number): Point => [
    first.x - ahead[0] * behind + aside[0] * sideways * side,
    high,
    first.z - ahead[1] * behind + aside[1] * sideways * side,
  ];
  const far = facing(from);
  const to = facing(clearAngle(visit.seed, 2, last.x, last.z, trunks, last.yaw));
  return {
    arrive: [
      [first.x + far[0] * FAR.mm, FAR.high, first.z + far[1] * FAR.mm],
      at(0, -OVER.aside, OVER.high),
      at(ROUND.behind, ROUND.aside, ROUND.high),
      at(FINAL.behind, 0, FINAL.high),
      at(0, 0, 0),
    ],
    leave: [
      [last.x, 0, last.z],
      [last.x + to[0] * GONE.mm, GONE.high, last.z + to[1] * GONE.mm],
    ],
  };
}

function facing(yaw: number): readonly [number, number] {
  return [Math.sin(yaw), Math.cos(yaw)];
}

/** An angle drawn for this visit, turned on until no trunk stands in that way. */
function clearAngle(
  seed: number,
  salt: number,
  x: number,
  z: number,
  trunks: readonly { readonly x: number; readonly z: number }[],
  about?: number,
): number {
  const roll = hash2(seed, salt, 3);
  let angle = about === undefined ? roll * Math.PI * 2 : about + (roll - 0.5) * 1.2;
  for (let k = 0; k < 20; k++) {
    const blocked = trunks.some((trunk) => {
      const off = Math.atan2(trunk.x - x, trunk.z - z) - angle;
      return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < TRUNK_CLEAR;
    });
    if (!blocked) return angle;
    angle += TRUNK_CLEAR;
  }
  return angle;
}

/** Where it is on its way in at `t` (0 … 1), into `out`. */
export function arrivingAt({ arrive }: FlightWays, t: number, out: Float64Array): void {
  const last = arrive.length - 1;
  let k = 0;
  while (k < last - 1 && t > (TIMES_IN[k + 1] ?? 1)) k++;
  const [from, to] = [TIMES_IN[k] ?? 0, TIMES_IN[k + 1] ?? 1];
  const s = Math.min(1, Math.max(0, (t - from) / (to - from)));
  for (let axis = 0; axis < 3; axis++) {
    const b = arrive[k]?.[axis] ?? 0;
    const c = arrive[k + 1]?.[axis] ?? 0;
    // Its speed at the points, by the time to its neighbours; it comes to rest at the last.
    const vb = speedAt(arrive, k, axis) * (to - from);
    const vc = speedAt(arrive, k + 1, axis) * (to - from);
    const s2 = s * s;
    const s3 = s2 * s;
    out[axis] =
      b * (2 * s3 - 3 * s2 + 1) + vb * (s3 - 2 * s2 + s) + c * (3 * s2 - 2 * s3) + vc * (s3 - s2);
  }
}

function speedAt(points: readonly Point[], k: number, axis: number): number {
  const last = points.length - 1;
  if (k >= last) return 0;
  const [before, after] = [Math.max(0, k - 1), k + 1];
  const span = (TIMES_IN[after] ?? 1) - (TIMES_IN[before] ?? 0);
  return ((points[after]?.[axis] ?? 0) - (points[before]?.[axis] ?? 0)) / span;
}

/**
 * Before it lands it goes round over the clearing so many times, in circles this wide and this
 * high; it comes there and goes off again in these shares of the time.
 */
const CIRCLES = { times: 6.5, wideMm: 165, high: 215, comes: 0.1, goes: 0.86 } as const;

/**
 * Where the hungry bird is as it circles over the clearing, `t` 0 … 1 of that time, into `out`:
 * from afar over the place where it will land, round and round, and off again to where the way in
 * begins.
 */
export function circlingAt({ arrive }: FlightWays, t: number, out: Float64Array): void {
  const [far, to] = [arrive[0], arrive.at(-1)];
  if (!far || !to) return;
  const { times, wideMm, high, comes, goes } = CIRCLES;
  const off = 1 - smoothstep(0, comes, t) + smoothstep(goes, 1, t);
  const angle = t * times * Math.PI * 2;
  const wide = wideMm * (1 - off);
  out[0] = to[0] + (far[0] - to[0]) * off + Math.sin(angle) * wide;
  out[1] = high + (far[1] - high) * off + 25 * (1 - off) * Math.sin(angle * 0.37);
  out[2] = to[2] + (far[2] - to[2]) * off + Math.cos(angle) * wide;
}

/** Where it is on its way out at `t` (0 … 1): off faster and faster, and up. */
export function leavingAt({ leave }: FlightWays, t: number, out: Float64Array): void {
  const [from, to] = [leave[0], leave[1]];
  const along = 0.35 * t + 0.65 * t * t;
  const up = Math.sin((Math.min(1, t * 1.15) * Math.PI) / 2) ** 1.3;
  for (let axis = 0; axis < 3; axis++) {
    const share = axis === 1 ? up : along;
    out[axis] = (from?.[axis] ?? 0) + ((to?.[axis] ?? 0) - (from?.[axis] ?? 0)) * share;
  }
}
