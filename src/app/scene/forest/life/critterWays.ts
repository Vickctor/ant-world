import type { CritterPose } from './CritterPose';
import { LADYBIRD_STEP_MM } from './critterShapes';
import type { Home } from './homes';
import { noise } from './noise';

/** How one goes from blossom to blossom. */
interface Flight {
  /** It flies on this often (s), this share of the time in the air. */
  readonly cycleS: number;
  readonly air: number;
  readonly archMm: number;
  readonly loopMm: number;
  readonly flutterMm: number;
  readonly beatsPerS: number;
  /** Its wings on a blossom, and how far they go up and down there (rad). */
  readonly folded: number;
  readonly fans: number;
}

const FLIGHTS = {
  butterfly: {
    ...{ cycleS: 9, air: 0.55, archMm: 45, loopMm: 34, flutterMm: 6 },
    ...{ beatsPerS: 7, folded: 0.85, fans: 0.4 },
  },
  // Heavy and straight, and long at a blossom; the wings are a blur.
  bumblebee: {
    ...{ cycleS: 8, air: 0.34, archMm: 30, loopMm: 12, flutterMm: 1.6 },
    ...{ beatsPerS: 23, folded: 0.12, fans: 0.03 },
  },
  bee: {
    ...{ cycleS: 6, air: 0.36, archMm: 24, loopMm: 9, flutterMm: 2.2 },
    ...{ beatsPerS: 27, folded: 0.1, fans: 0.04 },
  },
} as const satisfies Record<string, Flight>;
export type BlossomFlyer = keyof typeof FLIGHTS;

/** How the crawling ones go about their home: this often to a new place, this far from it. */
const CRAWL = {
  stepMm: LADYBIRD_STEP_MM,
  ladybird: { cycleS: 6, walk: 0.6, reachMm: 30 },
  snail: { cycleS: 70, walk: 0.85, reachMm: 26 },
} as const;
/** …and those that never stop, on a winding way round it: how far, and how fast (mm/s). */
const ROAM = {
  earthworm: { reachMm: 34, pace: 2.6, gaitMm: 9 },
  woodlice: { reachMm: 22, pace: 5, gaitMm: 1.3 },
  millipede: { reachMm: 30, pace: 6, gaitMm: 2.4 },
} as const;
export type Roamer = keyof typeof ROAM;
/** A step along the way, for its heading. */
const AHEAD = 0.004;

/** The `kind` numbered `seed` at `t` seconds, going from blossom to blossom of `stops`. */
export function flitAt(
  kind: BlossomFlyer,
  stops: readonly Home[],
  seed: number,
  t: number,
  out: CritterPose,
): CritterPose {
  const flight: Flight = FLIGHTS[kind];
  const own = noise(seed, 0);
  const turns = t / flight.cycleS + own * 7;
  const n = Math.floor(turns);
  const from = stops[Math.floor(noise(seed, n) * stops.length)] ?? stops[0];
  const to = stops[Math.floor(noise(seed, n + 1) * stops.length)] ?? stops[0];
  if (!from || !to) return out;
  const s = Math.min(1, (turns - n) / flight.air);
  const around = noise(seed, n + 0.5) * Math.PI * 2;
  const before = Math.min(s, 1 - AHEAD);
  flyTo(flight, from, to, before + AHEAD, around, out);
  const [nx, nz] = [out.x, out.z];
  flyTo(flight, from, to, before, around, out);
  out.yaw = Math.atan2(nz - out.z, nx - out.x);
  if (s < 1) {
    const up = Math.sin(Math.PI * s);
    out.y += up * flight.flutterMm * Math.sin(t * 6.1 + own * 9);
    out.wings = 0.25 + Math.sin(t * Math.PI * 2 * flight.beatsPerS + own * 9);
    return out;
  }
  out.x = to.x;
  out.y = to.y;
  out.z = to.z;
  out.wings = flight.folded + flight.fans * Math.sin(t * 1.3 + own * 9);
  return out;
}

/** The place at `s` (0 … 1) of the way, swinging out in a loop and up in an arch. */
function flyTo(
  { loopMm, archMm }: Flight,
  from: Home,
  to: Home,
  s: number,
  around: number,
  out: CritterPose,
): void {
  const eased = s * s * (3 - 2 * s);
  const wide = Math.sin(Math.PI * s);
  const loop = wide * loopMm;
  const angle = around + s * Math.PI * 2;
  out.x = from.x + (to.x - from.x) * eased + Math.cos(angle) * loop;
  out.y = from.y + (to.y - from.y) * eased + wide * archMm;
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

/** The long ones that wind their way without a halt (MV-03): no sharp turns, so none jumps. */
export function roamerAt(
  kind: Roamer,
  { x, z }: Home,
  seed: number,
  t: number,
  out: CritterPose,
): CritterPose {
  const { reachMm, pace, gaitMm } = ROAM[kind];
  const phase = noise(seed, 0) * Math.PI * 2;
  const turned = noise(seed, 1) < 0.5 ? 1 : -1;
  const wide = reachMm * (0.7 + 0.6 * noise(seed, 2));
  // Round an oval whose axis turns slowly: its speed is even to a third.
  const a = turned * (t * (pace / wide)) + phase;
  const lean = a * 0.23 + phase * 3;
  const [cos, sin] = [Math.cos(lean), Math.sin(lean)];
  const [u, v] = [Math.cos(a) * wide, Math.sin(a) * wide * 0.72];
  const du = turned * (-Math.sin(a) * wide - 0.23 * v);
  const dv = turned * (Math.cos(a) * wide * 0.72 + 0.23 * u);
  out.x = x + u * cos - v * sin;
  out.y = 0;
  out.z = z + u * sin + v * cos;
  out.yaw = Math.atan2(du * sin + dv * cos, du * cos - dv * sin);
  out.wings = (t * pace * Math.PI) / gaitMm;
  return out;
}
