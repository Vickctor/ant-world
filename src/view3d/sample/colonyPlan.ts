import type { WayPoint } from './AntPath';
import { BRANCHES, CHAMBERS, SHAFT } from './stage';

/** Who is where in the sample nest: a hand-set moment of the colony's day. */
const garden = (x: number, z: number): WayPoint => ({ side: 'garden', at: [x, z] });
const nest = (x: number, y: number): WayPoint => ({ side: 'nest', at: [x, y] });
const line = (points: readonly (readonly [number, number])[]): WayPoint[] =>
  points.map(([x, y]) => nest(x, y));

const TRAIL = [
  garden(-52, -160),
  garden(-36, -120),
  garden(-30, -84),
  garden(-13, -48),
  garden(-3, -24),
  garden(0, -9),
];
const EAST = [garden(74, -30), garden(48, -34), garden(24, -24), garden(6, -12), garden(1, -9)];

const TRAIL_HALF_MM = 5.5;

/** Whether a place in the garden lies on one of the ants' trails. */
export function onTrail(x: number, z: number): boolean {
  return [TRAIL, EAST].some((trail) =>
    trail.some((point, i) => {
      const next = trail[i + 1];
      if (!next) return false;
      const [dx, dz] = [next.at[0] - point.at[0], next.at[1] - point.at[1]];
      const t = ((x - point.at[0]) * dx + (z - point.at[1]) * dz) / (dx * dx + dz * dz);
      const s = Math.min(1, Math.max(0, t));
      return Math.hypot(x - point.at[0] - dx * s, z - point.at[1] - dz * s) < TRAIL_HALF_MM;
    }),
  );
}

export interface Walkway {
  readonly points: readonly WayPoint[];
  readonly lane: number;
  readonly ants: number;
  readonly back: boolean;
}

export const WALKWAYS: readonly Walkway[] = [
  { points: [...TRAIL, ...line(SHAFT)], lane: 2.1, ants: 13, back: false },
  { points: [...TRAIL, ...line(SHAFT)], lane: -2.1, ants: 12, back: true },
  {
    points: [...EAST, ...line(SHAFT.slice(0, 4)), ...line(BRANCHES.brood)],
    lane: 0.8,
    ants: 6,
    back: false,
  },
  { points: [...line(SHAFT.slice(0, 3)), ...line(BRANCHES.store)], lane: 0, ants: 3, back: true },
  { points: [...line(SHAFT.slice(2, 5)), ...line(BRANCHES.eggs)], lane: 0, ants: 3, back: false },
];

/** A standing ant: its place in the nest and the way it faces (radians from +x, up is π/2). */
export interface Resident {
  readonly at: readonly [number, number];
  readonly facing: number;
}

const { brood, eggs, queen, store } = CHAMBERS;

export const QUEEN: Resident = { at: [queen.x + 1, queen.y - 1], facing: 0.25 };

export const RESIDENTS: readonly Resident[] = [
  { at: [queen.x + 11, queen.y + 1.5], facing: 3.3 },
  { at: [queen.x + 4, queen.y + 5.2], facing: -1.9 },
  { at: [queen.x - 5, queen.y + 4.2], facing: -1.1 },
  { at: [queen.x - 12, queen.y - 1], facing: 0.1 },
  { at: [queen.x + 5, queen.y - 5], facing: 2.0 },
  { at: [brood.x - 8, brood.y + 1.6], facing: -0.7 },
  { at: [brood.x + 1, brood.y + 3.8], facing: -1.5 },
  { at: [brood.x + 11, brood.y + 0.8], facing: 3.6 },
  { at: [eggs.x + 5, eggs.y + 2.6], facing: 3.9 },
  { at: [eggs.x - 7, eggs.y + 1.4], facing: -0.6 },
  { at: [store.x - 4, store.y + 1.6], facing: 0.4 },
];

export interface BroodHeap {
  readonly kind: 'egg' | 'larva' | 'cocoon';
  readonly at: readonly [number, number];
  readonly spread: readonly [number, number];
  readonly count: number;
}

export const HEAPS: readonly BroodHeap[] = [
  { kind: 'larva', at: [brood.x - 1, brood.y - 2.6], spread: [8, 2.4], count: 22 },
  { kind: 'cocoon', at: [brood.x + 12, brood.y - 2], spread: [3.6, 2], count: 7 },
  { kind: 'egg', at: [eggs.x - 1, eggs.y - 1.8], spread: [4.2, 1.7], count: 64 },
  { kind: 'egg', at: [queen.x - 9, queen.y - 3.4], spread: [1.7, 1], count: 16 },
  { kind: 'larva', at: [eggs.x + 7, eggs.y - 1.6], spread: [2.4, 1.2], count: 5 },
];
