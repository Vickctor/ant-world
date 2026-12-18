import type { Rng } from '@domain/core/Rng';
import type { GardenGround } from '@domain/world/GardenGround';
import type { PropMesh } from '@view3d/garden/GardenPropsView';
import { addForest } from './forestProps';
import {
  addLeaf,
  addStem,
  hash01,
  icosphereFaces,
  leafOutline,
  mix,
  PropMeshBuilder,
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

export interface GardenProps {
  readonly mesh: PropMesh;
  readonly exclusions: readonly GroundCircle[];
  /** Foot of the plant that will carry the aphid colony (M1-07). */
  readonly aphidPlant: GroundCircle;
}

const STONE: Rgb = [0.53, 0.51, 0.47];
const MOSS: Rgb = [0.36, 0.43, 0.2];
const STEM: Rgb = [0.36, 0.5, 0.2];
const LEAF: Rgb = [0.27, 0.5, 0.15];
const ROSETTE: Rgb = [0.24, 0.44, 0.12];
const FLOWER: Rgb = [0.98, 0.78, 0.12];
const FALLEN: readonly Rgb[] = [
  [0.66, 0.44, 0.16],
  [0.78, 0.62, 0.22],
  [0.47, 0.31, 0.15],
  [0.5, 0.52, 0.2],
];

const STONE_COUNT = 7;
const FALLEN_LEAF_COUNT = 10;
const KEEP_CLEAR_OF_ENTRANCE_MM = 55;

/**
 * Stand-in props for the garden measurement scene (M0-07) until the Blender assets arrive:
 * stones, fallen leaves, a tall plant for the aphids and a dandelion, all low-poly with flat
 * normals and merged into one mesh.
 */
export function buildGardenProps(
  ground: GardenGround,
  rng: Rng,
  clearingHalfMm = ground.halfMm,
): GardenProps {
  const { entrance } = ground.blueprint;
  const terrain: PropGround = {
    halfMm: ground.halfMm,
    entranceMm: [entrance.x, entrance.z],
    heightAt: (x, z) => ground.terrain.heightAt(x, z),
  };
  const mesh = new PropMeshBuilder();
  const exclusions: GroundCircle[] = [];
  const [ex, ez] = terrain.entranceMm;
  const taken: GroundCircle[] = [{ x: ex, z: ez, radius: KEEP_CLEAR_OF_ENTRANCE_MM }];

  const aphidPlant = { x: -120, z: -75, radius: 12 };
  addTallPlant(mesh, terrain, aphidPlant.x, aphidPlant.z, rng);
  exclusions.push(aphidPlant);
  taken.push({ ...aphidPlant, radius: 45 });

  const dandelion = { x: 150, z: -105, radius: 55 };
  addDandelion(mesh, terrain, dandelion.x, dandelion.z, rng);
  exclusions.push(dandelion);
  taken.push(dandelion);

  addClearing(mesh, terrain, clearingHalfMm, taken, exclusions, rng);
  // The forest around the old patch (M7-01): only when the ground reaches past it.
  if (terrain.halfMm > clearingHalfMm) {
    exclusions.push(...addForest(mesh, terrain, clearingHalfMm, taken, rng));
  }
  return { mesh: mesh.build(), exclusions, aphidPlant };
}

/** The old patch's stones and fallen leaves, within `halfMm` of the centre. */
function addClearing(
  mesh: PropMeshBuilder,
  terrain: PropGround,
  halfMm: number,
  taken: GroundCircle[],
  exclusions: GroundCircle[],
  rng: Rng,
): void {
  const [ex, ez] = terrain.entranceMm;
  for (let i = 0; i < STONE_COUNT; i++) {
    const radius = 6 + rng.float() * 18;
    const spot = freeSpot(taken, radius, halfMm * 0.85, rng);
    if (!spot) continue;
    addStone(mesh, terrain, spot.x, spot.z, radius, rng);
    exclusions.push({ x: spot.x, z: spot.z, radius: radius + 3 });
    taken.push({ x: spot.x, z: spot.z, radius: radius + 8 });
  }
  for (let i = 0; i < FALLEN_LEAF_COUNT; i++) {
    const x = (rng.float() * 2 - 1) * halfMm * 0.9;
    const z = (rng.float() * 2 - 1) * halfMm * 0.9;
    if (Math.hypot(x - ex, z - ez) < 35) continue;
    addFallenLeaf(mesh, terrain, x, z, rng);
  }
}

export function freeSpot(
  taken: readonly GroundCircle[],
  radius: number,
  extent: number,
  rng: Rng,
): { x: number; z: number } | null {
  for (let attempt = 0; attempt < 40; attempt++) {
    const x = (rng.float() * 2 - 1) * extent;
    const z = (rng.float() * 2 - 1) * extent;
    if (taken.every((c) => Math.hypot(x - c.x, z - c.z) > c.radius + radius)) {
      return { x, z };
    }
  }
  return null;
}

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

function addTallPlant(
  mesh: PropMeshBuilder,
  terrain: PropGround,
  x: number,
  z: number,
  rng: Rng,
): void {
  const ground = terrain.heightAt(x, z);
  const height = 150;
  const lean = 0.08;
  const stemAt = (t: number, out: number[]): void => {
    out[0] = x + lean * height * t * t;
    out[1] = ground + height * t;
    out[2] = z;
  };
  addStem(mesh, stemAt, 2.4, 1.3, STEM);
  const top: number[] = [0, 0, 0];
  for (let i = 0; i < 6; i++) {
    const t = 0.25 + i * 0.13;
    stemAt(t, top);
    const yaw = i * 2.4 + rng.float() * 0.4;
    addLeaf(mesh, top, yaw, 0.45, 30 + rng.float() * 10, 13, LEAF, 0.9 + rng.float() * 0.2);
  }
}

function addDandelion(
  mesh: PropMeshBuilder,
  terrain: PropGround,
  x: number,
  z: number,
  rng: Rng,
): void {
  const base = [x, terrain.heightAt(x, z) + 0.5, z];
  for (let i = 0; i < 9; i++) {
    const yaw = (i / 9) * Math.PI * 2 + rng.float() * 0.3;
    addLeaf(mesh, base, yaw, 0.2, 45 + rng.float() * 20, 12, ROSETTE, 0.85 + rng.float() * 0.25);
  }
  const height = 85;
  const stemAt = (t: number, out: number[]): void => {
    out[0] = x + 6 * t * t;
    out[1] = (base[1] ?? 0) + height * t;
    out[2] = z;
  };
  addStem(mesh, stemAt, 1.2, 1, STEM);
  const head: number[] = [0, 0, 0];
  stemAt(1, head);
  addFlowerHead(mesh, head);
}

/** A flattened yellow ball, 18 mm across, at `head`. */
function addFlowerHead(mesh: PropMeshBuilder, head: readonly number[]): void {
  const a: number[] = [0, 0, 0];
  const b: number[] = [0, 0, 0];
  const c: number[] = [0, 0, 0];
  const place = (direction: readonly number[], out: number[]): void => {
    for (let k = 0; k < 3; k++) {
      out[k] = (head[k] ?? 0) + (direction[k] ?? 0) * (k === 1 ? 4 : 9);
    }
  };
  for (const [u, v, w] of icosphereFaces()) {
    place(u, a);
    place(v, b);
    place(w, c);
    mesh.triangle(a, b, c, (k) => FLOWER[k] * (0.92 + 0.08 * ((u[1] ?? 0) + 1)));
  }
}
