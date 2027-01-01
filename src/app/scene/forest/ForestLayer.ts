import type { ThingKind } from '@application/controllers/ThingController';
import type { MoistureInfo, SightInfo } from '@application/SimulationPort';
import { FOREST_DETAIL } from '@content/forestDetail';
import type { WeatherKind } from '@domain/climate/Weather';
import type { Season } from '@domain/time/Season';
import type { GardenGround } from '@domain/world/GardenGround';
import type { AssetLoader } from '@view3d/assets/AssetLoader';
import type { GrassLevel } from '@view3d/garden/grassLod';
import { SunMotes } from '@view3d/garden/SunMotes';
import type { TerrainMesh } from '@view3d/garden/TerrainView';
import { CanopyShade } from '@view3d/gfx/CanopyShade';
import type { GroundVeil } from '@view3d/gfx/GardenVeil';
import { GrassParting } from '@view3d/gfx/GrassParting';
import { PlantLife } from '@view3d/gfx/PlantLife';
import { createNatureMaterial } from '@view3d/gfx/realistic/NatureMaterial';
import type { SeasonLook } from '@view3d/gfx/SeasonLook';
import {
  type BufferGeometry,
  type Camera,
  Group,
  Mesh,
  type PerspectiveCamera,
} from '@view3d/gfx/three';
import { tilesOf } from '@view3d/gfx/tiles';
import type { LeafState } from '@view3d/scene/leafYear';
import type { UndergrowthState } from '@view3d/scene/undergrowthYear';
import type { ViewFocus } from '@view3d/scene/ViewFocus';
import { ForestAir } from './air/ForestAir';
import { FarForestView, type ForestMaterials } from './far/FarForestView';
import { buildForestMesh } from './forestMesh';
import { ForestLife } from './life/ForestLife';
import { addGroundHomes, noHomes } from './life/homes';
import { ForestModels } from './models/ForestModels';
import { NearPlantsView } from './models/NearPlantsView';
import { NearWoodView } from './models/NearWoodView';
import { ThingPicker } from './ThingPicker';
import { thingSpots } from './thingSpots';

/** The 2 m forest among the 20 m one's regions, for its small animals. */
const NEAR = -1;
/** No veil: the crowns' shade alone. */
const BARE: GroundVeil = { over: (colour) => colour };

const ANYWHERE = { x: 0, z: 0, distance: 0 } as const;

/** What the forest shows of the season (`SeasonMirror`). */
export interface ForestSeason {
  readonly season: Season;
  readonly leaves: LeafState;
  readonly undergrowth: UndergrowthState;
  readonly yearDay: number;
}

/** The undergrowth's tiles (mm): the camera draws only the ones it sees. */
const UNDERGROWTH_TILE_MM = 500;

/** The leaves' shadows show from this brightness of the day up to full daylight. */
const SHADE_FROM = 0.65;

/**
 * The forest round the clearing: the 2 m one (M7-02), the 20 m one beyond it (M7-02c3), their
 * models (M7-03a, M7-03b), and the shade of the crowns on the ground.
 */
export class ForestLayer {
  readonly object = new Group();
  readonly canopy: CanopyShade | null;
  /** Where the grass and the leaves give way to an ant (M7-05). */
  readonly parting = new GrassParting();
  readonly #models: ForestModels | null;
  /** The wind, the falling leaves, and what opens before the place looked at (MR-05). */
  readonly #life = new PlantLife();
  readonly #look: SeasonLook;
  /** The undergrowth and the stones round the clearing. */
  readonly #near: Group | null;
  readonly #wood: NearWoodView | null;
  readonly #plants: NearPlantsView | null;
  readonly #far: FarForestView | null;
  /** The small animals, and the dust in the sun (M7-04). */
  readonly critters: ForestLife;
  readonly #motes: SunMotes | null;
  /** The falling leaves, drops and seeds, the gossamer and the clouds (MV-03). */
  readonly #air: ForestAir;
  readonly #things: ThingPicker;
  #nearMaterials: ForestMaterials | null = null;
  #farMaterials: ForestMaterials | null = null;
  #season: Season = 'summer';
  #sun = 0;
  /** The sun is out: no clouds, no rain. */
  #sunny = true;

