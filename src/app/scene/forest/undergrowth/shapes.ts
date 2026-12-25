import type { Rng } from '@domain/core/Rng';
import type { SurfaceName } from '@view3d/gfx/realistic/surfaceTable';
import type { PropGround } from '../groundProps';
import { lathe, sphere, type Vec3 } from './meshMath';
import type { PlantDraw } from './PlantDraw';
import type { LeafCard } from './PlantMesh';

/** Where a plant or a stone stands, and what draws its shape. */
export interface Planted {
  readonly mesh: PlantDraw;
  readonly ground: PropGround;
  readonly x: number;
  readonly z: number;
  /** Its shape comes from this, through `rng`. */
  readonly seed: number;
  readonly rng: Rng;
}

const TURN = Math.PI * 2;
/** How far the strongest wind bends a fern, per mm of its height. */
const FERN_BEND = 0.07;
/** How much of a stone's radius lies in the ground. */
const STONE_SUNK = 0.32;

/** A leaf with the usual bend; `card` gives the rest. */
export function leafAt(
  mesh: PlantDraw,
  card: Partial<LeafCard> & Pick<LeafCard, 'foot' | 'yaw' | 'length' | 'width' | 'slot' | 'kind'>,
): void {
  mesh.leaf({ pitch: 0.4, droop: 0.35, fold: 0.3, column: 0, pieces: 2, ...card });
}

/** A round stalk from `foot` to `top`, bowing out by `bow` in its middle. */
export function stalk(
  mesh: PlantDraw,
  foot: Vec3,
  top: Vec3,
  radius: number,
  slot: SurfaceName,
  bow: readonly [number, number] = [0, 0],
): void {
  mesh.stem(foot[0], foot[1], foot[2], radius);
  const [pieces, sides] = mesh.coarse ? [2, 4] : [4, 6];
  const { points, triangles } = lathe(
    Array.from({ length: pieces + 1 }, (_, i) => [radius * (1 - (0.35 * i) / pieces), i / pieces]),
    sides,
  );
  for (let k = 0; k < points.length; k += 3) {
    const t = points[k + 1] ?? 0;
    const out = 4 * t * (1 - t);
    points[k] = foot[0] + (top[0] - foot[0]) * t + bow[0] * out + (points[k] ?? 0);
    points[k + 1] = foot[1] + (top[1] - foot[1]) * t;
    points[k + 2] = foot[2] + (top[2] - foot[2]) * t + bow[1] * out + (points[k + 2] ?? 0);
  }
  mesh.surface(points, triangles, slot);
}

/** An ellipsoid of `radii` at `centre`, its surface moved in and out by up to `rough`. */
export function lump(
  mesh: PlantDraw,
  centre: Vec3,
  radii: Vec3,
  slot: SurfaceName,
  level: number,
  { rough = 0, phase = 0, yaw = 0 } = {},
): void {
  const ball = sphere(mesh.coarse ? Math.max(0, level - 1) : level);
  const points: number[] = [];
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  for (let k = 0; k < ball.points.length; k += 3) {
    const [x = 0, y = 0, z = 0] = [ball.points[k], ball.points[k + 1], ball.points[k + 2]];
    const size = 1 + rough * worn(x, y, z, phase);
    const [lx, lz] = [x * size * radii[0], z * size * radii[2]];
    points.push(
      centre[0] + lx * cos - lz * sin,
      centre[1] + y * size * radii[1],
      centre[2] + lx * sin + lz * cos,
    );
  }
  mesh.surface(points, ball.triangles, slot);
}

/** Soft dents and bulges over a unit sphere, −1 … 1. */
function worn(x: number, y: number, z: number, phase: number): number {
  const wide = Math.sin(2.3 * x + phase) * Math.sin(2.9 * z - 1.7 * phase) + Math.sin(2.6 * y + x);
  const fine = Math.sin(6.1 * x - phase) * Math.sin(5.3 * y + 2 * phase) * Math.sin(6.7 * z);
  return 0.45 * wide + 0.4 * fine;
}

/** A field stone, partly sunk; the ones in the shade have moss (surfaceTable `stone_shade`). */
export function addStone(
  { mesh, ground, x, z, seed, rng }: Planted,
  radius: number,
  level = 3,
): void {
  mesh.plant('always', seed, 0, 0);
  const high = radius * (0.5 + rng.float() * 0.25);
  const slot = rng.float() < 0.6 ? 'stone_shade' : 'stone';
  lump(
    mesh,
    [x, ground.heightAt(x, z) + high * (1 - 2 * STONE_SUNK), z],
    [radius, high, radius * 0.85],
    slot,
    level,
    { rough: 0.2, phase: rng.float() * 10, yaw: rng.float() * TURN },
  );
}

