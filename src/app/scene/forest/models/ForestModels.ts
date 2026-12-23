import type { AssetId, AssetLoader, Unsubscribe } from '@view3d/assets/AssetLoader';
import type { NatureMaps } from '@view3d/gfx/realistic/NatureMaps';
import { natureMapsOf } from '@view3d/gfx/realistic/NatureMaterial';
import type { BufferGeometry } from '@view3d/gfx/three';

/** The forest's models (assets-src/recipes/forest_*.py, M7-03a, M7-03b). */
export const FOREST_MODELS = [
  'trunk_pine',
  'trunk_oak',
  'trunk_beech',
  'trunk_birch',
  'log_mossy',
  'log_hollow',
  'stump_broken',
  'branch_forked',
  'branch_dry',
  'litter_oak',
  'litter_birch',
  'litter_beech',
  'litter_needles',
  'cone_pine',
  'bush_raspberry',
  'bush_blackberry',
  'bush_bilberry',
  'bush_hazel',
  'bush_sloe',
  'sapling_pine',
  'sapling_oak',
  'sapling_apple',
  'sapling_pear',
] as const satisfies readonly AssetId<'prop'>[];
export type ForestModelId = (typeof FOREST_MODELS)[number];

/** Gives a model's geometry at a level of detail, or null while it is not there. */
export interface ModelShapes {
  shape(id: ForestModelId, lod: number): BufferGeometry | null;
}

/**
 * The forest's models from the loader. `version` grows whenever one arrives, and `ready` turns
 * true when none is on its way any more; what could not be loaded is left out of the forest.
 */
export class ForestModels implements ModelShapes {
  readonly #loader: AssetLoader;
  readonly #unsubscribe: Unsubscribe[] = [];
  #version = 0;

  constructor(loader: AssetLoader) {
    this.#loader = loader;
    for (const id of FOREST_MODELS) {
      loader.retain(id);
      this.#unsubscribe.push(loader.onChange(id, () => this.#version++));
      loader.get(id);
    }
  }

  get version(): number {
    return this.#version;
  }

  get ready(): boolean {
    return FOREST_MODELS.every((id) => this.#loader.get(id).status !== 'placeholder');
  }

  /** What the models are drawn from, or null before the first of them. */
  get maps(): NatureMaps | null {
    for (const id of FOREST_MODELS) {
      const { status, data } = this.#loader.get(id);
      if (status === 'ready') return natureMapsOf(data.material);
    }
    return null;
  }

  shape(id: ForestModelId, lod: number): BufferGeometry | null {
    const { status, data } = this.#loader.get(id);
    if (status !== 'ready') return null;
    return (data.lods[lod] ?? data.lods[data.lods.length - 1])?.geometry ?? null;
  }

  dispose(): void {
    for (const stop of this.#unsubscribe) stop();
    for (const id of FOREST_MODELS) this.#loader.release(id);
  }
}
