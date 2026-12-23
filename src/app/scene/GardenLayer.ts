import type { EntranceInfo } from '@application/entranceInfo';
import type { TrailsInfo } from '@application/gardenInfo';
import type { MoundInfo } from '@application/moundInfo';
import type {
  AphidsInfo,
  FoodInfo,
  MarksInfo,
  MoistureInfo,
  SightInfo,
  WasteInfo,
} from '@application/SimulationPort';
import type { PostInfo, SquadInfo } from '@application/squadsInfo';
import { LABOR_BALANCE } from '@content/balance/labor';
import { SIGHT_BALANCE } from '@content/balance/sight';
import { WASTE_BALANCE } from '@content/balance/waste';
import type { WeatherKind } from '@domain/climate/Weather';
import { SeededRng } from '@domain/core/SeededRng';
import type { GardenGround } from '@domain/world/GardenGround';
import type { AssetLoader } from '@view3d/assets/AssetLoader';
import { groundScan, type ScanHandle } from '@view3d/assets/scanMaps';
import type { RegionCrowd } from '@view3d/crowd/RegionCrowd';
import { AphidEggView } from '@view3d/garden/AphidEggView';
import { AphidView } from '@view3d/garden/AphidView';
import { BarnView } from '@view3d/garden/BarnView';
import { CrumbView } from '@view3d/garden/CrumbView';
import { FoodView } from '@view3d/garden/FoodView';
import { GardenDecorView } from '@view3d/garden/GardenDecorView';
import { GrassField } from '@view3d/garden/GrassField';
import { GRASS_DENSITY_PER_DM2, type GrassLevel } from '@view3d/garden/grassLod';
import { grassTufts } from '@view3d/garden/grassTuft';
import { type Circle, MarkerView, type ShownKind } from '@view3d/garden/MarkerView';
import { MiddenView } from '@view3d/garden/MiddenView';
import type { SoilPlug } from '@view3d/garden/SoilPlug';
import { type FlagAt, SquadFlags, type ViewportPx } from '@view3d/garden/SquadFlags';
import { POST_COLORS, SQUAD_COLORS } from '@view3d/garden/squadColors';
import { type TerrainMesh, TerrainView } from '@view3d/garden/TerrainView';
import { TrailView } from '@view3d/garden/TrailView';
import { buildTerrainMesh, buildTerrainSkirt, rewriteTerrain } from '@view3d/garden/terrainMesh';
import { WeatherView } from '@view3d/garden/WeatherView';
import { GardenVeil, type GroundVeil } from '@view3d/gfx/GardenVeil';
import type { RenderQuality } from '@view3d/gfx/QualityTier';
import type { ScanMaps } from '@view3d/gfx/realistic/ScanMaps';
import { SeasonLook } from '@view3d/gfx/SeasonLook';
import type { Camera, PerspectiveCamera } from '@view3d/gfx/three';
import { Group } from '@view3d/gfx/three';
import { GroundPicker } from '@view3d/picking/GroundPicker';
import { Backdrop } from '@view3d/scene/Backdrop';
import type { Rgb } from '@view3d/scene/daylight';
import { crumbGround } from './crumbGround';
import { entrancePlug } from './entrancePlug';
import { ForestLayer } from './forest/ForestLayer';
import { gardenDecor } from './gardenDecor';
import { placeGrassTufts } from './grassPlacement';
import { MOUND_GRASS, MOUND_SAME, MoundMirror } from './MoundMirror';
import type { SeasonMirror } from './SeasonMirror';
import { groundWetArea } from './wetAreas';

/**
 * Grass grows beyond the patch edge and thins out until here, so the lawn has no hard edge;
 * round the forest's clearing (M7-02) it reaches as far as the clearing's widest bay.
 */
const GRASS_EXTENT_MM = 420;
/**
 * Where the garden's ground lies (mm, the relief, the lawn and the entrance mound with room
 * to spare), and the step a pointer's ray is walked in over it to find the ground (M1-08).
 */
const GROUND_BAND = { lowMm: -15, highMm: 25, stepMm: 1 } as const;
/**
 * The backdrop (`assets-src/recipes/backdrop.py`): 3.6 × 1.8 m of hedge and fence, at about
 * its real size, wrapped ten times round a circle 6 m from the patch, past the farthest
 * camera. The lawn reaches out to it, and the fog thickens on the way.
 */
const BACKDROP_RADIUS_MM = 6_000;
const BACKDROP_REPEATS = 10;
const BACKDROP_ASPECT = 2;
const BACKDROP_SINK_MM = 20;
const SKIRT_HALF_MM = BACKDROP_RADIUS_MM + 500;
/** The backdrop's circle round the 20 m forest: a little past its corners (√2 = 1.41). */
const BACKDROP_PAST_CORNER = 1.5;

