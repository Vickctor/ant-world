import { FILM } from '../gfx/filmLook';
import { clumpCover } from './grassClumps';
import type { TerrainMesh } from './TerrainView';

/**
 * What the drawn ground is built from: the model's height grid and the cover functions of the
 * garden's ground (the domain `GardenGround` has this shape). Read once, when the mesh is built.
 */
export interface GroundShape {
  readonly halfMm: number;
  readonly terrain: {
    readonly cells: number;
    readonly cellMm: number;
    heightAt(x: number, z: number): number;
    /** The soil raised on the shape (M3-01b); none: nothing is. */
    raisedAt?(x: number, z: number): number;
  };
  /** The continuous shape the grid samples, for smooth normals. */
  shapeHeight(x: number, z: number): number;
  lawn(x: number, z: number): number;
  mound(x: number, z: number): number;
  hole(x: number, z: number): number;
  /** How deep in a rain-washed gully (M9-01c), 0 … 1. None: nowhere. */
  gully?(x: number, z: number): number;
  /** The pool's muddy bank and bed (M9-01e), 0 … 1. None: nowhere. */
  bank?(x: number, z: number): number;
  /** Under the trees round the clearing: the floor is litter, no lawn (MR-05). None: nowhere. */
  inForest?(x: number, z: number): boolean;
  /** The forest's ferny, mossy and flowery parts (M7-04); none: plain litter all over. */
  readonly areas?: GroundAreas | null;
}

/** How much of a patch of ferns, moss or flowers a place lies in, 0 … 1. */
export interface GroundAreas {
  share(kind: 'ferny' | 'mossy' | 'flowery', x: number, z: number): number;
}

type Rgb = readonly [number, number, number];

const BARE_SOIL: Rgb = FILM ? [0.235, 0.158, 0.098] : [0.42, 0.275, 0.155];
const DARK_SOIL: Rgb = FILM ? [0.13, 0.086, 0.054] : [0.3, 0.195, 0.11];
/** Under the grass clumps, and the lanes between them (M9-01b). */
const LAWN_GROUND: Rgb = FILM ? [0.085, 0.092, 0.036] : [0.17, 0.165, 0.07];
const LANE: Rgb = FILM ? [0.17, 0.118, 0.07] : [0.36, 0.24, 0.135];
/** The forest's floor: brown litter, with moss in wide patches. */
const LITTER: Rgb = FILM ? [0.17, 0.118, 0.07] : [0.3, 0.215, 0.13];
const LITTER_MOSS: Rgb = FILM ? [0.095, 0.115, 0.042] : [0.215, 0.225, 0.105];
const MOSS_SHARE = 0.55;
/** The floor's own colour in the forest's areas (M7-04), and how much of it shows. */
const AREA_TINTS = [
  ['ferny', [0.225, 0.19, 0.105]],
  ['mossy', [0.15, 0.2, 0.075]],
  ['flowery', [0.27, 0.255, 0.12]],
] as const;
const AREA_TINT_SHARE = 0.75;
/** The lawn's ground passes into the litter over about twice this (mm). */
const LITTER_EDGE_MM = 22;
/** A gully's broken walls and its washed floor (M9-01c). */
const GULLY_WALL: Rgb = FILM ? [0.15, 0.09, 0.05] : [0.27, 0.155, 0.08];
const GULLY_FLOOR: Rgb = FILM ? [0.27, 0.19, 0.12] : [0.46, 0.33, 0.2];
/** The mud at the pool, and the green that grows on its upper edge (M9-01e). */
const MUD: Rgb = FILM ? [0.085, 0.06, 0.038] : [0.135, 0.095, 0.058];
const BANK_GREEN: Rgb = FILM ? [0.09, 0.11, 0.036] : [0.17, 0.19, 0.075];
const MOUND: Rgb = FILM ? [0.25, 0.178, 0.112] : [0.54, 0.42, 0.27];
const HOLE: Rgb = FILM ? [0.07, 0.047, 0.03] : [0.17, 0.12, 0.08];
/** The mound's colour shows this strongly where it covers the ground. */
const MOUND_TINT = 0.85;
/** The hole's alpha (occlusion) darkens by up to this much. */
const HOLE_OCCLUSION = 0.45;
/** Soil colour patches: wave numbers (rad/mm) and phases of the bare-soil mottling. */
const MOTTLE = { kx: 0.09, kz: 0.08, phaseX: 2.1, phaseZ: 4, depth: 0.7 } as const;
/** Half a step for the normals' central differences (mm). */
const NORMAL_STEP_MM = 0.5;
/** The ground is even where a sample lies this near (mm) to the line between its neighbours. */
const EVEN_MM = 0.15;
/** The skirt's grid: about this coarse, aligned with the patch edge. */
const SKIRT_CELL_MM = 125;
/** The skirt fades into the horizon colour between these shares of its extent. */
const SKIRT_FADE_FROM = 1.3;
const SKIRT_FADE_TO = 0.85;

/** A box of height samples, their columns `i0`…`i1` and rows `j0`…`j1`, both ends included. */
export interface SampleBox {
  readonly i0: number;
  readonly j0: number;
  readonly i1: number;
  readonly j1: number;
}

