import type { SelectionController } from '@application/controllers/SelectionController';
import type {
  AphidsInfo,
  BroodInfo,
  DayInfo,
  FoodInfo,
  MarksInfo,
  MoistureInfo,
  WasteInfo,
  WeatherInfo,
} from '@application/SimulationPort';
import { ANT_CASTE_QUEEN, type SnapshotBuffer } from '@application/SnapshotBuffer';
import { BROOD_BALANCE } from '@content/balance/brood';
import { WASTE_BALANCE } from '@content/balance/waste';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import type { WeatherKind } from '@domain/climate/Weather';
import type { BroodStage } from '@domain/colony/Brood';
import { SeededRng } from '@domain/core/SeededRng';
import { AIR } from '@domain/soil/SoilMaterial';
import type { VoxelGridView } from '@domain/soil/VoxelGrid';
import type { GardenGround } from '@domain/world/GardenGround';
import type { MarkKind } from '@domain/world/MarkRegistry';
import { REGION_NEST, REGION_SURFACE } from '@domain/world/Region';
import { nestZones, type Zone } from '@domain/world/Zone';
import type { AssetLoader } from '@view3d/assets/AssetLoader';
import { createAntColorTable } from '@view3d/crowd/antColors';
import type { CrowdLodOptions } from '@view3d/crowd/CrowdLod';
import { RegionCrowd } from '@view3d/crowd/RegionCrowd';
import { AphidView } from '@view3d/garden/AphidView';
import { FoodView } from '@view3d/garden/FoodView';
import { GardenDecorView } from '@view3d/garden/GardenDecorView';
import { GrassField } from '@view3d/garden/GrassField';
import { GRASS_DENSITY_PER_DM2, type GrassLevel } from '@view3d/garden/grassLod';
import { buildGrassTuft } from '@view3d/garden/grassTuft';
import { MarkerView } from '@view3d/garden/MarkerView';
import { MiddenView } from '@view3d/garden/MiddenView';
import { TerrainView } from '@view3d/garden/TerrainView';
import { buildTerrainMesh, buildTerrainSkirt } from '@view3d/garden/terrainMesh';
import { WeatherView } from '@view3d/garden/WeatherView';
import { RENDER_QUALITY, type RenderQuality } from '@view3d/gfx/QualityTier';
import { Color, Fog, Group } from '@view3d/gfx/three';
import {
  type BroodChamberLayout,
  type BroodLayout,
  type BroodPile,
  BroodView,
} from '@view3d/nest/BroodView';
import { GroundPicker } from '@view3d/picking/GroundPicker';
import { Backdrop } from '@view3d/scene/Backdrop';
import { CameraDirector } from '@view3d/scene/CameraDirector';
import type { CameraRig } from '@view3d/scene/CameraRig';
import { type Daylight, gardenDaylight, type Rgb, sliceDaylight } from '@view3d/scene/daylight';
import { type GardenCameraPose, GardenCameraRig } from '@view3d/scene/GardenCameraRig';
import { GardenViewPath } from '@view3d/scene/GardenViewPath';
import {
  CLEAR_MOOD,
  type LightingAim,
  type LightingMood,
  LightingRig,
} from '@view3d/scene/LightingRig';
import { SceneRoot } from '@view3d/scene/SceneRoot';
import { SliceCameraRig } from '@view3d/scene/SliceCameraRig';
import { SliceViewPath } from '@view3d/scene/SliceViewPath';
import { type SceneView, ViewSwitcher } from '@view3d/scene/ViewSwitcher';
import { type SoilChunkMesh, SoilView } from '@view3d/soil/SoilView';
import { gardenDecor } from './gardenDecor';
import { placeGrassTufts } from './grassPlacement';
import { SelectionView } from './SelectionView';
import { groundWetArea, soilWetArea } from './wetAreas';

/** Grass grows beyond the patch edge and thins out until here, so the lawn has no hard edge. */
const GRASS_EXTENT_MM = 400;
const GARDEN_HAZE = new Color(0.36, 0.42, 0.3);
const FOG_NEAR_MM = 1_500;
const FOG_FAR_MM = 14_000;
const SLICE_BACKGROUND = new Color(0.05, 0.035, 0.025);
/**
 * Where the garden's ground lies (mm, the relief, the lawn and the entrance mound with room
 * to spare), and the step a pointer's ray is walked in over it to find the ground (M1-08).
 */
