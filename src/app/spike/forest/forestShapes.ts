import type { Rng } from '@domain/core/Rng';
import type { ForestLog } from '@domain/world/ForestLayout';
import type { GroundCircle, PropGround } from '../../scene/forest/groundProps';
import { addFallenLeaf } from './groundProps';
import { addLeaf, addStem, type PropMeshBuilder, type Rgb } from './propMesh';
import { addBall, addTube } from './propShapes';

const BARK: Rgb = [0.33, 0.25, 0.18];
/** An old oak's bark is greyer than a pine's (M5-02f). */
export const OAK_BARK: Rgb = [0.36, 0.33, 0.29];
const ROTTEN: Rgb = [0.36, 0.27, 0.18];
const CAP: Rgb = [0.62, 0.3, 0.16];
const STALK: Rgb = [0.86, 0.82, 0.72];
const FROND: Rgb = [0.3, 0.52, 0.2];
const MOSS: Rgb = [0.3, 0.44, 0.16];
const CONE: Rgb = [0.45, 0.3, 0.17];
/** The big trunks rise out of the picture. */
const TRUNK_HEIGHT_MM = 1_800;

/** A tall trunk with six roots spreading over the ground. */
export function addTrunk(
  mesh: PropMeshBuilder,
  ground: PropGround,
  trunk: GroundCircle,
  rng: Rng,
  bark: Rgb = BARK,
): void {
  const { x, z, radius } = trunk;
  const base = ground.heightAt(x, z) - 10;
  const trunkAt = (t: number, out: number[]) => {
    out[0] = x;
    out[1] = base + TRUNK_HEIGHT_MM * t;
    out[2] = z;
  };
  addStem(mesh, trunkAt, radius * 1.15, radius * 0.85, bark);
  for (let k = 0; k < 6; k++) {
    const angle = (k / 6) * Math.PI * 2 + rng.float() * 0.5;
    const length = radius * (1.6 + rng.float());
    const rootAt = (t: number, out: number[]) => {
      out[0] = x + Math.cos(angle) * (radius * 0.7 + length * t);
      out[2] = z + Math.sin(angle) * (radius * 0.7 + length * t);
      out[1] = ground.heightAt(out[0], out[2]) + radius * 0.35 * (1 - t) ** 2;
    };
    addTube(mesh, rootAt, (t: number) => radius * (0.3 - 0.24 * t), bark, 5);
  }
}

/** A fallen log lying on the ground along its yaw, its ends cut. */
export function addLog(mesh: PropMeshBuilder, ground: PropGround, log: ForestLog): void {
  const { x, z, yaw, lengthMm: length, thickMm: thick } = log;
  const at = (t: number, out: number[]) => {
    out[0] = x + Math.cos(yaw) * length * (t - 0.5);
    out[2] = z + Math.sin(yaw) * length * (t - 0.5);
    out[1] = ground.heightAt(out[0], out[2]) + thick * 0.75;
  };
  const radiusAt = (t: number) => thick * (1 - 0.15 * t) * (1 + 0.06 * Math.sin(t * 17));
  addTube(mesh, at, radiusAt, ROTTEN, 6, true);
}

export function addMushroom(
  mesh: PropMeshBuilder,
  ground: PropGround,
  x: number,
  z: number,
  rng: Rng,
): void {
  const height = 14 + rng.float() * 26;
  const base = ground.heightAt(x, z);
  const stalkAt = (t: number, out: number[]): void => {
    out[0] = x;
    out[1] = base + height * t;
    out[2] = z;
  };
  addStem(mesh, stalkAt, 2.5, 2, STALK);
  const cap = 7 + rng.float() * 10;
  addBall(mesh, [x, base + height, z], [cap, cap * 0.45, cap], CAP);
}

export function addFern(
  mesh: PropMeshBuilder,
  ground: PropGround,
  x: number,
  z: number,
  rng: Rng,
): void {
  const base = [x, ground.heightAt(x, z) + 1, z];
  for (let i = 0; i < 7; i++) {
    const yaw = (i / 7) * Math.PI * 2 + rng.float() * 0.4;
    addLeaf(mesh, base, yaw, 0.7, 70 + rng.float() * 40, 22, FROND, 0.85 + rng.float() * 0.25);
  }
}

/** A low moss cushion. */
export function addMoss(
  mesh: PropMeshBuilder,
  ground: PropGround,
  x: number,
  z: number,
  rng: Rng,
): void {
  const size = 14 + rng.float() * 18;
  addBall(mesh, [x, ground.heightAt(x, z), z], [size, size * 0.3, size], MOSS);
}

/** `count` fallen leaves round `area`, thicker towards its middle, where `keep` allows. */
export function addLeavesAround(
  mesh: PropMeshBuilder,
  ground: PropGround,
  area: GroundCircle,
  count: number,
  rng: Rng,
  keep: (x: number, z: number) => boolean = () => true,
): void {
  for (let i = 0; i < count; i++) {
    const [x, z] = aroundPoint(area, rng);
    if (Math.max(Math.abs(x), Math.abs(z)) > ground.halfMm || !keep(x, z)) continue;
    addFallenLeaf(mesh, ground, x, z, rng);
  }
}

/** Cones round a tree's foot. */
export function addCones(
  mesh: PropMeshBuilder,
  ground: PropGround,
  area: GroundCircle,
  count: number,
  rng: Rng,
): void {
  for (let i = 0; i < count; i++) {
    const [x, z] = aroundPoint(area, rng);
    addBall(mesh, [x, ground.heightAt(x, z) + 6, z], [9, 6, 6], CONE);
  }
}

/** A point round the circle's centre, denser near it. */
function aroundPoint(circle: GroundCircle, rng: Rng): [number, number] {
  const angle = rng.float() * Math.PI * 2;
  const distance = circle.radius * rng.float() ** 0.8;
  return [circle.x + Math.cos(angle) * distance, circle.z + Math.sin(angle) * distance];
}