/** The detailed patch: one vertex per height sample, two triangles per cell. */
export function buildTerrainMesh(ground: GroundShape): TerrainMesh {
  const { cells } = ground.terrain;
  const side = cells + 1;
  const mesh = {
    positions: new Float32Array(side * side * 3),
    normals: new Float32Array(side * side * 3),
    colors: new Uint8Array(side * side * 4),
    indices: gridIndices(cells, cells, () => true),
  };
  rewriteTerrain(ground, mesh, { i0: 0, j0: 0, i1: cells, j1: cells });
  return mesh;
}

/**
 * Writes the vertices of `box` again from the ground as it is now (M7-02): when the mound
 * grows, only the samples round it change, not the whole forest's ground.
 */
export function rewriteTerrain(ground: GroundShape, mesh: TerrainMesh, box: SampleBox): void {
  const { cells, cellMm } = ground.terrain;
  const half = ground.halfMm;
  const side = cells + 1;
  const { positions, normals, colors } = mesh;
  const rgba = new Float32Array(4);
  for (let j = Math.max(0, box.j0); j <= Math.min(cells, box.j1); j++) {
    for (let i = Math.max(0, box.i0); i <= Math.min(cells, box.i1); i++) {
      const v = j * side + i;
      const x = -half + i * cellMm;
      const z = -half + j * cellMm;
      positions[v * 3] = x;
      positions[v * 3 + 1] = ground.terrain.heightAt(x, z);
      positions[v * 3 + 2] = z;

      writeNormal(ground, x, z, normals, v * 3);
      groundColor(ground, x, z, rgba);
      writeColor(colors, v, rgba);
    }
  }
}

/**
 * The ground's normal at sample (x, z). Where the ground is even its slope comes from the height
 * grid, a hundred times cheaper than from the continuous shape (ADR-0152), which is asked only where
 * the ground bends sharply: at the hole's rim, the gully's walls and the patch's edge.
 */
function writeNormal(ground: GroundShape, x: number, z: number, out: Float32Array, o: number) {
  const hx = slopeAlong(ground, x, z, 1, 0);
  const hz = slopeAlong(ground, x, z, 0, 1);
  const length = Math.hypot(hx, 1, hz);
  out[o] = -hx / length;
  out[o + 1] = 1 / length;
  out[o + 2] = -hz / length;
}

/** The slope at (x, z) along x (`ax` 1) or z (`az` 1). */
function slopeAlong(ground: GroundShape, x: number, z: number, ax: 0 | 1, az: 0 | 1): number {
  const { terrain, halfMm } = ground;
  const step = terrain.cellMm;
  const inside = Math.abs(ax * x + az * z) < halfMm - step / 2;
  if (inside) {
    const before = terrain.heightAt(x - ax * step, z - az * step);
    const after = terrain.heightAt(x + ax * step, z + az * step);
    const bend = Math.abs(before + after - 2 * terrain.heightAt(x, z));
    if (bend < EVEN_MM) return (after - before) / (2 * step);
  }
  const e = NORMAL_STEP_MM;
  const rise =
    ground.shapeHeight(x + ax * e, z + az * e) - ground.shapeHeight(x - ax * e, z - az * e);
  return rise / (2 * e) + raisedSlope(ground, x, z, step, ax === 1 ? 0 : 1);
}

/** The raised soil's slope at (x, z) along x (`axis` 0) or z (1), over a cell each way. */
function raisedSlope(ground: GroundShape, x: number, z: number, step: number, axis: 0 | 1): number {
  const raisedAt = ground.terrain.raisedAt;
  if (!raisedAt) return 0;
  const terrain = ground.terrain;
  const dx = axis === 0 ? step : 0;
  const dz = axis === 1 ? step : 0;
  return (
    (raisedAt.call(terrain, x + dx, z + dz) - raisedAt.call(terrain, x - dx, z - dz)) / (2 * step)
  );
}

/**
 * A flat skirt from the patch edge out to `outerHalfMm`, coarse, fading into `horizon` so the
 * garden has no visible end. The patch edge lies on the skirt's grid lines.
 */
export function buildTerrainSkirt(
  ground: GroundShape,
  outerHalfMm: number,
  horizon: Rgb,
): TerrainMesh {
  const half = ground.halfMm;
  const perHalf = Math.max(1, Math.round(half / SKIRT_CELL_MM));
  const cell = half / perHalf;
  const cells = 2 * Math.ceil(outerHalfMm / cell);
  const outer = (cells / 2) * cell;
  const side = cells + 1;
  const positions = new Float32Array(side * side * 3);
  const normals = new Float32Array(side * side * 3);
  const colors = new Uint8Array(side * side * 4);
  const rgba = new Float32Array(4);
  for (let j = 0; j < side; j++) {
    for (let i = 0; i < side; i++) {
      const v = j * side + i;
      const x = -outer + i * cell;
      const z = -outer + j * cell;
      positions[v * 3] = x;
      positions[v * 3 + 2] = z;
      normals[v * 3 + 1] = 1;
      groundColor(ground, x, z, rgba);
      const fade = smoothstep(
        half * SKIRT_FADE_FROM,
        outer * SKIRT_FADE_TO,
        Math.max(Math.abs(x), Math.abs(z)),
      );
      for (let k = 0; k < 3; k++) {
        rgba[k] = (rgba[k] ?? 0) + ((horizon[k] ?? 0) - (rgba[k] ?? 0)) * fade;
      }
      writeColor(colors, v, rgba);
    }
  }
  const inner = half - 1e-3;
  const indices = gridIndices(cells, cells, (i, j) => {
    const x = -outer + (i + 0.5) * cell;
    const z = -outer + (j + 0.5) * cell;
    return Math.abs(x) > inner || Math.abs(z) > inner;
  });
  return { positions, normals, colors, indices };
}

