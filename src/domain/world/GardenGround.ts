import { growAreas } from './areaPlants';
import { BigForest } from './BigForest';
import { ForestAreas } from './ForestAreas';
import { beyondClearing, clearingSide, type ForestLayout, layoutForest } from './ForestLayout';
import type { GardenBlueprint, GardenPlant } from './GardenBlueprint';
import { gullyShare, landformHeight } from './Landforms';
import { bankShare, poolCircles, waterDepth } from './Pools';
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
  /** Stones and plant rosettes, and the forest's things: the surface navigation walks around them. */
  readonly obstacles: readonly GroundObstacle[];
  /** The standing water, as circles (M9-01e); among the obstacles too. */
  readonly water: readonly GroundObstacle[];
  /** The forest round the old patch (M7-02); null: the patch alone. */
  readonly forest: ForestLayout | null;

  /** The 20 m forest beyond the ground (M7-02c); null without one. */
  readonly outer: BigForest | null;
  /** The forest's ferny, mossy and flowery parts (M7-04); null: all of it is plain. */
  readonly areas: ForestAreas | null;

  /**
   * `raise`: the ground raised on the blueprint's (M3-01b); none: it never changes. `twin`:
   * another ground of the same blueprint, whose shape and forest are shared, not laid out again.
   */
  constructor(
    blueprint: GardenBlueprint,
    raise: SurfaceRaise | null = null,
    twin: GardenGround | null = null,
  ) {
    this.blueprint = blueprint;
    if (twin) {
      this.terrain = twin.terrain.raisedWith(raise);
      this.forest = twin.forest;
      this.obstacles = twin.obstacles;
      this.water = twin.water;
      this.outer = twin.outer;
      this.areas = twin.areas;
      return;
    }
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
    const patch = [
      ...blueprint.stones.map((s) => ({ x: s.x, z: s.z, radius: s.radiusMm })),
      ...blueprint.plants.map((p) => ({ x: p.x, z: p.z, radius: p.radiusMm })),
    ];
    const layout = blueprint.forest ? layoutForest(blueprint.forest, half, patch) : null;
    this.water = poolCircles(blueprint.pools ?? [], (x, z) => this.shapeHeight(x, z));
    this.obstacles = [...patch, ...(layout?.obstacles ?? []), ...this.water];
    this.outer = blueprint.outer ? new BigForest(blueprint.outer) : null;
    this.areas = blueprint.areas
      ? new ForestAreas(blueprint.areas, this.outer?.halfMm ?? half, (x, z) => this.inForest(x, z))
      : null;
    this.forest =
      layout && blueprint.forest && this.areas
        ? growAreas(layout, blueprint.forest, this.areas, half)
        : layout;
  }

  /** Samples along a side of the blueprint's height grid. */
  static side(blueprint: GardenBlueprint): number {
    return Math.max(2, Math.round(blueprint.sizeMm / blueprint.cellMm)) + 1;
  }

  get halfMm(): number {
    return this.terrain.halfMm;
  }

  /** The ground's height (mm) at (x, z), on the 20 m forest's rolling ground too. */
  heightAt(x: number, z: number): number {
    return this.outer?.isOuter(x, z) ? this.outer.heightAt(x, z) : this.terrain.heightAt(x, z);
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
    // The patch's relief fades out at the patch's edge, inside a forest too.
    const half = (b.forest?.patchMm ?? b.sizeMm) / 2;
    const edge = 1 - smoothstep(b.edgeFalloff, 1, Math.max(Math.abs(x), Math.abs(z)) / half);
    const e = b.entrance;
    const r = Math.hypot(x - e.x, z - e.z);
    const ring = (r - e.moundRadiusMm) / e.moundWidthMm;
    const hole = r / e.holeRadiusMm;
    return (
      (edge > 0 ? this.#patchHeight(x, z) * edge : 0) +
      (b.landforms ? landformHeight(b.landforms, x, z) : 0) +
      e.moundHeightMm * Math.exp(-ring * ring) -
      e.holeDepthMm * Math.exp(-hole * hole)
    );
  }

  /** The old patch's rolling relief and raised lawn, before they fade out at its edge (mm). */
  #patchHeight(x: number, z: number): number {
    let relief = 0;
    for (const term of this.blueprint.relief) {
      relief += term.amplitudeMm * wave(term.a, x, z) * wave(term.b, x, z);
    }
    return relief + this.blueprint.lawn.raiseMm * this.lawn(x, z);
  }

  /**
   * Lawn cover, 0 (bare soil) to 1 (lawn); defined beyond the patch as well. In a forest
   * (M7-02) the patch's lawn edge holds inside the clearing, and beyond its wavy edge the
   * forest floor's grass and moss take over.
   */
  lawn(x: number, z: number): number {
    const lawn = this.blueprint.lawn;
    let edge = lawn.edgeZMm;
    for (const w of lawn.waves) {
      edge += w.amplitudeMm * Math.sin(x * w.k + w.phase);
    }
    const patch = smoothstep(-lawn.blendMm, lawn.blendMm, edge - z);
    const forest = this.blueprint.forest;
    if (!forest) return patch;
    const { blendMm } = forest.clearing;
    const side = clearingSide(forest, x, z, blendMm);
    if (side < 0) return patch;
    const out = side > 0 ? blendMm : beyondClearing(forest, x, z);
    if (out <= 0) return patch;
    const t = Math.min(1, out / blendMm);
    const { coverMin, cover, patchy } = forest.floor;
    const waves =
      Math.sin(x * 0.011 + 1.3) * Math.sin(z * 0.009 + 0.4) + 0.5 * Math.sin((x + z) * 0.023);
    const floor = Math.min(1, Math.max(coverMin, cover + patchy * waves));
    return patch + (floor - patch) * t;
  }

  /** How deep in a gully (x, z) is, 0 … 1 (M9-01c): bare soil. */
  gully(x: number, z: number): number {
    const { landforms } = this.blueprint;
    return landforms ? gullyShare(landforms, x, z) : 0;
  }

  /** How deep the standing water is at (x, z) (mm; M9-01e); 0 on dry ground. */
  waterDepth(x: number, z: number): number {
    return waterDepth(this.blueprint.pools ?? [], (px, pz) => this.shapeHeight(px, pz), x, z);
  }

  /** The pool's muddy bank and bed (M9-01e), 0 … 1. */
  bank(x: number, z: number): number {
    return bankShare(this.blueprint.pools ?? [], (px, pz) => this.shapeHeight(px, pz), x, z);
  }

  /** Whether (x, z) lies in the forest, beyond the clearing (M7-02); never without one. */
  inForest(x: number, z: number): boolean {
    const forest = this.blueprint.forest;
    if (!forest) return false;
    const side = clearingSide(forest, x, z);
    return side === 0 ? beyondClearing(forest, x, z) > 0 : side > 0;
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