/** Samples round the mound's change written again with it: the normals' and colours' reach. */
const MOUND_REDRAW_MARGIN = 2;

/** How far beside a fight the squad's flag stands (mm), so it hides neither side (MS-09). */
const FLAG_ASIDE_MM = 14;

/** Not in a fight: its place is drawn, and its ants have their rings. A fight stays clear. */
export const isCalm = ({ attacking }: SquadInfo): boolean => !attacking;

const flagOf = (squad: SquadInfo): FlagAt =>
  squad.attacking ? { slot: squad.slot, x: squad.x + FLAG_ASIDE_MM, z: squad.z } : squad;

/** The squads as the garden shows them (MS-05b). */
export interface SquadsShown {
  readonly plan: Circle | null;
  readonly squads: readonly SquadInfo[];
  readonly selected: number | null;
}

/** What the garden shows of the model, asked for a few times a second. */
export interface GardenSources {
  readonly food: () => FoodInfo | null;
  readonly aphids: () => AphidsInfo | null;
  readonly marks: () => MarksInfo | null;
  /** The player's squads, and the one planned (MS-05b). */
  readonly squads: () => SquadsShown;
  /** The guard posts (MS-10). */
  readonly posts?: () => readonly PostInfo[];
  /** The player's pheromone trails (MS-06). */
  readonly trails: () => TrailsInfo | null;
  /** How lately ants walked the ground (MS-04): the veil follows it. */
  readonly sight?: () => SightInfo | null;
  /** The colony's waste (M1-10): the midden's pile follows it. */
  readonly waste: () => WasteInfo | null;
  /** The nest entrance (MS-07): the soil the workers fill it with. */
  readonly entrance?: () => EntranceInfo | null;
}

/**
 * The garden patch's things (M1-01…M1-12; M2-02b: apart from `GameScene`): its ground, grass,
 * stones, leaves, plant, food, aphids, marks, midden, weather and backdrop, and the ants on it.
 */
export class GardenLayer {
  readonly object = new Group();
  readonly #veil: GardenVeil;
  /** The season's greens, frost and snow on the ground, the grass and the props (M4-01b). */
  readonly #look: SeasonLook;
  readonly #terrain: TerrainView;
  /** The drawn ground's arrays: the mound's changes are written into them (M7-02). */
  readonly #groundMesh: TerrainMesh;
  readonly #weather: WeatherView;
  readonly #decor: GardenDecorView;
  readonly #food: FoodView;
  readonly #aphids: AphidView;
  /** Their winter eggs (M4-02b). */
  readonly #eggs = new AphidEggView();
  readonly #barn = new BarnView();
  readonly #marks: MarkerView;
  readonly #flags: SquadFlags;
  readonly #posts: SquadFlags;
  readonly #trails: TrailView;
  readonly #midden: MiddenView;
  readonly #plug: SoilPlug;
  readonly #picker: GroundPicker;
  readonly #backdrop: Backdrop;
  #grass: GrassField | null;
  /** The forest round the clearing (M7-02, ADR-0088), and the 20 m one (M7-02c3). */
  readonly #forest: ForestLayer;
  readonly #ground: GardenGround;
  readonly #grassLevel: GrassLevel;
  readonly #mound: MoundMirror;
  /** The scanned soil and forest floor (MR-02). */
  readonly #scans: readonly ScanHandle[];
  /** The loose crumbs round the entrance; none on the low tier. */
  readonly #crumbs: CrumbView | null = null;
  #windSeconds = 0;