/** A mushroom: a domed cap with its rim turned in, pale underneath, on a thick stalk. */
export function addMushroom({ mesh, ground, x, z, seed, rng }: Planted): void {
  const height = 14 + rng.float() * 26;
  const cap = 7 + rng.float() * 10;
  const base = ground.heightAt(x, z);
  mesh.plant('mushroom', seed, base, 0);
  const lean = rng.float() * TURN;
  const top: Vec3 = [
    x + Math.cos(lean) * height * 0.12,
    base + height,
    z + Math.sin(lean) * height * 0.12,
  ];
  stalk(mesh, [x, base - 1, z], [top[0], top[1] + 1, top[2]], cap * 0.3, 'mushroom_stalk');
  const round = (profile: readonly (readonly [number, number])[], slot: SurfaceName) => {
    const { points, triangles } = lathe(
      profile.map(([r, y]) => [r * cap, y * cap]),
      18,
    );
    for (let k = 0; k < points.length; k += 3) {
      const tilt = (points[k] ?? 0) * Math.cos(lean) + (points[k + 2] ?? 0) * Math.sin(lean);
      points[k] = (points[k] ?? 0) + top[0];
      points[k + 1] = (points[k + 1] ?? 0) + top[1] - tilt * 0.14;
      points[k + 2] = (points[k + 2] ?? 0) + top[2];
    }
    mesh.surface(points, triangles, slot);
  };
  round(CAP_TOP, 'mushroom_cap');
  round(CAP_UNDER, 'mushroom_stalk');
}

const CAP_TOP = [
  [0.86, -0.13],
  [0.97, -0.1],
  [1, 0],
  [0.94, 0.17],
  [0.78, 0.34],
  [0.52, 0.47],
  [0.25, 0.54],
  [0, 0.56],
] as const;
const CAP_UNDER = [
  [0.2, 0.1],
  [0.55, 0.02],
  [0.87, -0.12],
] as const;

/** A fern: a shuttlecock of arching fronds. */
export function addFern({ mesh, ground, x, z, seed, rng }: Planted): void {
  const foot: Vec3 = [x, ground.heightAt(x, z), z];
  mesh.plant('fern', seed, foot[1], FERN_BEND);
  const count = 8 + rng.int(4);
  for (let k = 0; k < count; k++) {
    const length = 70 + rng.float() * 45;
    leafAt(mesh, {
      foot,
      yaw: (k / count) * TURN + rng.float() * 0.4,
      pitch: 0.75 + rng.float() * 0.45,
      length,
      width: length * 0.42,
      droop: 0.5 + rng.float() * 0.25,
      fold: 0.25,
      slot: k % 3 === 0 ? 'fern_dark' : 'fern',
      kind: 'fern',
      column: k % 2,
      pieces: 6,
    });
  }
}

/** A low cushion of moss, bristling with shoots; `share`: how big against the forest's own. */
export function addMoss({ mesh, ground, x, z, seed, rng }: Planted, share = 1): void {
  mesh.plant('always', seed, 0, 0);
  const size = (14 + rng.float() * 18) * share;
  const base = ground.heightAt(x, z);
  const high = size * 0.28;
  lump(mesh, [x, base, z], [size, high, size * 0.85], 'moss', 2, {
    rough: 0.2,
    phase: rng.float() * 10,
  });
  const shoots = 16;
  for (let k = 0; k < shoots; k++) {
    const angle = k * 2.4;
    const far = 0.92 * Math.sqrt((k + 0.5) / shoots);
    leafAt(mesh, {
      foot: [
        x + Math.cos(angle) * far * size,
        base + high * 0.75 * (1 - far * far),
        z + Math.sin(angle) * far * size * 0.85,
      ],
      yaw: angle,
      pitch: 1.35 - far * 0.6,
      length: (8 + rng.float() * 3) * Math.sqrt(share),
      width: 11 * Math.sqrt(share),
      droop: 0.1,
      slot: k % 3 === 0 ? 'moss_light' : 'moss',
      kind: 'moss',
      column: 2 + (k % 2),
      pieces: 1,
    });
  }
}
