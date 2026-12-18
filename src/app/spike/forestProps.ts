import type { Rng } from '@domain/core/Rng';
import { beyondClearing } from './ForestGround';
import { addBush, addFlowerClump, addSapling } from './forestPlants';
import {
  addFallenLeaf,
  addStone,
  freeSpot,
  type GroundCircle,
  type PropGround,
} from './gardenProps';
import { addLeaf, addStem, type PropMeshBuilder, type Rgb } from './propMesh';
import { addBall, addTube } from './propShapes';

const BARK: Rgb = [0.33, 0.25, 0.18];
const ROTTEN: Rgb = [0.36, 0.27, 0.18];
const CAP: Rgb = [0.62, 0.3, 0.16];
const STALK: Rgb = [0.86, 0.82, 0.72];
const FROND: Rgb = [0.3, 0.52, 0.2];
const MOSS: Rgb = [0.3, 0.44, 0.16];
const CONE: Rgb = [0.45, 0.3, 0.17];

/**
 * How many of each forest stand-in per square metre of forest (M7-01): about as many as the
 * modelled forest is meant to hold, so the measurement carries its weight. Trunks are fixed.
 */
const PER_M2 = {
  saplings: 3,
  bushes: 4,
  flowerClumps: 9,
  logs: 1.2,
  mushrooms: 10,
  ferns: 12,
  moss: 8,
  stones: 4,
  /** Leaves scattered anywhere; most of the litter lies at the foot of the trees. */
  strayLeaves: 40,
} as const;
/** Leaves and cones at the foot of one tree, by trunk radius (per mm). */
const LITTER_PER_TRUNK_MM = 2;
const CONES_PER_TRUNK_MM = 0.25;
/** Leaves under a sapling's crown. */
const LITTER_PER_SAPLING = 30;
const TRUNKS = [
  { x: 0.62, z: -0.55, radius: 120 },
  { x: -0.7, z: 0.48, radius: 85 },
] as const;
/** The trunks rise out of the picture. */
const TRUNK_HEIGHT_MM = 1_800;

/**
 * The forest stand-ins of the measurement scene (M7-01): trunks with roots, logs, mushrooms,
 * ferns, moss, cones and leaf and needle litter in the ring between the old patch
 * (`clearingHalfMm`) and the edge (`ground.halfMm`), merged into `mesh`. Returns the
 * obstacles the ants must walk round.
 */
export function addForest(
  mesh: PropMeshBuilder,
  ground: PropGround,
  clearingHalfMm: number,
  taken: GroundCircle[],
  rng: Rng,
): GroundCircle[] {
  const half = ground.halfMm;
  const areaM2 = (4 * (half * half - clearingHalfMm * clearingHalfMm)) / 1e6;
  const count = (perM2: number) => Math.round(perM2 * areaM2);
  const obstacles: GroundCircle[] = [];
  const spot = (radius: number) => ringSpot(taken, radius, half, rng);
  for (const trunk of TRUNKS) {
    const x = trunk.x * half;
    const z = trunk.z * half;
    addTrunk(mesh, ground, x, z, trunk.radius, rng);
    obstacles.push({ x, z, radius: trunk.radius + 10 });
    taken.push({ x, z, radius: trunk.radius * 2.2 });
    addTreeFootLitter(mesh, ground, { x, z, radius: trunk.radius * 4 }, trunk.radius, rng);
  }
  scatter(count(PER_M2.saplings), 70, spot, taken, (x, z) => {
    obstacles.push({ x, z, radius: addSapling(mesh, ground, x, z, rng) + 3 });
    addLeavesAround(mesh, ground, { x, z, radius: 75 }, LITTER_PER_SAPLING, rng);
  });
  for (let i = 0; i < count(PER_M2.logs); i++) {
    const at = spot(60);
    if (!at) continue;
    const circles = addLog(mesh, ground, at.x, at.z, rng);
    obstacles.push(...circles);
    for (const c of circles) taken.push({ ...c, radius: c.radius + 20 });
  }
  scatter(count(PER_M2.bushes), 55, spot, taken, (x, z) => {
    obstacles.push({ x, z, radius: addBush(mesh, ground, x, z, rng) * 0.8 });
  });
  scatter(count(PER_M2.stones), 25, spot, taken, (x, z) => {
    const radius = 8 + rng.float() * 22;
    addStone(mesh, ground, x, z, radius, rng);
    obstacles.push({ x, z, radius: radius + 3 });
  });
  addUndergrowth(mesh, ground, count, spot, taken, rng);
  addLeavesAround(
    mesh,
    ground,
    { x: 0, z: 0, radius: half },
    count(PER_M2.strayLeaves),
    rng,
    clearingHalfMm,
  );
  return obstacles;
}