/** Bare soil mottled, the lawn's ground, the mound's lighter soil, the hole's dark. */
function groundColor(ground: GroundShape, x: number, z: number, out: Float32Array): void {
  const variation =
    (FILM ? 0.35 * Math.sin(x * 0.021 + 1) * Math.sin(z * 0.026 + 2) : 0) +
    0.5 +
    0.5 * Math.sin(x * MOTTLE.kx + MOTTLE.phaseX) * Math.sin(z * MOTTLE.kz + MOTTLE.phaseZ);
  const lawn = ground.lawn(x, z);
  const mound = ground.mound(x, z) * MOUND_TINT;
  const hole = ground.hole(x, z);
  const gully = ground.gully?.(x, z) ?? 0;
  const bank = ground.bank?.(x, z) ?? 0;
  const wall = Math.min(1, 4 * gully * (1 - gully));
  const litter = litterShare(ground, x, z);
  const clump = lawn > 0 ? clumpCover(x, z) : 0;
  for (let k = 0; k < 3; k++) {
    const soil = mix(BARE_SOIL[k] ?? 0, DARK_SOIL[k] ?? 0, variation * MOTTLE.depth);
    const meadow = mix(LANE[k] ?? 0, LAWN_GROUND[k] ?? 0, clump);
    const green = mix(meadow, litterAt(x, z, k, ground.areas), litter);
    let value = mix(soil, green, lawn);
    value = mix(value, mix(GULLY_FLOOR[k] ?? 0, GULLY_WALL[k] ?? 0, wall), Math.min(1, gully * 2));
    value = mix(
      value,
      mix(BANK_GREEN[k] ?? 0, MUD[k] ?? 0, smoothstep(0.35, 0.7, bank)),
      smoothstep(0.08, 0.5, bank),
    );
    value = mix(value, MOUND[k] ?? 0, mound);
    value = mix(value, HOLE[k] ?? 0, hole);
    out[k] = value;
  }
  out[3] = 1 - HOLE_OCCLUSION * hole;
}

/** The forest floor's colour (channel `k`) at (x, z), the 2 m and the 20 m forest's alike. */
export function litterAt(
  x: number,
  z: number,
  k: number,
  areas: GroundAreas | null = null,
): number {
  const wide = Math.sin(x * 0.0031 + 1.3) * Math.sin(z * 0.0027 + 0.4);
  const small = Math.sin(x * 0.017 + z * 0.006) * Math.sin(z * 0.019 - x * 0.004 + 2);
  const moss = smoothstep(0.05, 0.8, 0.35 + wide * 0.5 + small * 0.35) * MOSS_SHARE;
  let value = mix(LITTER[k] ?? 0, LITTER_MOSS[k] ?? 0, moss);
  if (!areas) return value;
  for (const [kind, tint] of AREA_TINTS) {
    value = mix(value, tint[k] ?? 0, areas.share(kind, x, z) * AREA_TINT_SHARE);
  }
  return value;
}

/** How much of the ground at (x, z) is the forest's: the clearing's edge, softened. */
function litterShare(ground: GroundShape, x: number, z: number): number {
  if (!ground.inForest) return 0;
  const e = LITTER_EDGE_MM;
  let inside = ground.inForest(x, z) ? 1 : 0;
  if (ground.inForest(x + e, z)) inside++;
  if (ground.inForest(x - e, z)) inside++;
  if (ground.inForest(x, z + e)) inside++;
  if (ground.inForest(x, z - e)) inside++;
  return inside / 5;
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function writeColor(out: Uint8Array, vertex: number, rgba: Float32Array): void {
  for (let k = 0; k < 4; k++) {
    out[vertex * 4 + k] = Math.round(Math.max(0, Math.min(1, rgba[k] ?? 0)) * 255);
  }
}

/** Two upward-facing triangles per kept cell, split along the a–d diagonal. */
function gridIndices(
  columns: number,
  rows: number,
  keep: (column: number, row: number) => boolean,
): Uint32Array {
  const side = columns + 1;
  const out = new Uint32Array(columns * rows * 6);
  let n = 0;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      if (!keep(i, j)) continue;
      const a = j * side + i;
      const c = a + side;
      out[n++] = a;
      out[n++] = c + 1;
      out[n++] = a + 1;
      out[n++] = a;
      out[n++] = c;
      out[n++] = c + 1;
    }
  }
  return out.slice(0, n);
}
