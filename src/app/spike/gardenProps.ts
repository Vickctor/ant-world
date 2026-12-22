import type { Rng } from '@domain/core/Rng';
import type { GardenGround } from '@domain/world/GardenGround';
import type { PropMesh } from '@view3d/garden/GardenPropsView';
import { drawForest } from '../scene/forest/forestMesh';
import {
  addFallenLeaf,
  addStone,
  type GroundCircle,
  type PropGround,
} from '../scene/forest/groundProps';
import {
  addLeaf,
  addStem,
  icosphereFaces,
  PropMeshBuilder,
  type Rgb,
} from '../scene/forest/propMesh';
import { drawStandInPlants } from '../scene/forest/standInPlants';
import { drawStandInWood } from '../scene/forest/standInWood';

export type { GroundCircle, PropGround } from '../scene/forest/groundProps';

export interface GardenProps {
  readonly mesh: PropMesh;
  readonly exclusions: readonly GroundCircle[];
  /** Foot of the plant that will carry the aphid colony (M1-07). */
  readonly aphidPlant: GroundCircle;
}

const STEM: Rgb = [0.36, 0.5, 0.2];
const LEAF: Rgb = [0.27, 0.5, 0.15];
const ROSETTE: Rgb = [0.24, 0.44, 0.12];
const FLOWER: Rgb = [0.98, 0.78, 0.12];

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
  // The forest round the old patch (M7-01, M7-02): laid out by the ground itself.
  if (ground.forest) {
    drawForest(mesh, terrain, ground.forest);
    drawStandInPlants(mesh, terrain, ground.forest);
    drawStandInWood(mesh, terrain, ground.forest, (x, z) => ground.inForest(x, z));
    exclusions.push(...ground.forest.obstacles);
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
