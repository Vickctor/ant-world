import { copyHash } from '@view3d/assets/bakeCopies';
import { smoothstep } from '@view3d/shapes/noise';

/** Where a winged ant is, mm from the doorway; `y` over the ground. */
export interface AlatePlace {
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** It walks now (0: it stands). */
  pace: number;
}

/** They spread so far round the doorway (mm), coming out one after the other (ms). */
const RING_MM = { from: 9, to: 62 } as const;
const COMES_MS = 90_000;
const WALKS_MS = 9_000;
/** Then each wanders about its place. */
const ROAM = { mm: 5, ms: 7_000 } as const;
/** In the air: the climb's first seconds (ms), its speed and how high they are out of sight (mm). */
export const AIR_MS = 18_000;
const RISE_MM = 380;
const DRIFT_MM = 420;
const LOOP_MM = 48;

/** The `k`th on the ground, `ms` after they began to come out; false while it is still inside. */
export function onGround(k: number, ms: number, out: AlatePlace): boolean {
  const since = ms - copyHash(k, 1) * COMES_MS;
  if (since < 0) return false;
  const angle = copyHash(k, 2) * Math.PI * 2;
  const reach = RING_MM.from + Math.sqrt(copyHash(k, 3)) * (RING_MM.to - RING_MM.from);
  const went = smoothstep(0, WALKS_MS, since);
  const turn = (since / ROAM.ms) * (0.6 + copyHash(k, 4)) + k;
  const roam = went * ROAM.mm;
  out.x = Math.cos(angle) * reach * went + Math.cos(turn) * roam;
  out.z = Math.sin(angle) * reach * went + Math.sin(turn * 1.3) * roam;
  out.y = 0;
  const arrived = since > WALKS_MS;
  out.yaw = arrived ? -turn - Math.PI / 2 : -angle;
  out.pace = arrived ? 0.35 : 1;
  return true;
}

/** The winged ants of the nests around: so many at once, this far from the doorway (mm). */
export const NEIGHBOURS = 150;
const AROUND_MM = { from: 70, to: 400 } as const;
/** Each place sends one up again after so long (ms). */
const AGAIN_MS = AIR_MS * 1.25;

/** Where the `n`th from the nests around takes off; how long ago (ms), below 0: not yet. */
export function neighbour(n: number, ms: number, out: AlatePlace): number {
  const turn = (ms - copyHash(n, 21) * AGAIN_MS) / AGAIN_MS;
  const round = Math.floor(turn);
  const k = n + round * NEIGHBOURS;
  const angle = copyHash(k, 22) * Math.PI * 2;
  const reach = AROUND_MM.from + Math.sqrt(copyHash(k, 23)) * (AROUND_MM.to - AROUND_MM.from);
  out.x = Math.cos(angle) * reach;
  out.z = Math.sin(angle) * reach;
  out.y = 0;
  return round < 0 ? -1 : (turn - round) * AGAIN_MS;
}

/** From `from` up into the air, `ms` after it took off: a widening loop with the wind. */
export function inAir(k: number, ms: number, from: AlatePlace, out: AlatePlace): void {
  const t = Math.max(0, ms) / 1_000;
  const share = Math.min(1, ms / AIR_MS);
  const way = 0.7 + copyHash(k, 5) * 1.1;
  const loop = t * (1.5 + copyHash(k, 6)) + k;
  const wide = LOOP_MM * smoothstep(0, 1, share * 2);
  const drift = DRIFT_MM * share * share;
  out.x = from.x + Math.cos(way) * drift + (Math.cos(loop) - Math.cos(k)) * wide;
  out.z = from.z + Math.sin(way) * drift + (Math.sin(loop) - Math.sin(k)) * wide;
  out.y = from.y + RISE_MM * share * share;
  out.yaw = -(loop + Math.PI / 2);
  out.pace = 0;
}
