import type { Rng } from '@domain/core/Rng';
import type { SurfaceName } from '@view3d/gfx/realistic/surfaceTable';
import { rod, type Vec3 } from './meshMath';
import type { PlantDraw } from './PlantDraw';
import { leafAt, lump, type Planted, stalk } from './shapes';

const TURN = Math.PI * 2;
/** How far the strongest wind bends a low herb, per mm of its height. */
const HERB_BEND = 0.05;
/** A root's points along it, and how much of its thickness stands out of the soil. */
const ROOT_PIECES = 14;
const ROOT_OUT = 0.35;
const CLOVER_PETALS = 30;
const BARK_CORNERS = 9;
/** A splinter's rings: how far out, and how far down its edge. */
const BARK_RINGS = [
  [0.02, 0],
  [0.6, 0.1],
  [0.96, 0],
  [1, 0.5],
  [0.96, 1.4],
] as const;
const STONES: readonly SurfaceName[] = ['stone', 'stone_dark', 'stone', 'stone_light'];

/** A plantain: broad ribbed leaves flat round its middle, and a few thin spikes. */
export function addPlantain({ mesh, ground, x, z, seed, rng }: Planted): void {
  const foot: Vec3 = [x, ground.heightAt(x, z) - 0.5, z];
  mesh.plant('always', seed, foot[1], HERB_BEND);
  const count = 7 + rng.int(4);
  for (let k = 0; k < count; k++) {
    const length = 17 + rng.float() * 15;
    leafAt(mesh, {
      foot,
      yaw: (k / count) * TURN + rng.float() * 0.5,
      pitch: 0.35 + rng.float() * 0.45,
      length,
      width: length * (0.46 + rng.float() * 0.12),
      droop: 0.4 + rng.float() * 0.15,
      fold: 0.34,
      slot: k % 3 === 0 ? 'plant_green_dark' : 'plant_green',
      kind: 'oval',
      column: k % 2,
      pieces: 6,
    });
  }
  for (let k = rng.int(3); k > 0; k--) {
    const lean = rng.float() * TURN;
    const height = 34 + rng.float() * 22;
    const top: Vec3 = [
      x + Math.cos(lean) * height * 0.16,
      foot[1] + height,
      z + Math.sin(lean) * height * 0.16,
    ];
    stalk(mesh, foot, top, 0.55, 'stalk');
    lump(mesh, top, [1.3, 7, 1.3], 'seed_dark', 2, { rough: 0.2, phase: k });
  }
}

/** White clover: leaves in threes on thin stalks, some with a round pale blossom. */
export function addClover({ mesh, ground, x, z, seed, rng }: Planted): void {
  mesh.plant('always', seed, ground.heightAt(x, z), HERB_BEND);
  const reach = 13 + rng.float() * 12;
  const count = 12 + rng.int(10);
  for (let k = 0; k < count; k++) {
    const angle = rng.float() * TURN;
    const far = reach * Math.sqrt(rng.float());
    const [px, pz] = [x + Math.cos(angle) * far, z + Math.sin(angle) * far];
    const blossom = k % 9 === 4;
    const height = (blossom ? 13 : 5) + rng.float() * 7;
    const base = ground.heightAt(px, pz);
    const top: Vec3 = [px + rng.float() * 3 - 1.5, base + height, pz + rng.float() * 3 - 1.5];
    stalk(mesh, [px, base - 0.5, pz], top, 0.3, 'stalk');
    if (blossom) {
      addCloverHead(mesh, top, rng);
      continue;
    }
    const size = 4.2 + rng.float() * 2.4;
    for (let leaf = 0; leaf < 3; leaf++) {
      leafAt(mesh, {
        foot: top,
        yaw: angle + (leaf * TURN) / 3,
        pitch: 0.18,
        length: size,
        width: size * 0.95,
        droop: 0.2,
        fold: 0.22,
        slot: k % 3 === 0 ? 'plant_green_light' : 'plant_green',
        kind: 'oval',
        column: leaf % 2,
      });
    }
  }
}