const GROUND_BAND = { lowMm: -15, highMm: 25, stepMm: 1 } as const;
/**
 * The young's piles on the brood chamber's floor (M2-01): how far each spreads along the floor
 * (a share of the chamber's half width) and into the slice (mm), how far over the floor they
 * lie (voxels: the meshing's smoothing rounds the floor up a little), and per stage where its
 * pile lies (a share of the half width from the middle), the room one takes (mm) and a
 * layer's height (mm), from the props' sizes (docs/ASSETS.md).
 */
const BROOD_PILES = {
  spreadShare: 0.3,
  spreadZMm: 1.8,
  floorLiftVoxels: 0.05,
  egg: { spacing: 0.45, layer: 0.3 },
  larva: { spacing: 1.6, layer: 0.7 },
  pupa: { spacing: 2.4, layer: 1.2 },
} as const;
/**
 * The ants' levels of detail (M1-11, ADR-0029; docs/ASSETS.md): the full model while an ant is
 * drawn longer than 60 px (close up), the middle one down to 18 px (the usual views), the
 * simplest below; 15 % hysteresis. A worker is about 4 mm long.
 */
const CROWD_LOD: CrowdLodOptions = {
  handoverPx: [60, 18],
  hysteresis: 0.15,
  bodyMm: 4,
  marginMm: 4,
};
/** Frames longer than this (s) count as this long: a stalled tab does not jump the camera. */
const MAX_FRAME_S = 0.1;
/** The garden's food is asked for at most this often (s): it changes a few times an hour. */
const FOOD_POLL_S = 0.25;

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

const GARDEN_LIMITS = {
  minDistanceMm: 40,
  maxDistanceMm: 1_100,
  minPitch: 0.2,
  maxPitch: 1.45,
} as const;

/** The camera of a new game: the whole patch, a little from the side, the entrance in front. */
const GARDEN_START: Omit<GardenCameraPose, 'targetX' | 'targetZ'> = {
  yaw: 0.35,
  pitch: 0.72,
  distance: 620,
};

const GARDEN_SUN: readonly [number, number, number] = [260, 620, 330];
const SLICE_SUN: readonly [number, number, number] = [220, 300, 420];
/** The slice is lit as by a clear day's light from its own side, dimmer at night (M1-12). */
const SLICE_DAY_ELEVATION_DEG = 35;
const SLICE_DAY_AZIMUTH_DEG = 180;
/** Seconds the haze takes to follow the light. */
const HAZE_S = 2;
/** The light is worked out again when the sun has moved this far (degrees). */
const SUN_STEP_DEG = 0.1;
const SHADOW_SHARE = { garden: 0.6, slice: 0.65 } as const;

/**
 * The weather and the soil's moisture (M1-09), the colony's waste (M1-10) and the time of day
 * (M1-12), asked for as often as the food.
 */
export interface ClimateSources {
  readonly weather: () => WeatherInfo | null;
  /** The time of day (M1-12): the light, the haze and the dew follow it. */
  readonly day: () => DayInfo | null;
  readonly moisture: () => MoistureInfo | null;
  /** The colony's waste (M1-10): the midden's pile follows it. */
  readonly waste: () => WasteInfo | null;
  /** The colony's young (M2-01): the brood chamber's piles follow them. */
  readonly brood: () => BroodInfo | null;
}

/**
 * The game's 3D scene (M1-01, ADR-0019): the garden patch with its ground, grass, stones,
 * leaves, plant and backdrop, and the nest slice under it, behind a view switch that moves
 * the camera between them, and the colony's ants in both (M1-02). Only the visible view is
 * drawn.
 */