  constructor(
    ground: GardenGround,
    loader: AssetLoader,
    ants: RegionCrowd,
    options: Pick<RenderQuality, 'grass' | 'soil' | 'crumbs'> & { readonly haze: Rgb },
  ) {
    const blueprint = ground.blueprint;
    this.#ground = ground;
    this.#look = new SeasonLook(options.soil === 'near');
    this.#scans = [groundScan(loader, 'soil'), groundScan(loader, 'forest')];
    this.#grassLevel = options.grass;
    const [soil, floor] = this.#scans.map(({ maps }) => maps) as [ScanMaps, ScanMaps];
    this.#mound = new MoundMirror(ground, LABOR_BALANCE.dig.mound.recentPellets, soil);
    if (options.crumbs > 0) {
      this.#crumbs = new CrumbView(options.crumbs, soil, floor, crumbGround(ground));
    }
    const heightAt = (x: number, z: number) => ground.heightAt(x, z);
    this.#groundMesh = buildTerrainMesh(ground);
    const forest = new ForestLayer(ground, loader, options.grass, this.#look);
    this.#forest = forest;
    const outerVeil = forest.veil;
    this.#veil = new GardenVeil(blueprint.sizeMm / 2, SIGHT_BALANCE.cellMm, outerVeil);
    this.#terrain = new TerrainView(
      this.#groundMesh,
      forest.floor ?? buildTerrainSkirt(ground, SKIRT_HALF_MM, options.haze),
      groundWetArea(blueprint.sizeMm),
      forest.shaded(this.#veil),
      this.#look,
      outerVeil && forest.shaded(outerVeil),
      { soil, forest: floor, patch: options.soil },
    );
    // The rain falls round the clearing, as thick as over the old patch (M7-02).
    this.#weather = new WeatherView((blueprint.forest?.patchMm ?? blueprint.sizeMm) / 2);
    this.#decor = new GardenDecorView(loader, gardenDecor(ground), this.#look);
    this.#food = new FoodView(loader, heightAt);
    this.#aphids = new AphidView(loader);
    this.#marks = new MarkerView(heightAt);
    this.#flags = new SquadFlags(heightAt, SQUAD_COLORS);
    this.#posts = new SquadFlags(heightAt, POST_COLORS);
    this.#trails = new TrailView(heightAt);
    this.#plug = entrancePlug(ground);
    this.#midden = new MiddenView(loader, heightAt, {
      ...blueprint.midden,
      mgPerPiece: WASTE_BALANCE.midden.mgPerPiece,
      maxPieces: WASTE_BALANCE.midden.maxPieces,
    });
    this.#picker = new GroundPicker(heightAt, { halfMm: blueprint.sizeMm / 2, ...GROUND_BAND });
    this.#backdrop = backdropOf(loader, ground);
    this.#grass = buildGrass(ground, options.grass, forest.shaded(this.#veil), this.#look);
    this.#assemble(ants);
  }

  /** The model's food, aphids, marks and waste, as they are now. */
  sync(sources: GardenSources): void {
    const sight = sources.sight?.() ?? null;
    this.#veil.sync(sight);
    this.#forest.sync(sight);
    this.#food.sync(sources.food());
    const aphids = sources.aphids();
    this.#aphids.sync(aphids);
    this.#eggs.sync(aphids);
    this.#barn.sync(aphids?.barn ?? null);
    this.#marks.sync(sources.marks());
    const { plan, squads, selected } = sources.squads();
    this.#marks.syncSquads(plan, squads.filter(isCalm));
    this.#flags.sync(squads.map(flagOf), selected);
    const posts = (sources.posts?.() ?? []).filter(({ slot }) => slot > 0);
    this.#marks.syncPosts(posts);
    this.#posts.sync(posts, null);
    this.#trails.sync(sources.trails());
    this.#midden.sync(sources.waste());
    this.#plug.set(sources.entrance?.()?.filled ?? 0);
  }

  /**
   * The mound the diggers raise (M3-01b): the ground takes the model's shape, the latest
   * pellets lie on it, and the grass gives way where it went bare.
   */
  syncMound(info: MoundInfo | null): void {
    const change = this.#mound.apply(info);
    if (change === MOUND_SAME) return;
    this.#redrawGround();
    this.#crumbs?.settle();
    if (change !== MOUND_GRASS || !this.#grass) return;
    this.object.remove(this.#grass.object);
    this.#grass.dispose();
    const veil = this.#forest.shaded(this.#veil);
    this.#grass = buildGrass(this.#ground, this.#grassLevel, veil, this.#look);
    if (this.#grass) this.object.add(this.#grass.object);
  }

  /**
   * The ground round the samples the mound changed, written again and sent up (M7-02): the
   * normals and colours reach a sample beyond, so the box grows by that.
   */
  #redrawGround(): void {
    const { i0, j0, i1, j1 } = this.#mound.changed;
    if (i1 < i0) return;
    const m = MOUND_REDRAW_MARGIN;
    const box = { i0: i0 - m, j0: j0 - m, i1: i1 + m, j1: j1 + m };
    rewriteTerrain(this.#ground, this.#groundMesh, box);
    const side = this.#ground.terrain.cells + 1;
    this.#terrain.updatePatch(Math.max(0, box.j0) * side, Math.min(side, box.j1 + 1) * side);
  }

  /** The weather's rain, the morning's dew and the wet ground (M1-09, M1-12). */
  setClimate(weather: WeatherKind | null, dew: number, moisture: MoistureInfo | null): void {
    this.#weather.setWeather(weather);
    this.#grass?.setDew(dew);
    this.#forest.setDew(dew);
    if (moisture) this.#terrain.setMoisture(moisture.surface, moisture.version);
  }

  /** The season's look: its greens, the frost, the snow cover (M4-01b), the plants' fruit. */
  setSeason({ key, frost, snow, season }: SeasonMirror): void {
    this.#look.set(key, frost, snow);
    this.#forest.setSeason(season);
  }

  setBackdrop(brightness: number): void {
    this.#backdrop.setBrightness(brightness);
    this.#forest.setDaylight(brightness);
  }

  /** Once per frame while the garden is in sight: the rain, the wind in the grass and leaves. */
  update(dt: number, camera: PerspectiveCamera, calm = false): void {
    this.#weather.update(dt);
    this.#crumbs?.update(camera.position);
    this.#windSeconds += dt;
    this.#grass?.setTime(this.#windSeconds);
    this.#grass?.update(camera);
    this.#forest.update(dt, camera, this.#windSeconds, calm);
  }

  /** The ground under (ndcX, ndcY) as [x, z] mm into `out`; false off the garden. */
  pickGround(camera: Camera, ndcX: number, ndcY: number, out: Float32Array): boolean {
    return this.#picker.pick(camera, ndcX, ndcY, out);
  }

  /** The slot of the squad whose flag is at (ndcX, ndcY), or null (MS-05b). */
  pickFlag(camera: Camera, ndcX: number, ndcY: number, view: ViewportPx): number | null {
    return this.#flags.pick(camera, ndcX, ndcY, view);
  }

  /** Shows where a `kind` mark of `radiusMm` would go at (x, z); null hides it. */
  aimMark(kind: ShownKind | null, x = 0, z = 0, radiusMm = 0): void {
    if (kind) this.#marks.aim(kind, x, z, radiusMm);
    else this.#marks.aim(null);
  }

  /** The pheromone trail being drawn (MS-06); null hides it. */
  aimTrail(points: readonly number[] | null): void {
    this.#trails.aim(points);
  }

  dispose(): void {
    this.#terrain.dispose();
    this.#decor.dispose();
    this.#food.dispose();
    this.#aphids.dispose();
    this.#eggs.dispose();
    this.#barn.dispose();
    this.#marks.dispose();
    this.#flags.dispose();
    this.#posts.dispose();
    this.#trails.dispose();
    this.#midden.dispose();
    this.#plug.dispose();
    this.#weather.dispose();
    this.#backdrop.dispose();
    this.#grass?.dispose();
    this.#forest.dispose();
    this.#mound.dispose();
    this.#crumbs?.dispose();
    for (const scan of this.#scans) scan.release();
    this.#veil.dispose();
    this.#look.dispose();
  }

  #assemble(ants: RegionCrowd): void {
    this.object.name = 'Garden';
    this.object.add(
      this.#terrain.object,
      this.#decor.object,
      this.#food.object,
      this.#aphids.object,
      this.#eggs.object,
      this.#barn.object,
      this.#marks.object,
      this.#flags.object,
      this.#posts.object,
      this.#trails.object,
      this.#midden.object,
      this.#plug.object,
      this.#mound.pellets.object,
      this.#backdrop.object,
      ants.object,
      this.#weather.object,
      this.#forest.object,
    );
    if (this.#grass) this.object.add(this.#grass.object);
    if (this.#crumbs) this.object.add(this.#crumbs.object);
  }
}

/** The lawn's tufts, scattered the same way in every game (the blueprint's seed). */
function buildGrass(
  ground: GardenGround,
  level: GrassLevel,
  veil: GroundVeil,
  look: SeasonLook,
): GrassField | null {
  const density = GRASS_DENSITY_PER_DM2[level];
  if (density <= 0) {
    return null;
  }
  const tufts = placeGrassTufts(
    ground,
    ground.obstacles,
    density,
    GRASS_EXTENT_MM,
    new SeededRng(ground.blueprint.grassSeed),
  );
  const grass = new GrassField(grassTufts(), tufts.count, veil, look);
  grass.setTufts(tufts.data, tufts.rank, tufts.count);
  return grass;
}

/** The hedge at the end of the world. */
function backdropOf(loader: AssetLoader, ground: GardenGround): Backdrop {
  // Beyond the 20 m forest's corners when there is one (M7-02c).
  const backdropMm = Math.max(
    BACKDROP_RADIUS_MM,
    (ground.outer?.halfMm ?? 0) * BACKDROP_PAST_CORNER,
  );
  return new Backdrop(loader, {
    radiusMm: backdropMm,
    heightMm: (2 * Math.PI * BACKDROP_RADIUS_MM) / BACKDROP_REPEATS / BACKDROP_ASPECT,
    baseMm: -BACKDROP_SINK_MM,
    // As many more as the circle is longer: the hedge keeps its real size.
    repeats: Math.round((BACKDROP_REPEATS * backdropMm) / BACKDROP_RADIUS_MM),
  });
}