/** Flowers, mushrooms, ferns and moss: small things the ants walk through or over. */
function addUndergrowth(
  mesh: PropMeshBuilder,
  ground: PropGround,
  count: (perM2: number) => number,
  spot: (radius: number) => { x: number; z: number } | null,
  taken: GroundCircle[],
  rng: Rng,
): void {
  scatter(count(PER_M2.flowerClumps), 25, spot, taken, (x, z) =>
    addFlowerClump(mesh, ground, x, z, rng),
  );
  scatter(count(PER_M2.mushrooms), 15, spot, taken, (x, z) => addMushroom(mesh, ground, x, z, rng));
  scatter(count(PER_M2.ferns), 60, spot, taken, (x, z) => addFern(mesh, ground, x, z, rng));
  scatter(count(PER_M2.moss), 30, spot, taken, (x, z) => addMoss(mesh, ground, x, z, rng));
}

/** `count` things of `radius`, each where `spot` finds room. */
function scatter(
  count: number,
  radius: number,
  spot: (radius: number) => { x: number; z: number } | null,
  taken: GroundCircle[],
  place: (x: number, z: number) => void,
): void {
  for (let i = 0; i < count; i++) {
    const at = spot(radius);
    if (!at) continue;
    place(at.x, at.z);
    taken.push({ x: at.x, z: at.z, radius });
  }
}

/** A free spot in the forest ring, off the clearing. */
function ringSpot(
  taken: readonly GroundCircle[],
  radius: number,
  halfMm: number,
  rng: Rng,
): { x: number; z: number } | null {
  for (let attempt = 0; attempt < 8; attempt++) {
    const at = freeSpot(taken, radius, halfMm * 0.96, rng);
    if (at && beyondClearing(at.x, at.z) > radius) return at;
  }
  return null;
}

/** The litter at a big trunk's foot: leaves thick near the bark, cones among them. */
function addTreeFootLitter(
  mesh: PropMeshBuilder,
  ground: PropGround,
  foot: GroundCircle,
  trunkRadius: number,
  rng: Rng,
): void {
  addLeavesAround(mesh, ground, foot, Math.round(trunkRadius * LITTER_PER_TRUNK_MM), rng);
  for (let i = 0; i < Math.round(trunkRadius * CONES_PER_TRUNK_MM); i++) {
    const [x, z] = aroundPoint(foot, rng);
    addBall(mesh, [x, ground.heightAt(x, z) + 6, z], [9, 6, 6], CONE);
  }
}

/** `count` fallen leaves round `area`, thicker towards its middle; none inside `clearHalfMm`. */
function addLeavesAround(
  mesh: PropMeshBuilder,
  ground: PropGround,
  area: GroundCircle,
  count: number,
  rng: Rng,
  clearHalfMm = 0,
): void {
  for (let i = 0; i < count; i++) {
    const [x, z] = aroundPoint(area, rng);
    if (clearHalfMm > 0 && beyondClearing(x, z) <= 0) continue;
    if (Math.max(Math.abs(x), Math.abs(z)) > ground.halfMm) continue;
    addFallenLeaf(mesh, ground, x, z, rng);
  }
}