/** A clover's round head: many narrow petals every way, the lower ones hanging. */
function addCloverHead(mesh: PlantDraw, centre: Vec3, rng: Rng): void {
  for (let k = 0; k < CLOVER_PETALS; k++) {
    const share = (k + 0.5) / CLOVER_PETALS;
    leafAt(mesh, {
      foot: centre,
      yaw: k * 2.4,
      pitch: 1.4 - share * 2,
      length: 2.7 + rng.float() * 0.5,
      width: 1.5,
      droop: 0.1,
      fold: 0.4,
      slot: 'petal_white',
      kind: 'petal',
      column: k % 2,
      pieces: 1,
    });
  }
}

/** A seedling: two round first leaves, and in some a pair of the next ones over them. */
export function addShoot({ mesh, ground, x, z, seed, rng }: Planted): void {
  const base = ground.heightAt(x, z);
  mesh.plant('always', seed, base, HERB_BEND);
  const height = 3 + rng.float() * 7;
  const top: Vec3 = [x + rng.float() * 2 - 1, base + height, z + rng.float() * 2 - 1];
  stalk(mesh, [x, base - 0.5, z], top, 0.32, 'stalk');
  const yaw = rng.float() * TURN;
  const pairs = height > 6.5 ? 2 : 1;
  for (let pair = 0; pair < pairs; pair++) {
    const length = (pair === 0 ? 3.4 : 5.2) + rng.float() * 1.6;
    for (let side = 0; side < 2; side++) {
      leafAt(mesh, {
        foot: [top[0], top[1] - (pairs - 1 - pair) * height * 0.4, top[2]],
        yaw: yaw + side * Math.PI + pair * 1.5,
        pitch: 0.35 + pair * 0.25,
        length,
        width: length * 0.62,
        slot: 'plant_green_light',
        kind: 'oval',
        column: side,
      });
    }
  }
}

/** A dry twig on the ground, forked at its middle. */
export function addTwig({ mesh, ground, x, z, seed, rng }: Planted): void {
  mesh.plant('always', seed, 0, 0);
  const yaw = rng.float() * TURN;
  const length = 16 + rng.float() * 34;
  const radius = 0.55 + length * 0.018;
  const slot = rng.float() < 0.5 ? 'twig' : 'twig_dark';
  const way = (from: Vec3, turn: number, long: number, thick: number): Vec3 => {
    const path: Vec3[] = [from];
    let [px, , pz] = from;
    let heading = turn;
    for (let k = 1; k <= 4; k++) {
      heading += rng.float() * 0.5 - 0.25;
      px += (Math.cos(heading) * long) / 4;
      pz += (Math.sin(heading) * long) / 4;
      path.push([px, ground.heightAt(px, pz) + thick * (0.6 + 0.5 * (k % 2)), pz]);
    }
    const { points, triangles } = rod(
      path,
      [1, 0.92, 0.8, 0.66, 0.25].map((r) => r * thick),
      6,
    );
    mesh.surface(points, triangles, slot);
    return path[2] ?? from;
  };
  const fork = way([x, ground.heightAt(x, z) + radius * 0.7, z], yaw, length, radius);
  way(fork, yaw + (rng.float() < 0.5 ? 0.8 : -0.8), length * 0.4, radius * 0.6);
}

/** A splinter of bark with a broken outline, lying hollow side down. */
export function addBark({ mesh, ground, x, z, seed, rng }: Planted): void {
  mesh.plant('always', seed, 0, 0);
  const [long, wide] = [3.5 + rng.float() * 7, 1.8 + rng.float() * 2.4];
  const thick = 0.5 + rng.float() * 0.5;
  const yaw = rng.float() * TURN;
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  const outline = Array.from({ length: BARK_CORNERS }, () => 0.72 + rng.float() * 0.4);
  const points: number[] = [];
  const triangles: number[] = [];
  // From its middle out over the top, and down round the broken edge.
  for (const [out, down] of BARK_RINGS) {
    outline.forEach((share, k) => {
      const angle = (k / BARK_CORNERS) * TURN;
      const [along, across] = [Math.cos(angle) * long * share * out, Math.sin(angle) * wide * out];
      const [px, pz] = [x + along * cos - across * sin, z + along * sin + across * cos];
      const arch = wide * 0.3 * (1 - (across / wide) ** 2);
      points.push(px, ground.heightAt(px, pz) + arch + thick * (1 - down), pz);
    });
  }
  for (let ring = 0; ring + 1 < BARK_RINGS.length; ring++) {
    for (let k = 0; k < BARK_CORNERS; k++) {
      const next = (k + 1) % BARK_CORNERS;
      const [a, b] = [ring * BARK_CORNERS + k, ring * BARK_CORNERS + next];
      triangles.push(a, b, a + BARK_CORNERS, b, b + BARK_CORNERS, a + BARK_CORNERS);
    }
  }
  mesh.surface(points, triangles, rng.float() < 0.5 ? 'wood_hollow' : 'cone');
}

