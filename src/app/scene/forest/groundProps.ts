import type { Rng } from '@domain/core/Rng';
import {
  hash01,
  icosphereFaces,
  leafOutline,
  mix,
  type PropMeshBuilder,
  type Rgb,
} from './propMesh';

/** Where grass must not grow: circles on the ground (x, z, radius), mm. */
export interface GroundCircle {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

/** The ground the stand-in props are placed on. */
export interface PropGround {
  readonly halfMm: number;
  readonly entranceMm: readonly [number, number];
  heightAt(x: number, z: number): number;
}

const STONE: Rgb = [0.53, 0.51, 0.47];
const MOSS: Rgb = [0.36, 0.43, 0.2];
const FALLEN: readonly Rgb[] = [
  [0.66, 0.44, 0.16],
  [0.78, 0.62, 0.22],
  [0.47, 0.31, 0.15],
  [0.5, 0.52, 0.2],
];

export function addStone(
  mesh: PropMeshBuilder,
  terrain: PropGround,
  cx: number,
  cz: number,
  radius: number,
  rng: Rng,
): void {
  // Drawn in the order the stones always took (shape first, then shade).
  const { point, phase } = stonePoint(terrain, cx, cz, radius, rng);
  const shade = 0.9 + rng.float() * 0.2;
  const a: number[] = [0, 0, 0];
  const b: number[] = [0, 0, 0];
  const c: number[] = [0, 0, 0];
  for (const [u, v, w] of icosphereFaces()) {
    point(u, a);
    point(v, b);
    point(w, c);
    const up = ((u[1] ?? 0) + (v[1] ?? 0) + (w[1] ?? 0)) / 3;
    const facet =
      0.92 + 0.16 * hash01((u[0] ?? 0) * 7.1 + (v[1] ?? 0) * 3.3 + (w[2] ?? 0) * 5.7 + phase);
    const moss = up > 0.55 ? 0.35 : 0;
    mesh.triangle(a, b, c, (k) => mix(STONE[k], MOSS[k], moss) * shade * facet);
  }
}

/** Places a unit-sphere direction on a lumpy, squashed stone of `radius` at (cx, cz). */
function stonePoint(
  terrain: PropGround,
  cx: number,
  cz: number,
  radius: number,
  rng: Rng,
): { point: (direction: readonly number[], out: number[]) => void; phase: number } {
  const squash = 0.45 + rng.float() * 0.25;
  const yaw = rng.float() * Math.PI * 2;
  const phase = rng.float() * 10;
  const cy = terrain.heightAt(cx, cz) - radius * squash * 0.3;
  const point = (direction: readonly number[], out: number[]): void => {
    const dx = direction[0] ?? 0;
    const dy = direction[1] ?? 0;
    const dz = direction[2] ?? 0;
    // Lumpy, but a function of the direction only, so shared vertices stay shared.
    const lump = 1 + 0.13 * Math.sin(3.1 * dx + phase) * Math.sin(2.7 * dz - phase) + 0.07 * dy;
    const x = dx * radius * lump;
    const z = dz * radius * lump * 0.85;
    out[0] = cx + x * Math.cos(yaw) - z * Math.sin(yaw);
    out[1] = cy + dy * radius * squash * lump;
    out[2] = cz + x * Math.sin(yaw) + z * Math.cos(yaw);
  };
  return { point, phase };
}

export function addFallenLeaf(
  mesh: PropMeshBuilder,
  terrain: PropGround,
  cx: number,
  cz: number,
  rng: Rng,
): void {
  const length = 22 + rng.float() * 24;
  const width = length * (0.4 + rng.float() * 0.15);
  const yaw = rng.float() * Math.PI * 2;
  const color = FALLEN[rng.int(FALLEN.length)] ?? FALLEN[0];
  const curl = 1 + rng.float() * 2;
  const outline = leafOutline(length, width, 10);
  const centre = [cx, terrain.heightAt(cx, cz) + 0.5, cz];
  const a: number[] = [0, 0, 0];
  const b: number[] = [0, 0, 0];
  const place = (lx: number, lz: number, out: number[]): void => {
    const x = cx + lx * Math.cos(yaw) - lz * Math.sin(yaw);
    const z = cz + lx * Math.sin(yaw) + lz * Math.cos(yaw);
    const tip = (2 * lx) / length;
    out[0] = x;
    out[1] = terrain.heightAt(x, z) + 0.5 + curl * tip * tip;
    out[2] = z;
  };
  for (let k = 0; k < outline.length; k += 2) {
    const next = (k + 2) % outline.length;
    place(outline[k] ?? 0, outline[k + 1] ?? 0, a);
    place(outline[next] ?? 0, outline[next + 1] ?? 0, b);
    mesh.triangle(centre, a, b, (channel) => (color?.[channel] ?? 0) * (k < 10 ? 1 : 0.9));
  }
}