export class GameScene {
  readonly root: SceneRoot;
  readonly #switcher: ViewSwitcher;
  readonly #director: CameraDirector;
  readonly #lighting: LightingRig;
  readonly #garden = new Group();
  readonly #slice = new Group();
  readonly #terrain: TerrainView;
  readonly #decor: GardenDecorView;
  readonly #backdrop: Backdrop;
  readonly #grass: GrassField | null;
  readonly #soil = new SoilView(soilWetArea());
  readonly #weather: WeatherView;
  readonly #climate: ClimateSources;
  readonly #ants: SnapshotBuffer;
  readonly #antColors = createAntColorTable();
  readonly #surfaceAnts: RegionCrowd;
  readonly #sliceAnts: RegionCrowd;
  readonly #sliceQueen: RegionCrowd;
  /** The viewport's height (px), for the ants' levels of detail. */
  #heightPx = 1;
  readonly #selection: SelectionView;
  readonly #food: FoodView;
  readonly #foodSource: () => FoodInfo | null;
  readonly #aphids: AphidView;
  readonly #aphidSource: () => AphidsInfo | null;
  readonly #marks: MarkerView;
  readonly #midden: MiddenView;
  readonly #brood: BroodView;
  readonly #marksSource: () => MarksInfo | null;
  readonly #ground: GroundPicker;
  readonly #groundPoint = new Float32Array(2);
  /** Starts due, so the first frame shows the food. */
  #foodPollS = FOOD_POLL_S;
  #windSeconds = 0;
  #frame = 0;
  /** The background and fog colour now, and where it is going (M1-12). */
  readonly #haze = GARDEN_HAZE.clone();
  readonly #hazeTarget = GARDEN_HAZE.clone();
  /** The garden's and the slice's light, worked out again when the sun or the weather moves. */
  #daylight: Daylight = gardenDaylight(SLICE_DAY_ELEVATION_DEG, SLICE_DAY_AZIMUTH_DEG, null);
  #gardenMood: LightingMood = CLEAR_MOOD;
  #sliceMood: LightingMood = CLEAR_MOOD;
  #lightKey = Number.NaN;
  #lightWeather: WeatherKind | null = null;