  constructor(ground: GardenGround, loader: AssetLoader, grass: GrassLevel, look: SeasonLook) {
    this.object.name = 'Forest';
    this.#look = look;
    this.canopy = canopyOver(ground);
    this.#models = ground.forest ? new ForestModels(loader) : null;
    const heightAt = groundUnder(ground);
    const shade = this.canopy?.under(BARE) ?? null;
    this.critters = new ForestLife(heightAt, shade, (x, z) => this.parting.at(x, z));
    this.#motes = this.canopy && new SunMotes(this.canopy);
    this.#things = new ThingPicker(thingSpots(ground), this.critters);
    const homes = noHomes();
    const near = buildForestMesh(ground, homes, grass === 'low');
    addGroundHomes(ground, homes);
    this.critters.settle(NEAR, homes);
    this.#air = new ForestAir(ground, heightAt, homes.flowers, shade);
    this.#near = near && undergrowth(near);
    this.#wood = this.#models && new NearWoodView(ground, this.#models);
    this.#plants = this.#models && new NearPlantsView(ground, this.#models);
    this.#far =
      ground.outer && this.#models
        ? new FarForestView(ground.outer, {
            grass,
            look,
            models: this.#models,
            canopy: this.canopy,
            parting: this.parting,
            areas: ground.areas,
            life: this.critters,
          })
        : null;
    if (this.#near) this.object.add(this.#near);
    for (const view of [this.#wood, this.#plants, this.#far]) {
      if (view) this.object.add(view.object);
    }
    this.object.add(this.critters.object, this.#air.object);
    if (this.#motes) this.object.add(this.#motes.mesh);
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

  /** The wind's clock (s), for the grass. */
  get windSeconds(): number {
    return this.#life.seconds;
  }

  setWeather(weather: WeatherKind | null, moisture: MoistureInfo | null): void {
    this.#life.setWeather(weather);
    this.#air.setWeather(weather, moisture);
    this.critters.setWeather(weather, this.#air.wet);
    this.#sunny = weather !== 'overcast' && weather !== 'rain' && weather !== 'snow';
  }

  /** Which fruit hangs on the bushes and young trees, and how their leaves stand. */
  setSeason({ season, leaves, undergrowth, yearDay }: ForestSeason): void {
    this.#season = season;
    this.#life.setLeaves(leaves);
    this.#life.setUndergrowth(undergrowth);
    this.critters.setUndergrowth(undergrowth, yearDay);
    this.#air.setSeason(yearDay, leaves);
    this.#things.setUndergrowth(undergrowth);
  }

  setDew(dew: number): void {
    this.critters.setDew(dew);
    this.#air.setDew(dew);
    this.#far?.grass?.setDew(dew);
  }

  /** The day's brightness, 0 … 1: no sharp shade under clouds or at night. */
  setDaylight(brightness: number): void {
    this.critters.setBrightness(brightness);
    this.#sun = Math.min(1, Math.max(0, (brightness - SHADE_FROM) / (1 - SHADE_FROM)));
  }

  /**
   * The thing or the small animal under (ndcX, ndcY), over the `ground` point there; `meant`: the
   * player clicked, which startles an animal.
   */
  pickThing(
    camera: Camera,
    ndcX: number,
    ndcY: number,
    ground: ArrayLike<number> | null,
    meant = false,
  ): ThingKind | null {
    return this.#things.pick(camera, ndcX, ndcY, ground, meant);
  }

  /**
   * Once per frame; `calm`: the player asked for less motion, the leaves stand still; `guest`:
   * an animal the plants are not to hide.
   */
  update(
    dt: number,
    camera: PerspectiveCamera,
    focus: ViewFocus | null,
    calm: boolean,
    guest: Pick<ViewFocus, 'x' | 'y' | 'z'> | null,
  ): void {
    this.#life.update(dt, calm, focus, guest);
    this.#air.update(dt, this.#life, this.#sunny ? this.#sun : 0, focus, calm);
    this.canopy?.set(this.windSeconds, this.#sun, this.#air.clouds);
    this.critters.update(dt, this.#sun, focus ?? ANYWHERE, calm);
    this.#motes?.update(this.windSeconds, this.#sunny ? this.#sun : 0, focus);
    this.#dress();
    this.#wood?.update(this.#nearMaterials?.wood ?? null);
    this.#plants?.update(this.#nearMaterials?.leaves ?? null, this.#season);
    this.#far?.update(dt, camera, this.windSeconds, this.#farMaterials, focus ?? camera.position);
  }

  dispose(): void {
    for (const tile of this.#near?.children ?? []) (tile as Mesh).geometry.dispose();
    this.#wood?.dispose();
    this.#plants?.dispose();
    this.#far?.dispose();
    this.critters.dispose();
    this.#air.dispose();
    this.#motes?.dispose();
    for (const materials of [this.#nearMaterials, this.#farMaterials]) {
      materials?.floor.dispose();
      materials?.wood.dispose();
      materials?.leaves.dispose();
    }
    this.canopy?.dispose();
    this.parting.dispose();
    this.#models?.dispose();
  }

  /** The models' materials, once what they are drawn from has come. */
  #dress(): void {
    if (this.#nearMaterials) return;
    const maps = this.#models?.maps;
    if (!maps) return;
    const look = this.#look;
    const { fine } = look;
    const { parting } = this;
    const opens = this.#life;
    const under = (veil: GroundVeil | null): ForestMaterials => ({
      wood: createNatureMaterial(maps, { look, veil, fine, wood: true, opens, parting }),
      leaves: createNatureMaterial(maps, { look, veil, fine, wood: true, opens, leaves: opens }),
      floor: createNatureMaterial(maps, {
        look,
        veil,
        fine,
        wood: true,
        opens,
        parting,
        undergrowth: opens,
      }),
    });
    this.#nearMaterials = under(null);
    this.#farMaterials = under(this.veil);
    if (!this.#near) return;
    for (const tile of this.#near.children) (tile as Mesh).material = this.#nearMaterials.floor;
    this.#near.visible = true;
  }
}

/** The ground the small animals crawl on, the 2 m forest's and the 20 m one's. */
function groundUnder(ground: GardenGround): (x: number, z: number) => number {
  const { outer, halfMm } = ground;
  return (x, z) =>
    outer && Math.max(Math.abs(x), Math.abs(z)) > halfMm
      ? outer.heightAt(x, z)
      : ground.heightAt(x, z);
}

/** In tiles, drawn once their material has come. */
function undergrowth(shape: BufferGeometry): Group {
  const group = new Group();
  group.name = 'Undergrowth';
  group.visible = false;
  for (const tile of tilesOf(shape, UNDERGROWTH_TILE_MM)) {
    const mesh = new Mesh(tile);
    mesh.name = 'UndergrowthTile';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

/** The crowns of the big trees of both forests, or null without a forest. */
function canopyOver(ground: GardenGround): CanopyShade | null {
  if (!ground.forest) return null;
  const { crownRadii, shade } = FOREST_DETAIL.canopy;
  const trees = [...ground.forest.trunks, ...(ground.outer?.layout.trees ?? [])];
  const crowns = trees.map((t) => ({ x: t.x, z: t.z, reachMm: t.radiusMm * crownRadii }));
  return new CanopyShade(ground.outer?.halfMm ?? ground.halfMm, crowns, shade);
}
