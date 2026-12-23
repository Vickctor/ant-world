import type { Vector3 } from '../gfx/three';
import { fbm2, noise2, smoothstep } from '../shapes/noise';

/**
 * The ground of the sample scene, in mm: a garden patch cut open along z = 0, with the nest in
 * the cut face below it. Both are height fields, so a foot finds the ground with one look-up:
 * the garden's height over (x, z ≤ 0) and the nest's depth behind the cut over (x, y).
 */
export const STAGE = { halfWidth: 170, back: 230, depth: 150 } as const;

export interface Chamber {
  readonly x: number;
  readonly y: number;
  readonly rx: number;
  readonly ry: number;
}

export const CHAMBERS = {
  store: { x: -34, y: -24, rx: 15, ry: 7 },
  brood: { x: 33, y: -39, rx: 19, ry: 8.5 },
  eggs: { x: -41, y: -56, rx: 14, ry: 7 },
  queen: { x: 12, y: -78, rx: 21, ry: 9.5 },
} as const satisfies Record<string, Chamber>;

type Line = readonly (readonly [number, number])[];

/** The tunnels' middle lines, (x, y) in the cut face. */
export const SHAFT: Line = [
  [0, 9],
  [1, -3],
  [-3, -14],
  [2, -27],
  [-2, -42],
  [4, -56],
  [9, -72],
];
export const BRANCHES: Readonly<Record<'store' | 'brood' | 'eggs', Line>> = {
  store: [
    [-2, -17],
    [-13, -20],
    [-26, -24],
  ],
  brood: [
    [1, -30],
    [10, -37],
    [24, -40],
  ],
  eggs: [
    [-1, -45],
    [-14, -52],
    [-32, -56],
  ],
};
const TUNNEL_RADIUS = 3.7;
const RECESS = 11;
const MOUND = { height: 8, radius: 15, width: 13 } as const;

function toSegment(
  x: number,
  y: number,
  a: readonly [number, number],
  b: readonly [number, number],
) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const t = ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy);
  const s = Math.min(1, Math.max(0, t));
  return Math.hypot(x - a[0] - dx * s, y - a[1] - dy * s);
}

function toLine(x: number, y: number, line: Line): number {
  let nearest = Number.POSITIVE_INFINITY;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    if (a && b) nearest = Math.min(nearest, toSegment(x, y, a, b));
  }
  return nearest;
}

function toChamber(x: number, y: number, c: Chamber): number {
  // The floor is flatter than the vault.
  const ry = y < c.y ? c.ry * 0.72 : c.ry;
  const k = Math.hypot((x - c.x) / c.rx, (y - c.y) / ry);
  return (k - 1) * Math.min(c.rx, ry);
}

function smoothMin(a: number, b: number, k: number): number {
  const h = Math.max(0, k - Math.abs(a - b)) / k;
  return Math.min(a, b) - (h * h * k) / 4;
}

/** Signed distance to the nest's hollows in the cut face; negative inside. */
export function hollow(x: number, y: number): number {
  let d = toLine(x, y, SHAFT) - TUNNEL_RADIUS;
  for (const line of Object.values(BRANCHES)) {
    d = smoothMin(d, toLine(x, y, line) - TUNNEL_RADIUS * 0.9, 4);
  }
  for (const chamber of Object.values(CHAMBERS)) d = smoothMin(d, toChamber(x, y, chamber), 4);
  return d + 0.9 * fbm2(x * 0.16, y * 0.16, 3, 41);
}

/** z of the cut face or of the hollow behind it. */
export function nestZ(x: number, y: number): number {
  const inside = Math.min(1, Math.max(0, -hollow(x, y) / (RECESS * 0.7)));
  // Finite slope at the rim: a height field's vertical wall would stretch its texture.
  const bowl = RECESS * (1 - (1 - inside) ** 2.2);
  const broad = 0.55 * fbm2(x * 0.45, y * 0.45, 2, 11);
  const fine = 0.3 * noise2(x * 1.7, y * 1.7, 13);
  // On the slope the fine relief would be drawn out into streaks.
  const slope = smoothstep(0, 0.08, inside) * (1 - smoothstep(0.55, 0.95, inside));
  return -bowl + (broad + fine * (1 - slope)) * (1 - 0.6 * slope);
}

/** The garden's height at x and z (z ≤ 0). */
export function gardenY(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const rolling = 7 * fbm2(x * 0.014 + 3, z * 0.014, 3, 23);
  const rough = 1.1 * fbm2(x * 0.11, z * 0.11, 4, 29);
  const ring = MOUND.height * Math.exp(-(((r - MOUND.radius) / MOUND.width) ** 2));
  const calm = smoothstep(4, 40, r);
  return rolling * calm + rough + ring - 2.5 * smoothstep(9, 0, r);
}

/** Where the garden's edge runs: it steps back where the entrance shaft opens into it. */
export function edgeZ(x: number): number {
  return nestZ(x, gardenY(x, 0));
}

export type Side = 'garden' | 'nest';

/** Drops a point onto one of the grounds: along y in the garden, along z in the nest. */
export function dropOnto(side: Side, point: Vector3): Vector3 {
  if (side === 'garden') point.y = gardenY(point.x, point.z);
  else point.z = nestZ(point.x, point.y);
  return point;
}

const STEP = 0.7;

/** The ground's outward direction over a few tenths of a mm, as an ant's body rests on it. */
export function groundNormal(side: Side, p: Vector3, out: Vector3): Vector3 {
  if (side === 'garden') {
    const dx = gardenY(p.x + STEP, p.z) - gardenY(p.x - STEP, p.z);
    const dz = gardenY(p.x, p.z + STEP) - gardenY(p.x, p.z - STEP);
    return out.set(-dx, 2 * STEP, -dz).normalize();
  }
  const dx = nestZ(p.x + STEP, p.y) - nestZ(p.x - STEP, p.y);
  const dy = nestZ(p.x, p.y + STEP) - nestZ(p.x, p.y - STEP);
  return out.set(-dx, -dy, 2 * STEP).normalize();
}
