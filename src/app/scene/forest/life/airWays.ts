import type { CritterPose } from './CritterPose';
import type { Home } from './homes';
import { noise } from './noise';

/** A dragonfly hangs in the air, then darts on: how often (s), how fast, how far and how high (mm). */
const HAWK = { cycleS: 2.6, dart: 0.17, reachMm: 150, lowMm: 45, highMm: 125, bobMm: 2.5 } as const;
const HAWK_BEATS = 19;
/** A swarm of midges: its middle over the ground, its half breadth and height (mm). */
const SWARM = { overMm: 98, wideMm: 42, tallMm: 44 } as const;
/** A firefly winds slowly over the grass (mm). */
const GLIDE = { overMm: 34, tallMm: 52, wideMm: 150 } as const;
export type AirKind = 'dragonfly' | 'midges' | 'firefly';

/** The one numbered `seed` over `home` at `t` seconds. */
export function overAt(
  kind: AirKind,
  home: Home,
  seed: number,
  t: number,
  out: CritterPose,
): CritterPose {
  if (kind === 'dragonfly') return hawkAt(home, seed, t, out);
  return kind === 'midges' ? midgeAt(home, seed, t, out) : glideAt(home, seed, t, out);
}

/** Its catch is before its head, a little under it (mm); and until when in a cycle it is still being eaten. */
const CATCH = { share: 0.08, aheadMm: 11, underMm: 1.2, eatenAt: 0.6, seenFrom: 0.4 } as const;

/**
 * The fly the dragonfly numbered `seed` is after at `t` seconds, into `out` (MV-06): now and then
 * one hangs where it darts next, and it has it as it gets there. Null: none about.
 */
export function hawkPreyAt(
  home: Home,
  seed: number,
  t: number,
  out: CritterPose,
): 'flies' | 'caught' | null {
  const turns = t / HAWK.cycleS + noise(seed, 0) * 7;
  const n = Math.floor(turns);
  const s = turns - n;
  if (s >= HAWK.dart && s < CATCH.eatenAt && flyComes(seed, n)) {
    beforeHawk(home, seed, t, out);
    return 'caught';
  }
  const next = s < HAWK.dart ? n : n + 1;
  if ((next > n && s < CATCH.seenFrom) || !flyComes(seed, next)) return null;
  // Where the dart ends: the dragonfly's own place then.
  beforeHawk(home, seed, (next + HAWK.dart - noise(seed, 0) * 7) * HAWK.cycleS, out);
  out.x += 5 * Math.sin(t * 5.3);
  out.y += 4 * Math.sin(t * 7.1);
  out.wings = 0.3 + 0.8 * Math.sin(t * 90);
  return 'flies';
}

/** Just before the head of the one numbered `seed`, and across it. */
function beforeHawk(home: Home, seed: number, t: number, out: CritterPose): void {
  hawkAt(home, seed, t, out);
  out.x += CATCH.aheadMm * Math.cos(out.yaw);
  out.z += CATCH.aheadMm * Math.sin(out.yaw);
  out.y -= CATCH.underMm;
  out.yaw += 1.2;
}

/** Whether a fly hangs where the dragonfly's dart number `dart` ends. */
const flyComes = (seed: number, dart: number) => noise(seed + 41, dart) < CATCH.share;

function hawkAt(home: Home, seed: number, t: number, out: CritterPose): CritterPose {
  const turns = t / HAWK.cycleS + noise(seed, 0) * 7;
  const n = Math.floor(turns);
  const s = Math.min(1, (turns - n) / HAWK.dart);
  const eased = s * s * (3 - 2 * s);
  const place = (k: number, salt: number) => noise(seed + salt, k) * 2 - 1;
  const high = (k: number) => HAWK.lowMm + noise(seed + 29, k) * (HAWK.highMm - HAWK.lowMm);
  const [ax, az] = [place(n, 0) * HAWK.reachMm, place(n, 13) * HAWK.reachMm];
  const [bx, bz] = [place(n + 1, 0) * HAWK.reachMm, place(n + 1, 13) * HAWK.reachMm];
  out.x = home.x + ax + (bx - ax) * eased;
  out.z = home.z + az + (bz - az) * eased;
  out.y = home.y + high(n) + (high(n + 1) - high(n)) * eased + HAWK.bobMm * Math.sin(t * 3.7);
  out.yaw = Math.atan2(bz - az, bx - ax);
  out.wings = 0.1 + 0.45 * Math.sin(t * Math.PI * 2 * HAWK_BEATS);
  return out;
}

/** Up in a rush and slowly down again, each to its own time: the swarm dances on the spot. */
function midgeAt(home: Home, seed: number, t: number, out: CritterPose): CritterPose {
  const [a, b, c] = [noise(seed, 1), noise(seed, 2), noise(seed, 3)];
  const sway = (k: number, own: number) =>
    0.7 * Math.sin(t * (1.1 + own * 1.7) + own * 40 + k) + 0.3 * Math.sin(t * 4.3 + own * 17 + k);
  const drift = 14 * Math.sin(t * 0.21 + home.seed);
  out.x = home.x + drift + SWARM.wideMm * sway(0, a);
  out.z = home.z + SWARM.wideMm * sway(1.9, b);
  out.y = home.y + SWARM.overMm + SWARM.tallMm * sway(3.1, c) + 9 * Math.sin(t * 0.5 + home.seed);
  out.yaw = a * 6.3 + t * (b - 0.5) * 3;
  out.wings = 0.3 + 0.8 * Math.sin(t * 90 + a * 9);
  return out;
}

function glideAt(home: Home, seed: number, t: number, out: CritterPose): CritterPose {
  const [a, b] = [noise(seed, 1) * 9, noise(seed, 2) * 9];
  const { overMm, tallMm, wideMm } = GLIDE;
  out.x = home.x + wideMm * (0.65 * Math.sin(t * 0.23 + a) + 0.35 * Math.sin(t * 0.61 + b));
  out.z = home.z + wideMm * (0.65 * Math.cos(t * 0.19 + b) + 0.35 * Math.sin(t * 0.53 + a));
  out.y = home.y + overMm + tallMm * (0.5 + 0.5 * Math.sin(t * 0.37 + a + b));
  out.yaw = t * 0.3 + a;
  out.wings = 0.3 + 0.7 * Math.sin(t * 70 + a);
  return out;
}

/** How brightly a firefly glows, 0 … 1: it lights up slowly, and goes dark for a while. */
export function glowAt(seed: number, t: number): number {
  const wave = Math.sin(t * (0.5 + 0.3 * noise(seed, 5)) + noise(seed, 6) * 30);
  const s = Math.min(1, Math.max(0, (wave + 0.45) / 0.7));
  return s * s * (3 - 2 * s);
}
