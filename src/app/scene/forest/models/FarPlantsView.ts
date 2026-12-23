import { FOREST_DETAIL } from '@content/forestDetail';
import type { Material, Object3D, PerspectiveCamera } from '@view3d/gfx/three';
import type { ForestPlots } from '../far/forestPlots';
import type { ModelCopy } from './bakeModels';
import type { ForestModels } from './ForestModels';
import { LodChunks } from './LodChunks';
import { bushCopy, saplingCopy } from './plantCopies';

/** Regions along a side of a square drawn as one mesh. */
const SQUARE_REGIONS = 5;

/**
 * The bushes and young trees of the 20 m forest's regions an ant has been in (M7-03b). They bear
 * no fruit in the model, so none shows on them.
 */
export class FarPlantsView {
  readonly #chunks: LodChunks;
  readonly #models: ForestModels;
  readonly #plots: ForestPlots;
  readonly #squares = new Map<number, ModelCopy[]>();
  #version = -1;

  constructor(
    plots: ForestPlots,
    models: ForestModels,
    heightAt: (x: number, z: number) => number,
  ) {
    this.#plots = plots;
    this.#models = models;
    const sizeMm = plots.regionMm * SQUARE_REGIONS;
    this.#chunks = new LodChunks(sizeMm, FOREST_DETAIL.plants, models, heightAt, true);
    this.#chunks.object.name = 'FarPlants';
  }

  get object(): Object3D {
    return this.#chunks.object;
  }

  /** An ant has come to `region` for the first time: what stands there shows from now on. */
  reveal(region: number): void {
    const { saplings, bushes } = this.#plots.at(region);
    if (saplings.length + bushes.length === 0) return;
    const { side } = this.#plots;
    const col = Math.floor((region % side) / SQUARE_REGIONS);
    const row = Math.floor(Math.floor(region / side) / SQUARE_REGIONS);
    const copies = this.#squares.get(row * side + col) ?? [];
    for (const sapling of saplings) copies.push(saplingCopy(sapling, null));
    for (const bush of bushes) copies.push(bushCopy(bush, null));
    this.#squares.set(row * side + col, copies);
    const middle = side / SQUARE_REGIONS / 2;
    this.#chunks.set(col - middle, row - middle, copies);
  }

  update(dt: number, camera: PerspectiveCamera, material: Material | null): void {
    if (!material || !this.#models.ready) return;
    if (this.#models.version !== this.#version) {
      this.#version = this.#models.version;
      this.#chunks.refresh();
    }
    this.#chunks.update(dt, camera, material);
  }

  dispose(): void {
    this.#chunks.dispose();
  }
}
