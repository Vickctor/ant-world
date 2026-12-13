import type { ChamberPurpose } from '../world/Zone';
import { AIR, type SoilMaterialId, type SoilMaterialTable } from './SoilMaterial';
import { VoxelGrid } from './VoxelGrid';

type Vec2 = readonly [number, number];
type Vec3 = readonly [number, number, number];

/**
 * A nest slice as data (`content/blueprints/nestSlice.ts`): size, soil layers, stones and the
 * starting tunnels and chambers. Shapes use voxels, with depth measured from the top down.
 */
export interface NestBlueprint {
  readonly voxelMm: number;
  readonly widthVoxels: number;
  readonly depthVoxels: number;
  readonly thicknessVoxels: number;
  readonly chunkVoxels: Vec3;
  readonly outsideMaterial: string;
  readonly strata: readonly { readonly material: string; readonly fromTopVoxels: number }[];
  readonly strataWaveVoxels: number;
  readonly stones: readonly { readonly centre: Vec3; readonly radii: Vec3 }[];
  readonly tunnelDepthVoxels: number;
  readonly chamberDepthVoxels: number;
  readonly entranceXVoxel: number;
  /** x0, depth0, x1, depth1, radius. */
  readonly tunnels: readonly (readonly [number, number, number, number, number])[];
  readonly chambers: readonly NestChamber[];
}

/** A chamber of the starting nest: an ellipse open to the cut face. */
export interface NestChamber {
  /** Centre x and depth (voxels). */
  readonly centre: Vec2;
  /** Radii along x and y (voxels). */
  readonly radii: Vec2;
  /** What the colony keeps there; null for a chamber with no use yet. */
  readonly purpose: ChamberPurpose | null;
}

/** The slice's voxels: layers, stones, then the hand-drawn tunnels and chambers. */
export function buildNestGrid(blueprint: NestBlueprint, materials: SoilMaterialTable): VoxelGrid {
  const sx = blueprint.widthVoxels;
  const sy = blueprint.depthVoxels;
  const sz = blueprint.thicknessVoxels;
  const data = new Uint8Array(sx * sy * sz);
  const strata = blueprint.strata.map((s) => ({
    id: materials.idOf(s.material),
    from: s.fromTopVoxels,
  }));

  for (let x = 0; x < sx; x++) {
    for (let depth = 0; depth < sy; depth++) {
      const id = stratumAt(strata, x, depth, blueprint.strataWaveVoxels);
      const y = sy - 1 - depth;
      for (let z = 0; z < sz; z++) {
        data[x + sx * (y + sy * z)] = id;
      }
    }
  }

  const stone = materials.idOf('stone');
  for (const s of blueprint.stones) {
    fillEllipsoid(data, sx, sy, sz, s.centre, s.radii, stone);
  }
  const front = sz - 1;
  for (const [x0, d0, x1, d1, radius] of blueprint.tunnels) {
    carveCapsule(data, sx, sy, sz, [x0, d0], [x1, d1], radius, front - blueprint.tunnelDepthVoxels);
  }
  for (const chamber of blueprint.chambers) {
    carveEllipse(
      data,
      sx,
      sy,
      sz,
      chamber.centre,
      chamber.radii,
      front - blueprint.chamberDepthVoxels,
    );
  }

  return new VoxelGrid(
    { sx, sy, sz, voxelMm: blueprint.voxelMm },
    data,
    materials.idOf(blueprint.outsideMaterial),
  );
}

/** Grid y of a depth measured from the top. */
export function depthToY(blueprint: NestBlueprint, depth: number): number {
  return blueprint.depthVoxels - 1 - depth;
}

function stratumAt(
  strata: readonly { id: SoilMaterialId; from: number }[],
  x: number,
  depth: number,
  wave: number,
): SoilMaterialId {
  let id = strata[0]?.id ?? AIR;
  for (let i = 1; i < strata.length; i++) {
    const layer = strata[i];
    if (!layer) continue;
    const border =
      layer.from + wave * (Math.sin(x * 0.083 + i * 1.7) * 0.7 + Math.sin(x * 0.21 + i) * 0.3);
    if (depth >= border) {
      id = layer.id;
    }
  }
  return id;
}

function fillEllipsoid(
  data: Uint8Array,
  sx: number,
  sy: number,
  sz: number,
  centre: Vec3,
  radii: Vec3,
  id: SoilMaterialId,
): void {
  const [cx, cd, cz] = centre;
  const [rx, ry, rz] = radii;
  const cy = sy - 1 - cd;
  for (let z = 0; z < sz; z++) {
    for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(sy - 1, cy + ry); y++) {
      for (let x = Math.max(0, Math.floor(cx - rx)); x <= Math.min(sx - 1, cx + rx); x++) {
        const u = (x - cx) / rx;
        const v = (y - cy) / ry;
        const w = (z - cz) / rz;
        if (u * u + v * v + w * w <= 1) {
          data[x + sx * (y + sy * z)] = id;
        }
      }
    }
  }
}

/** Air within `radius` of the segment, from `zMin` exclusive to the cut face. */
function carveCapsule(
  data: Uint8Array,
  sx: number,
  sy: number,
  sz: number,
  a: Vec2,
  b: Vec2,
  radius: number,
  zMin: number,
): void {
  const ax = a[0];
  const ay = sy - 1 - a[1];
  const bx = b[0];
  const by = sy - 1 - b[1];
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy || 1;
  const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - radius));
  const x1 = Math.min(sx - 1, Math.ceil(Math.max(ax, bx) + radius));
  const y0 = Math.max(0, Math.floor(Math.min(ay, by) - radius));
  const y1 = Math.min(sy - 1, Math.ceil(Math.max(ay, by) + radius));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const s = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / lengthSq));
      if (Math.hypot(x - (ax + s * dx), y - (ay + s * dy)) <= radius) {
        for (let z = zMin + 1; z < sz; z++) {
          data[x + sx * (y + sy * z)] = AIR;
        }
      }
    }
  }
}

function carveEllipse(
  data: Uint8Array,
  sx: number,
  sy: number,
  sz: number,
  centre: Vec2,
  radii: Vec2,
  zMin: number,
): void {
  const cx = centre[0];
  const cy = sy - 1 - centre[1];
  const [rx, ry] = radii;
  for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(sy - 1, cy + ry); y++) {
    for (let x = Math.max(0, Math.floor(cx - rx)); x <= Math.min(sx - 1, cx + rx); x++) {
      const u = (x - cx) / rx;
      const v = (y - cy) / ry;
      if (u * u + v * v <= 1) {
        for (let z = zMin + 1; z < sz; z++) {
          data[x + sx * (y + sy * z)] = AIR;
        }
      }
    }
  }
}