/** A tuft of rushes at the water: stiff narrow blades, some with a brown flower at the side. */
export function addRush({ mesh, ground, x, z, seed, rng }: Planted): void {
  const base = ground.heightAt(x, z) - 1;
  mesh.plant('always', seed, base, HERB_BEND);
  const count = 11 + rng.int(9);
  for (let k = 0; k < count; k++) {
    const yaw = rng.float() * TURN;
    const far = rng.float() * 3.5;
    const height = 26 + rng.float() * 34;
    const lean = 0.05 + rng.float() * 0.2;
    const foot: Vec3 = [x + Math.cos(yaw) * far, base, z + Math.sin(yaw) * far];
    const [dx, dz] = [Math.cos(yaw) * height * lean, Math.sin(yaw) * height * lean];
    const top: Vec3 = [foot[0] + dx, base + height, foot[2] + dz];
    stalk(mesh, foot, top, 0.6, k % 4 === 0 ? 'plant_green_light' : 'stalk', [
      -dx * 0.3,
      -dz * 0.3,
    ]);
    if (k % 5 !== 2) continue;
    const at: Vec3 = [foot[0] + dx * 0.8, base + height * 0.82, foot[2] + dz * 0.8];
    lump(mesh, at, [1.7, 2.3, 1.7], 'cone', 1, { rough: 0.3, phase: k });
  }
}

/** One small stone, sunk by a third. */
export function addPebble({ mesh, ground, x, z, seed, rng }: Planted, radius: number): void {
  mesh.plant('always', seed, 0, 0);
  const high = radius * (0.5 + rng.float() * 0.3);
  const slot = STONES[rng.int(STONES.length)] ?? 'stone';
  lump(
    mesh,
    [x, ground.heightAt(x, z) + high * 0.35, z],
    [radius, high, radius * (0.65 + rng.float() * 0.35)],
    slot,
    radius > 2.2 ? 2 : 1,
    { rough: 0.22, phase: rng.float() * 10, yaw: rng.float() * TURN },
  );
}

/** A root lying half in the soil, winding and thinning out, with a side root. */
export function addRoot(
  { mesh, ground, x, z, seed, rng }: Planted,
  yaw: number,
  lengthMm: number,
  radiusMm: number,
): void {
  mesh.plant('always', seed, 0, 0);
  const grow = (from: Vec3, turn: number, long: number, thick: number): Vec3 => {
    const path: Vec3[] = [];
    const radii: number[] = [];
    let [px, , pz] = from;
    let heading = turn;
    for (let k = 0; k <= ROOT_PIECES; k++) {
      const t = k / ROOT_PIECES;
      const radius = thick * (1 - 0.8 * t) * (0.9 + rng.float() * 0.2);
      // It comes out of the ground and goes back into it at its end.
      const rise =
        ROOT_OUT + 0.35 * Math.sin(t * 9 + turn) - (t > 0.9 ? 1.6 : 0) - (k === 0 ? 1 : 0);
      path.push([px, ground.heightAt(px, pz) + radius * rise, pz]);
      radii.push(radius);
      heading += rng.float() * 0.7 - 0.35;
      px += (Math.cos(heading) * long) / ROOT_PIECES;
      pz += (Math.sin(heading) * long) / ROOT_PIECES;
    }
    const { points, triangles } = rod(path, radii, 8);
    mesh.surface(points, triangles, 'twig');
    return path[5 + rng.int(4)] ?? from;
  };
  const fork = grow([x, 0, z], yaw, lengthMm, radiusMm);
  grow(fork, yaw + (rng.float() < 0.5 ? 0.9 : -0.9), lengthMm * 0.5, radiusMm * 0.55);
}
