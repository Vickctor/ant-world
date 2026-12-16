import type { GardenBlueprint, GardenPlant } from './GardenBlueprint';
import type { GroundObstacle } from './SurfaceNav';
import type { SurfaceRaise } from './SurfaceRaise';
import { SurfaceTerrain } from './SurfaceTerrain';

/** How far the hole's darkening and the mound's colour reach, relative to their radii. */
const HOLE_COVER_SCALE = 1.3;
const MOUND_COVER_FALLOFF = 1.4;
/** Points around a footprint sampled for the lowest ground under it. */
const FOOTPRINT_SAMPLES = 8;
/** A plant stands on the lowest ground under this share of its rosette. */
const PLANT_FOOTING = 0.5;
/** Raised soil this deep (mm) covers the ground fully: no grass, the mound's colour. */
const RAISED_COVER_MM = 0.6;

/**
 * The garden's ground built from its blueprint (docs/ARCHITECTURE.md "Élőhelyek"): a rolling
 * relief that fades out at the patch edge, the raised lawn on the far side, and the crater-like
 * mound around the nest entrance. The shape is a pure function of the blueprint, so every game
 * has the same garden. `terrain` samples it on the blueprint's grid; that is the ground the ants
 * walk on and the one that is drawn. The cover functions tell the view what grows where.
 * The soil the diggers carry out lies on top (`raise`, M3-01b) and counts as mound.
 */
export class GardenGround {
  readonly blueprint: GardenBlueprint;
  readonly terrain: SurfaceTerrain;
  /** Stones and plant rosettes: the surface navigation walks around them. */
  readonly obstacles: readonly GroundObstacle[];

  /** `raise`: the ground raised on the blueprint's (M3-01b); none: it never changes. */
  constructor(blueprint: GardenBlueprint, raise: SurfaceRaise | null = null) {
    this.blueprint = blueprint;
    const cells = GardenGround.side(blueprint) - 1;
    const cellMm = blueprint.sizeMm / cells;
    const half = blueprint.sizeMm / 2;
    const side = cells + 1;
    const heights = new Float32Array(side * side);
    for (let j = 0; j < side; j++) {
      for (let i = 0; i < side; i++) {
        heights[j * side + i] = this.shapeHeight(-half + i * cellMm, -half + j * cellMm);
      }
    }
    this.terrain = new SurfaceTerrain(cells, cellMm, heights, raise);
    this.obstacles = [
      ...blueprint.stones.map((s) => ({ x: s.x, z: s.z, radius: s.radiusMm })),
      ...blueprint.plants.map((p) => ({ x: p.x, z: p.z, radius: p.radiusMm })),
    ];
  }

  /** Samples along a side of the blueprint's height grid. */
  static side(blueprint: GardenBlueprint): number {
    return Math.max(2, Math.round(blueprint.sizeMm / blueprint.cellMm)) + 1;
  }

  get halfMm(): number {
    return this.terrain.halfMm;
  }

  /** The lowest ground at (x, z) and around a circle of `radius` (mm). */
  lowestUnder(x: number, z: number, radius: number): number {
    const terrain = this.terrain;
    let low = terrain.heightAt(x, z);
    for (let i = 0; i < FOOTPRINT_SAMPLES; i++) {
      const angle = (i / FOOTPRINT_SAMPLES) * Math.PI * 2;
      low = Math.min(
        low,
        terrain.heightAt(x + Math.cos(angle) * radius, z + Math.sin(angle) * radius),
      );
    }
    return low;
  }

  /** The height a plant's model stands at: what is drawn and what the ants climb. */
  plantBase(plant: GardenPlant): number {
    return this.lowestUnder(plant.x, plant.z, plant.radiusMm * PLANT_FOOTING);
  }

  /** The continuous shape (mm) the grid samples; for smooth normals. */
  shapeHeight(x: number, z: number): number {
    const b = this.blueprint;
    let relief = 0;
    for (const term of b.relief) {
      relief += term.amplitudeMm * wave(term.a, x, z) * wave(term.b, x, z);
    }
    const half = b.sizeMm / 2;
    const edge = 1 - smoothstep(b.edgeFalloff, 1, Math.max(Math.abs(x), Math.abs(z)) / half);
    const e = b.entrance;
    const r = Math.hypot(x - e.x, z - e.z);
    const ring = (r - e.moundRadiusMm) / e.moundWidthMm;
    const hole = r / e.holeRadiusMm;
    return (
      (relief + b.lawn.raiseMm * this.lawn(x, z)) * edge +
      e.moundHeightMm * Math.exp(-ring * ring) -
      e.holeDepthMm * Math.exp(-hole * hole)
    );
  }

  /** Lawn cover, 0 (bare soil) to 1 (lawn); defined beyond the patch as well. */
  lawn(x: number, z: number): number {
    const lawn = this.blueprint.lawn;
    let edge = lawn.edgeZMm;
    for (const w of lawn.waves) {
      edge += w.amplitudeMm * Math.sin(x * w.k + w.phase);
    }
    return smoothstep(-lawn.blendMm, lawn.blendMm, edge - z);
  }

  /** How much the entrance mound covers this point, 0 to 1. */
  mound(x: number, z: number): number {
    const e = this.blueprint.entrance;
    const r = Math.hypot(x - e.x, z - e.z);
    if (r <= e.moundRadiusMm) {
      return 1;
    }
    const u = (r - e.moundRadiusMm) / (e.moundWidthMm * MOUND_COVER_FALLOFF);
    const raised = Math.min(1, this.terrain.raisedAt(x, z) / RAISED_COVER_MM);
    return Math.max(Math.exp(-u * u), raised);
  }

  /** How dark the entrance hole makes this point, 0 to 1. */
  hole(x: number, z: number): number {
    const e = this.blueprint.entrance;
    const r = Math.hypot(x - e.x, z - e.z) / (e.holeRadiusMm * HOLE_COVER_SCALE);
    return Math.exp(-r * r);
  }
}

function wave(w: readonly [number, number, number], x: number, z: number): number {
  return Math.sin(w[0] * x + w[1] * z + w[2]);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}
