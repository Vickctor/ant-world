import { FOREST_DETAIL } from '@content/forestDetail';
import { SeededRng } from '@domain/core/SeededRng';
import { GRASS_FLOATS_PER_TUFT, GrassField } from '@view3d/garden/GrassField';
import { type ClumpSpot, gatherTuft } from '@view3d/garden/grassClumps';
import { GRASS_DENSITY_PER_DM2, type GrassLevel } from '@view3d/garden/grassLod';
import { grassTufts } from '@view3d/garden/grassTuft';
import type { GroundVeil } from '@view3d/gfx/GardenVeil';
import type { GrassParting } from '@view3d/gfx/GrassParting';
import type { SeasonLook } from '@view3d/gfx/SeasonLook';
import type { PropGround } from '../groundProps';
import type { ForestPlots } from './forestPlots';

const MM2_PER_DM2 = 10_000;

interface Tufts {
  readonly count: number;
  readonly data: Float32Array;
  readonly rank: Float32Array;
}

/** How thick the grass grows at (x, z), 0 … 1: in patches of a few decimetres. */
function grassPatch(x: number, z: number): number {
  const wave =
    Math.sin(x * 0.011 + 1.3) * Math.sin(z * 0.009 + 0.4) + 0.5 * Math.sin((x + z) * 0.023);
  return Math.min(1, Math.max(0, (wave - FOREST_DETAIL.grass.from) * 4));
}

/** The grass patches of the known regions nearest to the place looked at (M8-28), in one draw call. */
export class FarGrass {
  readonly field: GrassField;
  readonly #plots: ForestPlots;
  readonly #ground: PropGround;
  readonly #perRegion: number;
  /** By region shown: its tufts, scattered once. */
  readonly #tufts = new Map<number, Tufts>();
  readonly #data: Float32Array;
  readonly #rank: Float32Array;

  constructor(
    plots: ForestPlots,
    ground: PropGround,
    level: Exclude<GrassLevel, 'off'>,
    veil: GroundVeil,
    look: SeasonLook,
    parting: GrassParting,
  ) {
    this.#plots = plots;
    this.#ground = ground;
    const { share, regions } = FOREST_DETAIL.grass;
    this.#perRegion = Math.round(
      (GRASS_DENSITY_PER_DM2[level] * share * plots.regionMm ** 2) / MM2_PER_DM2,
    );
    const capacity = this.#perRegion * regions;
    this.#data = new Float32Array(capacity * GRASS_FLOATS_PER_TUFT);
    this.#rank = new Float32Array(capacity);
    this.field = new GrassField(grassTufts(), capacity, veil, look, parting);
  }

  /** The regions shown changed: their grass, as much of it as there is room for. */
  show(regions: readonly number[]): void {
    const shown = new Set(regions);
    for (const region of this.#tufts.keys()) {
      if (!shown.has(region)) this.#tufts.delete(region);
    }
    let count = 0;
    for (const region of regions) {
      let tufts = this.#tufts.get(region);
      if (!tufts) {
        tufts = this.#scatter(region);
        this.#tufts.set(region, tufts);
      }
      if (count + tufts.count > this.#rank.length) break;
      this.#data.set(tufts.data, count * GRASS_FLOATS_PER_TUFT);
      this.#rank.set(tufts.rank, count);
      count += tufts.count;
    }
    this.field.setTufts(this.#data, this.#rank, count);
  }

  #scatter(region: number): Tufts {
    const rng = new SeededRng((FOREST_DETAIL.grass.seed ^ Math.imul(region + 1, 0x9e3779b1)) >>> 0);
    const data = new Float32Array(this.#perRegion * GRASS_FLOATS_PER_TUFT);
    const rank = new Float32Array(this.#perRegion);
    const spot: ClumpSpot = { x: 0, z: 0, height: 1 };
    let count = 0;
    for (const { x, z } of this.#plots.scatter(region, this.#perRegion - 1, rng)) {
      if (rng.float() >= grassPatch(x, z)) continue;
      gatherTuft(x, z, spot);
      const o = count * GRASS_FLOATS_PER_TUFT;
      data[o] = spot.x;
      data[o + 1] = this.#ground.heightAt(spot.x, spot.z);
      data[o + 2] = spot.z;
      data[o + 3] = rng.float() * Math.PI * 2;
      data[o + 4] = (0.55 + 0.5 * rng.float()) * spot.height;
      data[o + 5] = 0.85 + 0.3 * rng.float();
      data[o + 6] = rng.float();
      data[o + 7] = rng.float() * Math.PI * 2;
      rank[count++] = rng.float();
    }
    return {
      count,
      data: data.slice(0, count * GRASS_FLOATS_PER_TUFT),
      rank: rank.slice(0, count),
    };
  }
}
