import type { SightInfo } from '@application/SimulationPort';
import { FOREST_DETAIL } from '@content/forestDetail';
import type { GardenGround } from '@domain/world/GardenGround';
import type { AssetLoader } from '@view3d/assets/AssetLoader';
import { GardenPropsView } from '@view3d/garden/GardenPropsView';
import type { GrassLevel } from '@view3d/garden/grassLod';
import type { TerrainMesh } from '@view3d/garden/TerrainView';
import { CanopyShade } from '@view3d/gfx/CanopyShade';
import type { GroundVeil } from '@view3d/gfx/GardenVeil';
import { createForestMaterial } from '@view3d/gfx/materials/ForestMaterial';
import type { SeasonLook } from '@view3d/gfx/SeasonLook';
import { Group, type Material, type PerspectiveCamera } from '@view3d/gfx/three';
import { FarForestView } from './far/FarForestView';
import { buildForestMesh } from './forestMesh';
import { ForestModels } from './models/ForestModels';
import { NearWoodView } from './models/NearWoodView';

/** The leaves' shadows show from this brightness of the day up to full daylight. */
const SHADE_FROM = 0.65;

/**
 * The forest round the clearing: the 2 m one (M7-02), the 20 m one beyond it (M7-02c3), their
 * trees', logs' and litter's models, and the shade of the crowns on the ground (M7-03a).
 */
export class ForestLayer {
  readonly object = new Group();
  readonly canopy: CanopyShade | null;
  readonly #models: ForestModels | null;
  readonly #look: SeasonLook;
  readonly #near: GardenPropsView | null;
  readonly #wood: NearWoodView | null;
  readonly #far: FarForestView | null;
  #nearMaterial: Material | null = null;
  #farMaterial: Material | null = null;
  #sun = 0;
  #leafSeconds = 0;

  constructor(ground: GardenGround, loader: AssetLoader, grass: GrassLevel, look: SeasonLook) {
    this.object.name = 'Forest';
    this.#look = look;
    this.canopy = canopyOver(ground);
    this.#models = ground.forest ? new ForestModels(loader) : null;
    const near = buildForestMesh(ground);
    this.#near = near && new GardenPropsView(near);
    this.#wood = this.#models && new NearWoodView(ground, this.#models);
    this.#far =
      ground.outer && this.#models
        ? new FarForestView(ground.outer, {
            grass,
            look,
            models: this.#models,
            canopy: this.canopy,
          })
        : null;
    for (const view of [this.#near, this.#wood, this.#far]) {
      if (view) this.object.add(view.object);
    }
  }

  /** The veil over the 20 m forest, or null without it. */
  get veil(): GroundVeil | null {
    return this.#far?.veil ?? null;
  }

  /** The 20 m forest's ground, or null without it. */
  get floor(): TerrainMesh | null {
    return this.#far?.floor ?? null;
  }

  /** `veil` over ground that lies in the crowns' shade. */
  shaded(veil: GroundVeil): GroundVeil {
    return this.canopy?.under(veil) ?? veil;
  }

  sync(sight: SightInfo | null): void {
    this.#far?.sync(sight);
  }

  setDew(dew: number): void {
    this.#far?.grass?.setDew(dew);
  }

  /** The day's brightness, 0 … 1: no sharp shade under clouds or at night. */
  setDaylight(brightness: number): void {
    this.#sun = Math.min(1, Math.max(0, (brightness - SHADE_FROM) / (1 - SHADE_FROM)));
  }

  /** Once per frame; `calm`: the player asked for less motion, the leaves stand still. */
  update(dt: number, camera: PerspectiveCamera, windSeconds: number, calm: boolean): void {
    if (!calm) this.#leafSeconds += dt;
    this.canopy?.set(this.#leafSeconds, this.#sun);
    this.#dress();
    this.#wood?.update(this.#nearMaterial);
    this.#far?.update(dt, camera, windSeconds, this.#farMaterial);
  }

  dispose(): void {
    this.#near?.dispose();
    this.#wood?.dispose();
    this.#far?.dispose();
    this.#nearMaterial?.dispose();
    this.#farMaterial?.dispose();
    this.canopy?.dispose();
    this.#models?.dispose();
  }

  /** The models' materials, once the palette has come. */
  #dress(): void {
    if (this.#nearMaterial) return;
    const palette = this.#models?.palette;
    if (!palette) return;
    this.#nearMaterial = createForestMaterial(palette, this.#look, null);
    this.#farMaterial = createForestMaterial(palette, this.#look, this.veil);
  }
}

/** The crowns of the big trees of both forests, or null without a forest. */
function canopyOver(ground: GardenGround): CanopyShade | null {
  if (!ground.forest) return null;
  const { crownRadii, shade } = FOREST_DETAIL.canopy;
  const trees = [...ground.forest.trunks, ...(ground.outer?.layout.trees ?? [])];
  const crowns = trees.map((t) => ({ x: t.x, z: t.z, reachMm: t.radiusMm * crownRadii }));
  return new CanopyShade(ground.outer?.halfMm ?? ground.halfMm, crowns, shade);
}
