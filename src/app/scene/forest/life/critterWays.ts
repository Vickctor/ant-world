import type { WeatherKind } from '@domain/climate/Weather';
import type { UndergrowthState } from '@view3d/scene/undergrowthYear';
import { LADYBIRD_STEP_MM } from './critterShapes';
import type { Home } from './homes';

/** The forest's small animals nobody minds (M7-04): neither the ants nor the game's rules. */
export const CRITTERS = ['butterfly', 'ladybird', 'snail'] as const;
export type CritterKind = (typeof CRITTERS)[number];

/** Where an animal is and how it holds itself. */
export interface CritterPose {
  x: number;
  /** Over its ground (a crawling one) or in the world (a butterfly), mm. */
  y: number;
  z: number;
  yaw: number;
  /** How far a butterfly's wings are up, or where a crawling one's legs are in their step (rad). */
  wings: number;
}

/** A butterfly flies on to another blossom this often (s), this share of the time in the air. */
const FLIGHT = { cycleS: 9, air: 0.55, archMm: 45, loopMm: 34, flutterMm: 6 } as const;
const BEATS_PER_S = 7;
/** How the crawling ones go about their home: this often to a new place, this far from it. */
const CRAWL = {
  stepMm: LADYBIRD_STEP_MM,
  ladybird: { cycleS: 6, walk: 0.6, reachMm: 30 },
  snail: { cycleS: 70, walk: 0.85, reachMm: 26 },
} as const;
/** A step along the way, for its heading. */
const AHEAD = 0.004;

/** The butterfly numbered `seed` at `t` seconds, going from blossom to blossom of `stops`. */
export function butterflyAt(
  stops: readonly Home[],
  seed: number,
  t: number,
  out: CritterPose,
): CritterPose {
  const own = noise(seed, 0);
  const turns = t / FLIGHT.cycleS + own * 7;
  const n = Math.floor(turns);
  const from = stops[Math.floor(noise(seed, n) * stops.length)] ?? stops[0];
  const to = stops[Math.floor(noise(seed, n + 1) * stops.length)] ?? stops[0];
  if (!from || !to) return out;
  const s = Math.min(1, (turns - n) / FLIGHT.air);
  const around = noise(seed, n + 0.5) * Math.PI * 2;
  const before = Math.min(s, 1 - AHEAD);
  flyTo(from, to, before + AHEAD, around, out);
  const [nx, nz] = [out.x, out.z];
  flyTo(from, to, before, around, out);
  out.yaw = Math.atan2(nz - out.z, nx - out.x);
  if (s < 1) {
    const up = Math.sin(Math.PI * s);
    out.y += up * FLIGHT.flutterMm * Math.sin(t * 6.1 + own * 9);
    out.wings = 0.25 + Math.sin(t * Math.PI * 2 * BEATS_PER_S + own * 9);
    return out;
  }
  out.x = to.x;
  out.y = to.y;
  out.z = to.z;
  out.wings = 0.85 + 0.4 * Math.sin(t * 1.3 + own * 9);
  return out;
}

/** The place at `s` (0 … 1) of the way, swinging out in a loop and up in an arch. */
function flyTo(from: Home, to: Home, s: number, around: number, out: CritterPose): void {
  const eased = s * s * (3 - 2 * s);
  const wide = Math.sin(Math.PI * s);
  const loop = wide * FLIGHT.loopMm;
  const angle = around + s * Math.PI * 2;
  out.x = from.x + (to.x - from.x) * eased + Math.cos(angle) * loop;
  out.y = from.y + (to.y - from.y) * eased + wide * FLIGHT.archMm;
  out.z = from.z + (to.z - from.z) * eased + Math.sin(angle) * loop;
}

/** The crawling animal numbered `seed` at `t` seconds, about its home; `y` stays 0, the ground. */
export function crawlerAt(
  kind: 'ladybird' | 'snail',
  { x, z }: Home,
  seed: number,
  t: number,
  out: CritterPose,
): CritterPose {
  const { cycleS, walk, reachMm } = CRAWL[kind];
  const turns = t / cycleS + noise(seed, 0) * 7;
  const n = Math.floor(turns);
  const s = Math.min(1, (turns - n) / walk);
  const [ax, az] = [offset(seed, n, reachMm), offset(seed + 1, n, reachMm)];
  const [bx, bz] = [offset(seed, n + 1, reachMm), offset(seed + 1, n + 1, reachMm)];
  out.x = x + ax + (bx - ax) * s;
  out.y = 0;
  out.z = z + az + (bz - az) * s;
  out.yaw = Math.atan2(bz - az, bx - ax);
  // The legs of the way gone so far (`CritterMaterial`).
  out.wings = (Math.hypot(bx - ax, bz - az) * s * Math.PI) / (2 * CRAWL.stepMm);
  return out;
}

function offset(seed: number, n: number, reachMm: number): number {
  return (noise(seed, n) * 2 - 1) * reachMm;
}

/** How many of each kind are about, 0 … 1 (`CRITTERS`' order), written into `out`. */
export function critterShares(
  now: {
    readonly undergrowth: UndergrowthState;
    /** How bright the sun shines, 0 … 1. */
    readonly sun: number;
    readonly weather: WeatherKind | null;
    readonly dew: number;
  },
  out: Float64Array,
): Float64Array {
  const { undergrowth, sun, weather, dew } = now;
  const wet = weather === 'rain' || weather === 'snow';
  const dry = weather === 'drought' || weather === 'heat';
  // Butterflies need the sun and flowers; ladybirds the flowers; snails the damp.
  out[0] = wet ? 0 : undergrowth.flower * sun;
  out[1] = undergrowth.flower * (0.25 + 0.75 * sun) * (wet ? 0.3 : 1);
  const damp = weather === 'rain' || dew > 0.3 ? 1 : 0.45;
  out[2] = weather === 'snow' ? 0 : undergrowth.fern * (dry ? 0.1 : damp);
  return out;
}

/** An even number from 0 up to 1 for the pair (a, b), always the same. */
export function noise(a: number, b: number): number {
  const v = Math.sin((a % 65_521) * 12.9898 + b * 78.233) * 43_758.5453;
  return v - Math.floor(v);
}