/** A point round the circle's centre, denser near it. */
function aroundPoint(circle: GroundCircle, rng: Rng): [number, number] {
  const angle = rng.float() * Math.PI * 2;
  const distance = circle.radius * rng.float() ** 0.8;
  return [circle.x + Math.cos(angle) * distance, circle.z + Math.sin(angle) * distance];
}

/** A tall trunk with six roots spreading over the ground. */
function addTrunk(
  mesh: PropMeshBuilder,
  ground: PropGround,
  x: number,
  z: number,
  radius: number,
  rng: Rng,
): void {
  const base = ground.heightAt(x, z) - 10;
  const trunkAt = (t: number, out: number[]) => {
    out[0] = x;
    out[1] = base + TRUNK_HEIGHT_MM * t;
    out[2] = z;
  };
  addStem(mesh, trunkAt, radius * 1.15, radius * 0.85, BARK);
  for (let k = 0; k < 6; k++) {
    const angle = (k / 6) * Math.PI * 2 + rng.float() * 0.5;
    const length = radius * (1.6 + rng.float());
    const rootAt = (t: number, out: number[]) => {
      out[0] = x + Math.cos(angle) * (radius * 0.7 + length * t);
      out[2] = z + Math.sin(angle) * (radius * 0.7 + length * t);
      out[1] = ground.heightAt(out[0], out[2]) + radius * 0.35 * (1 - t) ** 2;
    };
    addTube(mesh, rootAt, (t) => radius * (0.3 - 0.24 * t), BARK, 5);
  }
}

/** A fallen log lying on the ground, its ends cut; returns the circles along it. */
function addLog(
  mesh: PropMeshBuilder,
  ground: PropGround,
  x: number,
  z: number,
  rng: Rng,
): GroundCircle[] {
  const length = 220 + rng.float() * 260;
  const thick = 22 + rng.float() * 22;
  const yaw = rng.float() * Math.PI;
  const at = (t: number, out: number[]) => {
    out[0] = x + Math.cos(yaw) * length * (t - 0.5);
    out[2] = z + Math.sin(yaw) * length * (t - 0.5);
    out[1] = ground.heightAt(out[0], out[2]) + thick * 0.75;
  };
  const radiusAt = (t: number) => thick * (1 - 0.15 * t) * (1 + 0.06 * Math.sin(t * 17));
  addTube(mesh, at, radiusAt, ROTTEN, 6, true);
  const circles: GroundCircle[] = [];
  const steps = Math.ceil(length / thick);
  const point = [0, 0, 0];
  for (let k = 0; k <= steps; k++) {
    at(k / steps, point);
    const [cx = x, , cz = z] = point;
    // A log may reach past the edge; the ants only walk round what is on the ground.
    if (Math.max(Math.abs(cx), Math.abs(cz)) <= ground.halfMm) {
      circles.push({ x: cx, z: cz, radius: thick + 3 });
    }
  }
  return circles;
}

function addMushroom(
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

function addFern(mesh: PropMeshBuilder, ground: PropGround, x: number, z: number, rng: Rng): void {
  const base = [x, ground.heightAt(x, z) + 1, z];
  for (let i = 0; i < 7; i++) {
    const yaw = (i / 7) * Math.PI * 2 + rng.float() * 0.4;
    addLeaf(mesh, base, yaw, 0.7, 70 + rng.float() * 40, 22, FROND, 0.85 + rng.float() * 0.25);
  }
}

/** A low moss cushion. */
function addMoss(mesh: PropMeshBuilder, ground: PropGround, x: number, z: number, rng: Rng): void {
  const size = 14 + rng.float() * 18;
  addBall(mesh, [x, ground.heightAt(x, z), z], [size, size * 0.3, size], MOSS);
}