  constructor(
    ground: GardenGround,
    nest: VoxelGridView,
    loader: AssetLoader,
    ants: SnapshotBuffer,
    selection: SelectionController,
    food: () => FoodInfo | null,
    aphids: () => AphidsInfo | null,
    marks: () => MarksInfo | null,
    climate: ClimateSources,
    quality: RenderQuality = RENDER_QUALITY.medium,
  ) {
    const blueprint = ground.blueprint;
    this.#climate = climate;
    this.#ants = ants;
    // The workers' model draws every caste but the queen, who has her own (M2-01): a caste
    // sized 0 is left to the other crowd.
    const castes = (queen: boolean) =>
      Array.from({ length: ANT_CASTE_QUEEN + 1 }, (_, caste) =>
        (caste === ANT_CASTE_QUEEN) === queen ? 1 : 0,
      );
    const crowd = (region: number, queen: boolean) =>
      new RegionCrowd(loader, queen ? 'ant_queen' : 'ant_worker', this.#antColors, {
        region,
        capacity: ants.current.antId.length,
        casteScales: castes(queen),
        lod: CROWD_LOD,
      });
    this.#surfaceAnts = crowd(REGION_SURFACE, false);
    this.#sliceAnts = crowd(REGION_NEST, false);
    this.#sliceQueen = crowd(REGION_NEST, true);
    const haze: readonly [number, number, number] = [GARDEN_HAZE.r, GARDEN_HAZE.g, GARDEN_HAZE.b];
    this.root = new SceneRoot(GARDEN_HAZE);
    const gardenLight: LightingAim = {
      target: [0, 0, 0],
      sunOffset: GARDEN_SUN,
      shadowHalfExtentMm: blueprint.sizeMm * SHADOW_SHARE.garden,
    };
    this.#lighting = new LightingRig(
      { shadowMapSize: quality.shadowMapSize, shadowEveryNthFrame: quality.shadowEveryNthFrame },
      gardenLight,
    );

    // Garden
    this.#terrain = new TerrainView(
      buildTerrainMesh(ground),
      buildTerrainSkirt(ground, SKIRT_HALF_MM, haze),
      groundWetArea(blueprint.sizeMm),
    );
    this.#weather = new WeatherView(blueprint.sizeMm / 2);
    this.#decor = new GardenDecorView(loader, gardenDecor(ground));
    this.#foodSource = food;
    this.#food = new FoodView(loader, (x, z) => ground.terrain.heightAt(x, z));
    this.#aphidSource = aphids;
    this.#aphids = new AphidView(loader);
    const heightAt = (x: number, z: number) => ground.terrain.heightAt(x, z);
    this.#marksSource = marks;
    this.#marks = new MarkerView(heightAt);
    this.#midden = new MiddenView(loader, heightAt, {
      ...blueprint.midden,
      mgPerPiece: WASTE_BALANCE.midden.mgPerPiece,
      maxPieces: WASTE_BALANCE.midden.maxPieces,
    });
    this.#ground = new GroundPicker(heightAt, { halfMm: blueprint.sizeMm / 2, ...GROUND_BAND });
    this.#backdrop = new Backdrop(loader, {
      radiusMm: BACKDROP_RADIUS_MM,
      heightMm: (2 * Math.PI * BACKDROP_RADIUS_MM) / BACKDROP_REPEATS / BACKDROP_ASPECT,
      baseMm: -BACKDROP_SINK_MM,
      repeats: BACKDROP_REPEATS,
    });
    this.#grass = buildGrass(ground, quality.grass);
    this.#garden.name = 'Garden';
    this.#garden.add(
      this.#terrain.object,
      this.#decor.object,
      this.#food.object,
      this.#aphids.object,
      this.#marks.object,
      this.#midden.object,
      this.#backdrop.object,
      this.#surfaceAnts.object,
      this.#weather.object,
    );
    if (this.#grass) this.#garden.add(this.#grass.object);
    const { x: entranceX, z: entranceZ } = blueprint.entrance;
    const gardenRig = new GardenCameraRig(
      { halfMm: blueprint.sizeMm / 2, ...GARDEN_LIMITS },
      (x, z) => ground.terrain.heightAt(x, z),
      { targetX: entranceX * 0.5, targetZ: entranceZ * 0.5, ...GARDEN_START },
    );

    // Nest slice: x centred, from y = 0 at the bottom to the ground at the top, the cut face
    // at z = 0. Soil chunks are in slice space (mm from the slice's corner) inside the group.
    const voxel = NEST_SLICE.voxelMm;
    const width = NEST_SLICE.widthVoxels * voxel;
    const depth = NEST_SLICE.depthVoxels * voxel;
    this.#slice.name = 'NestSlice';
    this.#slice.position.set(-width / 2, 0, -NEST_SLICE.thicknessVoxels * voxel);
    this.#brood = new BroodView(loader, broodLayout(nest));
    this.#slice.add(
      this.#soil.object,
      this.#brood.object,
      this.#sliceAnts.object,
      this.#sliceQueen.object,
    );
    const sliceRig = new SliceCameraRig({
      centreX: 0,
      centreY: depth / 2,
      widthMm: width,
      heightMm: depth,
      faceZ: 0,
    });
    const sliceLight: LightingAim = {
      target: [0, depth / 2, 0],
      sunOffset: SLICE_SUN,
      shadowHalfExtentMm: width * SHADOW_SHARE.slice,
    };
    const shaftX = (NEST_SLICE.entranceXVoxel + 0.5) * voxel - width / 2;

    this.root.add(this.#lighting.object, this.#garden, this.#slice);
    const fog = new Fog(this.#haze, FOG_NEAR_MM, FOG_FAR_MM);
    this.#switcher = new ViewSwitcher(
      this.root.camera,
      {
        garden: {
          object: this.#garden,
          rig: gardenRig,
          path: new GardenViewPath(gardenRig, entranceX, entranceZ),
          enter: () => {
            this.#haze.copy(this.#hazeTarget);
            this.root.setBackground(this.#haze);
            this.root.scene.fog = fog;
            this.#lighting.aim(gardenLight);
            this.#lighting.point(this.#daylight.direction, true);
            this.#lighting.setMood(this.#gardenMood);
          },
        },
        slice: {
          object: this.#slice,
          rig: sliceRig,
          path: new SliceViewPath(sliceRig, shaftX, depth / 2),
          enter: () => {
            this.root.setBackground(SLICE_BACKGROUND);
            this.root.scene.fog = null;
            this.#lighting.aim(sliceLight);
            this.#lighting.setMood(this.#sliceMood);
          },
        },
      },
      'garden',
    );
    this.#director = new CameraDirector(this.#switcher, gardenRig, sliceRig, blueprint.entrance);
    this.#selection = new SelectionView({
      selection,
      ants,
      crowds: { garden: [this.#surfaceAnts], slice: [this.#sliceAnts, this.#sliceQueen] },
      switcher: this.#switcher,
      director: this.#director,
      garden: gardenRig,
      slice: sliceRig,
      camera: this.root.camera,
      viewportHeight: () => this.root.viewportHeight,
    });
    this.root.add(this.#selection.highlight.object);
  }

  /** The garden ↔ nest switch, for the HUD. */
  get views(): ViewSwitcher {
    return this.#switcher;
  }

  /** Where the player's gestures go. */
  get cameraRig(): CameraRig {
    return this.#selection.cameraRig;
  }

  /** The id of the ant drawn at (ndcX, ndcY), or −1. */
  pick(ndcX: number, ndcY: number): number {
    return this.#selection.pick(ndcX, ndcY);
  }

  /**
   * The garden's ground under (ndcX, ndcY), as [x, z] mm in a reused array; null in the nest
   * slice, while the view switches, or off the garden.
   */
  pickGround(ndcX: number, ndcY: number): Float32Array | null {
    if (this.#switcher.switching || this.#switcher.visible !== 'garden') return null;
    const point = this.#groundPoint;
    return this.#ground.pick(this.root.camera, ndcX, ndcY, point) ? point : null;
  }

  /** Shows where a `kind` mark of `radiusMm` would go under the pointer; null hides it. */
  aimMark(kind: MarkKind | null, ndcX = 0, ndcY = 0, radiusMm = 0): void {
    const point = kind ? this.pickGround(ndcX, ndcY) : null;
    if (!kind || !point) {
      this.#marks.aim(null);
      return;
    }
    this.#marks.aim(kind, point[0], point[1], radiusMm);
  }

  get view(): SceneView {
    return this.#switcher.active;
  }

  /** A meshed soil chunk from the meshing service (positions in slice mm). */
  setSoilChunk(key: number, mesh: SoilChunkMesh): void {
    this.#soil.setChunk(key, mesh);
  }

  resize(width: number, height: number): void {
    this.#heightPx = height;
    this.root.resize(width, height);
    this.#switcher.apply();
  }

  /**
   * Once per frame, before rendering. `antBlend`: how far between the last two snapshots the
   * ants are drawn.
   */
  update(dtSeconds: number, antBlend: number): void {
    const dt = Math.min(dtSeconds, MAX_FRAME_S);
    // A switch between the views takes its time in real seconds, however slow the frames: on a
    // slow machine long frames end it sooner instead of keeping the view button locked.
    this.#switcher.update(Math.max(0, dtSeconds));
    const { previous, current } = this.#ants;
    const garden = this.#switcher.visible === 'garden';
    if (garden) {
      this.#surfaceAnts.update(previous, current, antBlend, dt, this.root.camera, this.#heightPx);
    } else {
      this.#sliceAnts.update(previous, current, antBlend, dt, this.root.camera, this.#heightPx);
      this.#sliceQueen.update(previous, current, antBlend, dt, this.root.camera, this.#heightPx);
    }
    // The camera follows the picked ant where it is drawn in this frame.
    this.#selection.update(dt);
    this.#switcher.apply();
    this.#foodPollS += dt;
    if (this.#foodPollS >= FOOD_POLL_S) {
      this.#foodPollS = 0;
      this.#food.sync(this.#foodSource());
      this.#aphids.sync(this.#aphidSource());
      this.#marks.sync(this.#marksSource());
      this.#midden.sync(this.#climate.waste());
      this.#brood.sync(this.#climate.brood());
      this.#syncClimate();
    }
    if (garden) {
      this.#haze.lerp(this.#hazeTarget, Math.min(1, dt / HAZE_S));
      this.#weather.update(dt);
      if (this.#grass) {
        this.#windSeconds += dt;
        this.#grass.setTime(this.#windSeconds);
        this.#grass.update(this.root.camera);
      }
    }
    this.#lighting.update(this.#frame, dt);
    this.#frame++;
  }

  /**
   * The weather's light and rain, and the wet ground and soil (M1-09); the time of day's light,
   * haze and dew (M1-12).
   */
  #syncClimate(): void {
    const weather = this.#climate.weather();
    const kind = weather?.kind ?? null;
    this.#weather.setWeather(kind);
    const day = this.#climate.day();
    this.#syncLight(day, kind);
    this.#grass?.setDew(day?.dew ?? 0);
    const moisture = this.#climate.moisture();
    if (moisture) {
      this.#terrain.setMoisture(moisture.surface, moisture.version);
      this.#soil.setMoisture(moisture.nest, moisture.version);
    }
  }

  /** Works the light out again when the sun or the weather has moved, and passes it on. */
  #syncLight(day: DayInfo | null, weather: WeatherKind | null): void {
    const elevation = day?.sunElevationDeg ?? SLICE_DAY_ELEVATION_DEG;
    const azimuth = day?.sunAzimuthDeg ?? SLICE_DAY_AZIMUTH_DEG;
    const key = Math.round(elevation / SUN_STEP_DEG) * 7_200 + Math.round(azimuth / SUN_STEP_DEG);
    if (key !== this.#lightKey || weather !== this.#lightWeather) {
      this.#lightKey = key;
      this.#lightWeather = weather;
      const light = gardenDaylight(elevation, azimuth, weather);
      this.#daylight = light;
      this.#gardenMood = light;
      this.#hazeTarget.setRGB(...light.haze);
      this.#backdrop.setBrightness(light.backdrop);
      const noon = gardenDaylight(SLICE_DAY_ELEVATION_DEG, SLICE_DAY_AZIMUTH_DEG, weather);
      const night = sliceDaylight(day?.nightness ?? 0);
      this.#sliceMood = {
        sun: noon.sun * night.scale,
        sunColor: tint(noon.sunColor, night.tint),
        sky: noon.sky * night.scale,
        skyColor: tint(noon.skyColor, night.tint),
        groundColor: noon.groundColor,
      };
    }
    if (this.#switcher.visible === 'garden') {
      this.#lighting.setMood(this.#gardenMood);
      this.#lighting.point(this.#daylight.direction);
    } else {
      this.#lighting.setMood(this.#sliceMood);
    }
  }

  dispose(): void {
    this.#terrain.dispose();
    this.#decor.dispose();
    this.#food.dispose();
    this.#aphids.dispose();
    this.#marks.dispose();
    this.#midden.dispose();
    this.#brood.dispose();
    this.#weather.dispose();
    this.#backdrop.dispose();
    this.#grass?.dispose();
    this.#soil.dispose();
    this.#surfaceAnts.dispose();
    this.#sliceAnts.dispose();
    this.#sliceQueen.dispose();
    this.#selection.dispose();
    this.#antColors.dispose();
  }
}

