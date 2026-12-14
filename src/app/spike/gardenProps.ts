import type { Rng } from '@domain/core/Rng';
import type { GardenGround } from '@domain/world/GardenGround';
import type { PropMesh } from '@view3d/garden/GardenPropsView';

type Rgb = readonly [number, number, number];

/** Where grass must not grow: circles on the ground (x, z, radius), mm. */
export interface GroundCircle {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

/** The ground the stand-in props are placed on. */
interface PropGround {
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
export function buildGardenProps(ground: GardenGround, rng: Rng): GardenProps {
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

  for (let i = 0; i < STONE_COUNT; i++) {
    const radius = 6 + rng.float() * 18;
    const spot = freeSpot(taken, radius, terrain.halfMm * 0.85, rng);
    if (!spot) continue;
    addStone(mesh, terrain, spot.x, spot.z, radius, rng);
    exclusions.push({ x: spot.x, z: spot.z, radius: radius + 3 });
    taken.push({ x: spot.x, z: spot.z, radius: radius + 8 });
  }

  for (let i = 0; i < FALLEN_LEAF_COUNT; i++) {
    const x = (rng.float() * 2 - 1) * terrain.halfMm * 0.9;
    const z = (rng.float() * 2 - 1) * terrain.halfMm * 0.9;
    if (Math.hypot(x - ex, z - ez) < 35) continue;
    addFallenLeaf(mesh, terrain, x, z, rng);
  }

  return { mesh: mesh.build(), exclusions, aphidPlant };
}

function freeSpot(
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

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
function addStone(
  mesh: PropMeshBuilder,
  terrain: PropGround,
  cx: number,
  cz: number,
  radius: number,
  rng: Rng,
): void {
  const squash = 0.45 + rng.float() * 0.25;
  const yaw = rng.float() * Math.PI * 2;
  const phase = rng.float() * 10;
  const cy = terrain.heightAt(cx, cz) - radius * squash * 0.3;
  const shade = 0.9 + rng.float() * 0.2;
  const point = (dx: number, dy: number, dz: number, out: number[]): void => {
    // Lumpy, but a function of the direction only, so shared vertices stay shared.
    const lump = 1 + 0.13 * Math.sin(3.1 * dx + phase) * Math.sin(2.7 * dz - phase) + 0.07 * dy;
    const x = dx * radius * lump;
    const z = dz * radius * lump * 0.85;
    out[0] = cx + x * Math.cos(yaw) - z * Math.sin(yaw);
    out[1] = cy + dy * radius * squash * lump;
    out[2] = cz + x * Math.sin(yaw) + z * Math.cos(yaw);
  };
  const a: number[] = [0, 0, 0];
  const b: number[] = [0, 0, 0];
  const c: number[] = [0, 0, 0];
  for (const [u, v, w] of icosphereFaces()) {
    point(u[0] ?? 0, u[1] ?? 0, u[2] ?? 0, a);
    point(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, b);
    point(w[0] ?? 0, w[1] ?? 0, w[2] ?? 0, c);
    const up = ((u[1] ?? 0) + (v[1] ?? 0) + (w[1] ?? 0)) / 3;
    const facet =
      0.92 + 0.16 * hash01((u[0] ?? 0) * 7.1 + (v[1] ?? 0) * 3.3 + (w[2] ?? 0) * 5.7 + phase);
    const moss = up > 0.55 ? 0.35 : 0;
    mesh.triangle(a, b, c, (k) => mix(STONE[k], MOSS[k], moss) * shade * facet);
  }
}

function addFallenLeaf(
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

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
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
  const a: number[] = [0, 0, 0];
  const b: number[] = [0, 0, 0];
  const c: number[] = [0, 0, 0];
  for (const [u, v, w] of icosphereFaces()) {
    for (let k = 0; k < 3; k++) {
      a[k] = (head[k] ?? 0) + (u[k] ?? 0) * (k === 1 ? 4 : 9);
      b[k] = (head[k] ?? 0) + (v[k] ?? 0) * (k === 1 ? 4 : 9);
      c[k] = (head[k] ?? 0) + (w[k] ?? 0) * (k === 1 ? 4 : 9);
    }
    mesh.triangle(a, b, c, (k) => FLOWER[k] * (0.92 + 0.08 * ((u[1] ?? 0) + 1)));
  }
}

/** A six-sided tapering stem along `at(t)`, t from 0 (ground) to 1 (top). */
function addStem(
  mesh: PropMeshBuilder,
  at: (t: number, out: number[]) => void,
  baseRadius: number,
  topRadius: number,
  color: Rgb,
): void {
  const segments = 4;
  const sides = 6;
  const p0: number[] = [0, 0, 0];
  const p1: number[] = [0, 0, 0];
  const a: number[] = [0, 0, 0];
  const b: number[] = [0, 0, 0];
  const c: number[] = [0, 0, 0];
  const d: number[] = [0, 0, 0];
  for (let s = 0; s < segments; s++) {
    const t0 = s / segments;
    const t1 = (s + 1) / segments;
    at(t0, p0);
    at(t1, p1);
    const r0 = baseRadius + (topRadius - baseRadius) * t0;
    const r1 = baseRadius + (topRadius - baseRadius) * t1;
    for (let k = 0; k < sides; k++) {
      const angle0 = (k / sides) * Math.PI * 2;
      const angle1 = ((k + 1) / sides) * Math.PI * 2;
      ring(p0, r0, angle0, a);
      ring(p0, r0, angle1, b);
      ring(p1, r1, angle0, c);
      ring(p1, r1, angle1, d);
      const shade = 0.85 + 0.15 * Math.cos(angle0 - 0.6);
      mesh.triangle(a, c, b, (channel) => color[channel] * shade);
      mesh.triangle(b, c, d, (channel) => color[channel] * shade);
    }
  }
}

function ring(centre: readonly number[], radius: number, angle: number, out: number[]): void {
  out[0] = (centre[0] ?? 0) + Math.cos(angle) * radius;
  out[1] = centre[1] ?? 0;
  out[2] = (centre[2] ?? 0) + Math.sin(angle) * radius;
}

/** A pointed leaf from `base`, along `yaw`, rising by `pitch` radians, folded on its midrib. */
function addLeaf(
  mesh: PropMeshBuilder,
  base: readonly number[],
  yaw: number,
  pitch: number,
  length: number,
  width: number,
  color: Rgb,
  shade: number,
): void {
  const point = (along: number, side: number, out: number[]): void => {
    // Rises along the midrib and droops towards the tip; the halves fold up a little.
    const rise = Math.sin(pitch) * along - (0.35 * (along * along)) / length;
    const fold = Math.abs(side) * 0.25;
    const forward = Math.cos(pitch) * along;
    out[0] = (base[0] ?? 0) + Math.cos(yaw) * forward - Math.sin(yaw) * side;
    out[1] = (base[1] ?? 0) + rise + fold;
    out[2] = (base[2] ?? 0) + Math.sin(yaw) * forward + Math.cos(yaw) * side;
  };
  const stalk: number[] = [0, 0, 0];
  const left: number[] = [0, 0, 0];
  const right: number[] = [0, 0, 0];
  const mid: number[] = [0, 0, 0];
  const tip: number[] = [0, 0, 0];
  point(length * 0.12, 0, stalk);
  point(length * 0.45, width / 2, left);
  point(length * 0.45, -width / 2, right);
  point(length * 0.45, 0, mid);
  point(length, 0, tip);
  const lit = (channel: 0 | 1 | 2) => color[channel] * shade;
  const dim = (channel: 0 | 1 | 2) => color[channel] * shade * 0.88;
  mesh.triangle(stalk, mid, left, lit);
  mesh.triangle(stalk, right, mid, dim);
  mesh.triangle(mid, tip, left, lit);
  mesh.triangle(mid, right, tip, dim);
}

/** x, z pairs of a pointed oval leaf outline around its centre, `points` points. */
function leafOutline(length: number, width: number, points: number): number[] {
  const out: number[] = [];
  for (let k = 0; k < points; k++) {
    const t = (k / points) * Math.PI * 2;
    const cos = Math.cos(t);
    const sin = Math.sin(t);
    out.push((length / 2) * cos, (width / 2) * sin * (1 - 0.35 * cos * cos));
  }
  return out;
}

let icosphereCache: [number[], number[], number[]][] | null = null;

/** The faces of a once-subdivided unit icosahedron (80 triangles), outward winding. */
function icosphereFaces(): readonly [number[], number[], number[]][] {
  if (icosphereCache) return icosphereCache;
  const g = (1 + Math.sqrt(5)) / 2;
  // biome-ignore format: a compact table of the 12 icosahedron vertices
  const vertices = [
    [-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0],
    [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g],
    [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1],
  ].map(normalise);
  // biome-ignore format: a compact table of the 20 icosahedron faces
  const faces = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  const out: [number[], number[], number[]][] = [];
  for (const [i, j, k] of faces) {
    const a = vertices[i ?? 0] ?? [0, 1, 0];
    const b = vertices[j ?? 0] ?? [0, 1, 0];
    const c = vertices[k ?? 0] ?? [0, 1, 0];
    const ab = normalise(a.map((v, n) => v + (b[n] ?? 0)));
    const bc = normalise(b.map((v, n) => v + (c[n] ?? 0)));
    const ca = normalise(c.map((v, n) => v + (a[n] ?? 0)));
    out.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]);
  }
  icosphereCache = out;
  return out;
}

function normalise(v: readonly number[]): number[] {
  const length = Math.hypot(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0) || 1;
  return [(v[0] ?? 0) / length, (v[1] ?? 0) / length, (v[2] ?? 0) / length];
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function hash01(value: number): number {
  const s = Math.sin(value * 12.9898) * 43_758.5453;
  return s - Math.floor(s);
}

/** Collects flat-shaded triangles; built once, so plain arrays are fine. */
class PropMeshBuilder {
  readonly #positions: number[] = [];
  readonly #normals: number[] = [];
  readonly #colors: number[] = [];

  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
  triangle(
    a: readonly number[],
    b: readonly number[],
    c: readonly number[],
    color: (channel: 0 | 1 | 2) => number,
  ): void {
    const ux = (b[0] ?? 0) - (a[0] ?? 0);
    const uy = (b[1] ?? 0) - (a[1] ?? 0);
    const uz = (b[2] ?? 0) - (a[2] ?? 0);
    const vx = (c[0] ?? 0) - (a[0] ?? 0);
    const vy = (c[1] ?? 0) - (a[1] ?? 0);
    const vz = (c[2] ?? 0) - (a[2] ?? 0);
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz) || 1;
    const r = Math.round(Math.max(0, Math.min(1, color(0))) * 255);
    const g = Math.round(Math.max(0, Math.min(1, color(1))) * 255);
    const bl = Math.round(Math.max(0, Math.min(1, color(2))) * 255);
    for (const p of [a, b, c]) {
      this.#positions.push(p[0] ?? 0, p[1] ?? 0, p[2] ?? 0);
      this.#normals.push(nx / length, ny / length, nz / length);
      this.#colors.push(r, g, bl);
    }
  }

  build(): PropMesh {
    return {
      positions: Float32Array.from(this.#positions),
      normals: Float32Array.from(this.#normals),
      colors: Uint8Array.from(this.#colors),
    };
  }
}
