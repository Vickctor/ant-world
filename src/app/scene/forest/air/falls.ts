import { noise } from '../life/noise';

/** What comes down or drifts by, one at a time (MV-03). */
export const FALLS = ['leaf', 'acorn', 'fluff', 'drop'] as const;
export type FallKind = (typeof FALLS)[number];

/** How long each is on its way and lies there after (s), and from how high it comes (mm). */
export const FALL_WAYS: Readonly<
  Record<FallKind, { readonly airS: number; readonly liesS: number; readonly fromMm: number }>
> = {
  leaf: { airS: 6.5, liesS: 9, fromMm: 430 },
  acorn: { airS: 0.75, liesS: 24, fromMm: 620 },
  fluff: { airS: 15, liesS: 0, fromMm: 120 },
  // It hangs first: `airS` has its growing and rolling too.
  drop: { airS: 3.4, liesS: 0.12, fromMm: 0 },
};
/** The last of its time a thing takes to go (s). */
const FADE_S = 1.2;
/** The drop grows until this share of its way, and rolls to the rim until that. */
const DROP = { grown: 0.55, rolled: 0.93, rollMm: 7 } as const;
const BOUNCE = { afterS: 0.32, highMm: 34, rollMm: 26 } as const;

export interface Fall {
  readonly kind: FallKind;
  /** Where it comes down, or a drop hangs (mm). */
  x: number;
  z: number;
  groundY: number;
  /** How high over the ground it starts (mm). */
  highMm: number;
  seed: number;
  /** How long ago it began (s); none is under way below 0. */
  ageS: number;
}

export interface FallPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** How far a leaf's halves are up (rad). */
  fold: number;
  size: number;
}

/** Whether it has come to its end. */
export function isOver({ kind, ageS }: Fall): boolean {
  return ageS >= FALL_WAYS[kind].airS + FALL_WAYS[kind].liesS;
}

/** Where `fall` is now, written into `out`; `wind` 0 … 1. */
export function fallAt(fall: Fall, wind: number, out: FallPose): FallPose {
  const { kind, x, z, groundY, seed, ageS } = fall;
  const { airS, liesS } = FALL_WAYS[kind];
  out.x = x;
  out.y = groundY;
  out.z = z;
  out.yaw = noise(seed, 1) * 6.3;
  out.fold = 0.12;
  const left = airS + liesS - ageS;
  out.size = (0.8 + 0.5 * noise(seed, 2)) * Math.min(1, Math.max(0, left / FADE_S));
  const s = Math.min(1, ageS / airS);
  if (kind === 'leaf') leafAt(fall, s, wind, out);
  else if (kind === 'acorn') acornAt(fall, s, out);
  else if (kind === 'fluff') fluffAt(fall, wind, out);
  else dropAt(fall, s, out);
  return out;
}

/** It rocks to and fro and turns, ever nearer the place where it lies down. */
function leafAt({ highMm, seed, ageS }: Fall, s: number, wind: number, out: FallPose): void {
  const up = 1 - s;
  const rock = ageS * (2.1 + noise(seed, 3)) + seed;
  const wide = Math.min(1, up * 6);
  const carried = up * (90 + 160 * wind);
  out.x += -0.8 * carried + Math.sin(rock) * 34 * wide;
  out.z += -0.55 * carried + Math.sin(rock * 0.7 + 1) * 26 * wide;
  out.y += up * highMm + 7 * wide * Math.abs(Math.cos(rock));
  out.yaw += up * 14 * (noise(seed, 4) - 0.5);
  out.fold = 0.12 + wide * (0.4 + 0.3 * Math.sin(rock * 2));
}

/** Straight down, then two hops and a short roll. */
function acornAt({ highMm, seed, ageS }: Fall, s: number, out: FallPose): void {
  if (s < 1) {
    out.y += highMm * (1 - s * s);
    out.yaw += s * 3;
    return;
  }
  const hops = (ageS - FALL_WAYS.acorn.airS) / BOUNCE.afterS;
  const away = noise(seed, 5) * 6.3;
  const rolled = 1 - Math.exp(-hops);
  out.x += Math.cos(away) * BOUNCE.rollMm * rolled;
  out.z += Math.sin(away) * BOUNCE.rollMm * rolled;
  const high = hops < 1 ? BOUNCE.highMm : hops < 2 ? BOUNCE.highMm * 0.25 : 0;
  out.y += high * Math.abs(Math.sin(Math.PI * hops));
  out.yaw += 3 + rolled * 2;
}

/** It drifts by on the breeze, up and down, and comes and goes in the air. */
function fluffAt({ highMm, seed, ageS }: Fall, wind: number, out: FallPose): void {
  const pace = 22 + 60 * wind;
  const along = ageS - FALL_WAYS.fluff.airS / 2;
  out.x += along * pace * 0.8;
  out.z += along * pace * 0.55 + 16 * Math.sin(ageS * 0.7 + seed);
  out.y += highMm + 26 * Math.sin(ageS * 0.9 + seed) + 9 * Math.sin(ageS * 2.3);
  out.yaw += ageS * 0.8;
  out.size *= Math.min(1, ageS / FADE_S);
}

/** On a blossom it swells, rolls to the rim, and falls. */
function dropAt({ highMm, seed }: Fall, s: number, out: FallPose): void {
  const grown = Math.min(1, s / DROP.grown);
  const rolled = Math.min(1, Math.max(0, (s - DROP.grown) / (DROP.rolled - DROP.grown))) ** 2;
  const fallen = Math.max(0, (s - DROP.rolled) / (1 - DROP.rolled));
  const away = noise(seed, 5) * 6.3;
  out.x += Math.cos(away) * DROP.rollMm * rolled;
  out.z += Math.sin(away) * DROP.rollMm * rolled;
  out.y += highMm * (1 - fallen * fallen) + 1.2 - 1.2 * rolled;
  out.size = (2.2 + 1.6 * noise(seed, 2)) * (s < 1 ? 0.25 + 0.75 * grown : 1.7);
}