function tint(a: Rgb, b: Rgb): Rgb {
  return [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
}

/** The lawn's tufts, scattered the same way in every game (the blueprint's seed). */
function buildGrass(ground: GardenGround, level: GrassLevel): GrassField | null {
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
  const grass = new GrassField(buildGrassTuft(), tufts.count);
  grass.setTufts(tufts.data, tufts.rank, tufts.count);
  return grass;
}

/**
 * Where the young lie in the slice (M2-01): on each brood chamber's floor (M2-02: both of
 * them), eggs to one side of the middle, larvae in it, pupae to the other
 * (`BROOD_BALANCE.pileAt`, where the nurses walk to), near the cut face so the player sees
 * them. The floor is read from the nest's voxels under each spot, as the meshing draws it:
 * between the last soil voxel and the first air voxel above it.
 */
function broodLayout(nest: VoxelGridView): BroodLayout {
  const { voxelMm: voxel, thicknessVoxels, chamberDepthVoxels } = NEST_SLICE;
  const zones = nestZones(NEST_SLICE).filter((zone) => zone.purpose === 'brood');
  if (zones.length === 0) throw new Error('The nest slice has no brood chamber');
  // The chambers' air reaches this far back from the cut face.
  const front = thicknessVoxels * voxel;
  const z = front - (chamberDepthVoxels * voxel) / 2;
  const zVoxel = Math.floor(z / voxel);
  const chamber = (zone: Zone): BroodChamberLayout => {
    const { x: cx, y: middle, radiusX: rx } = zone;
    /** The lowest air voxel under the chamber's middle in column x. */
    const lowestAir = (x: number) => {
      let y = middle;
      while (y > 0 && nest.materialAt(x, y - 1, zVoxel) === AIR) y--;
      return y;
    };
    const floorAt = (x: number) => {
      const u = x / voxel - 0.5;
      const i = Math.floor(u);
      const t = u - i;
      const y = lowestAir(i) * (1 - t) + lowestAir(i + 1) * t;
      return (y + BROOD_PILES.floorLiftVoxels) * voxel;
    };
    const spreadX = BROOD_PILES.spreadShare * rx * voxel;
    const spreadZ = BROOD_PILES.spreadZMm;
    const pile = (stage: BroodStage): BroodPile => {
      const { spacing, layer } = BROOD_PILES[stage];
      const at = BROOD_BALANCE.pileAt[stage];
      return { x: (cx + 0.5 + at * rx) * voxel, z, spreadX, spreadZ, spacing, layer };
    };
    return {
      zone: zone.id,
      floorAt,
      piles: { egg: pile('egg'), larva: pile('larva'), pupa: pile('pupa') },
    };
  };
  return { chambers: zones.map(chamber) };
}
