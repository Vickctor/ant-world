import type { Season } from '@domain/time/Season';
import type { ForestLayout } from '@domain/world/ForestLayout';
import type { GardenGround } from '@domain/world/GardenGround';
import { type Material, Mesh } from '@view3d/gfx/three';
import { bakeModels, type ModelCopy } from './bakeModels';
import type { ForestModels } from './ForestModels';
import { bushCopy, saplingCopy } from './plantCopies';

/** The 2 m forest's bushes and young trees, with the fruit they carry in `season` (M7-03b). */
export function nearPlants(
  layout: Pick<ForestLayout, 'saplings' | 'bushes'>,
  season: Season,
): ModelCopy[] {
  return [
    ...layout.saplings.map((sapling) => saplingCopy(sapling, season)),
    ...layout.bushes.map((bush) => bushCopy(bush, season)),
  ];
}

/**
 * The bushes and young trees round the clearing and in it (M7-03b): one mesh in full detail,
 * baked when all the models have come, and again when the season changes their fruit.
 */
export class NearPlantsView {
  readonly object = new Mesh();
  readonly #ground: GardenGround;
  readonly #models: ForestModels;
  #season: Season | null = null;
  #version = -1;

  constructor(ground: GardenGround, models: ForestModels) {
    this.object.name = 'NearPlants';
    this.object.visible = false;
    this.object.castShadow = true;
    this.object.receiveShadow = true;
    this.#ground = ground;
    this.#models = models;
  }

  update(material: Material | null, season: Season): void {
    const { forest } = this.#ground;
    if (!material || !forest || !this.#models.ready) return;
    if (this.#models.version === this.#version && season === this.#season) return;
    this.#version = this.#models.version;
    this.#season = season;
    const heightAt = (x: number, z: number) => this.#ground.terrain.heightAt(x, z);
    const geometry = bakeModels(nearPlants(forest, season), 0, this.#models, heightAt, true);
    this.object.visible = geometry !== null;
    if (!geometry) return;
    this.object.geometry.dispose();
    this.object.geometry = geometry;
    this.object.material = material;
  }

  dispose(): void {
    this.object.geometry.dispose();
  }
}
