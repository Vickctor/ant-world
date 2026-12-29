import type { SelectionController } from '@application/controllers/SelectionController';
import type { ThingKind } from '@application/controllers/ThingController';
import type { AphidsInfo, FoodInfo, MarksInfo } from '@application/SimulationPort';
import type { SnapshotBuffer } from '@application/SnapshotBuffer';
import type { VoxelGridView } from '@domain/soil/VoxelGrid';
import type { GardenGround } from '@domain/world/GardenGround';
import { REGION_NEST, REGION_SURFACE } from '@domain/world/Region';
import type { AssetLoader } from '@view3d/assets/AssetLoader';
import { createAntColorTable } from '@view3d/crowd/antColors';
import type { RegionCrowd } from '@view3d/crowd/RegionCrowd';
import type { ShownKind } from '@view3d/garden/MarkerView';
import { RENDER_QUALITY, type RenderQuality } from '@view3d/gfx/QualityTier';
import type { DataTexture, Object3D } from '@view3d/gfx/three';
import type { DigRect } from '@view3d/nest/DigMarkView';
import { SquadRings } from '@view3d/picking/SquadRings';
import { UprightPicker } from '@view3d/picking/UprightPicker';
import { CameraDirector } from '@view3d/scene/CameraDirector';
import type { CameraRig } from '@view3d/scene/CameraRig';
import type { GardenCameraRig } from '@view3d/scene/GardenCameraRig';
import { SceneRoot } from '@view3d/scene/SceneRoot';
import type { ViewFocus } from '@view3d/scene/ViewFocus';
import type { SceneView, ViewSwitcher } from '@view3d/scene/ViewSwitcher';
import type { SoilChunkMesh } from '@view3d/soil/SoilView';
import { solidGround } from '../solid/solidGround';
import { AntSense } from '../touch/AntSense';
import { AntEye } from './AntEye';
import { CameraGlide } from './CameraGlide';
import type { FeedbackFx } from './FeedbackFx';
import { plantStalks } from './forest/thingSpots';
import { GardenLayer, type GardenSources } from './GardenLayer';
import { GrassOpener } from './GrassOpener';
import { gardenAim, gardenCameraRig } from './gardenFraming';
import { PreyLayer } from './PreyLayer';
import { type CrowdMaker, crowdMaker, PREY_LOD } from './regionCrowds';
import { GARDEN_HAZE, SceneLight } from './SceneLight';
import { SeasonMirror } from './SeasonMirror';
import { SelectionView } from './SelectionView';
import { SliceLayer } from './SliceLayer';
import { feedbackFx } from './sceneFeedback';
import type { ClimateSources, PreySources } from './sceneSources';
import { sceneViews } from './sceneViews';
import { membersShown, NO_SQUADS } from './squadsShown';
import { frameNow } from './touchScreen';

/** Frames longer than this (s) count as this long: a stalled tab does not jump the camera. */
const MAX_FRAME_S = 0.1;
/** The garden's food is asked for at most this often (s): it changes a few times an hour. */
const FOOD_POLL_S = 0.25;

/**
 * The game's 3D scene (M1-01, ADR-0019): the garden patch with its ground, grass, stones,
 * leaves, plant and horizon, and the nest slice under it, behind a view switch that moves
 * the camera between them, and the colony's ants in both (M1-02). Only the visible view is
 * drawn. The garden's things, the slice's and the light are their own classes (M2-02b).
 */
export class GameScene {
  readonly root: SceneRoot;
  readonly #switcher: ViewSwitcher;
  readonly #director: CameraDirector;
  readonly #light: SceneLight;
  readonly #garden: GardenLayer;
  readonly #slice: SliceLayer;
  /** The small feedback lights (M5-02); null without their events. */
  readonly #fx: FeedbackFx | null;
  readonly #climate: ClimateSources;
  /** The season's look, frost and snow (M4-01b). */
  readonly #season = new SeasonMirror();
  readonly #sources: GardenSources;
  readonly #ants: SnapshotBuffer;
  readonly #antColors = createAntColorTable();
  readonly #surfaceAnts: RegionCrowd;
  readonly #sliceAnts: RegionCrowd;
  readonly #sliceQueen: RegionCrowd;
  readonly #prey: PreyLayer | null;
  readonly #opener: GrassOpener;
  readonly #gardenRig: GardenCameraRig;
  /** The camera at an ant's eye (M9-01, M9-02). */
  readonly eye: AntEye;
  /** Where the minimap sends the camera (M7-02d). */
  readonly focus: CameraGlide;
  /** The crowds drawn in each view. */
  readonly #crowdsIn: Readonly<Record<SceneView, readonly RegionCrowd[]>>;
  /** The viewport's height (px), for the ants' levels of detail. */
  #heightPx = 1;
  readonly #selection: SelectionView;
  readonly #squadRings: SquadRings;
  readonly #groundPoint = new Float32Array(2);
  readonly #stalks: UprightPicker;
  readonly #eye = new Float32Array(3);
  /** Starts due, so the first frame shows the food. */
  #foodPollS = FOOD_POLL_S;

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
    prey: PreySources | null = null,
    sky: DataTexture | null = null,
  ) {
    this.#climate = climate;
    this.#sources = {
      ...{ ...climate, food, aphids, marks },
      trails: () => climate.trails?.() ?? null,
      squads: () => climate.squads?.() ?? NO_SQUADS,
    };
    this.#ants = ants;
    const capacity = ants.current.antId.length;
    const crowd = crowdMaker(loader, this.#antColors, capacity, quality);
    this.#surfaceAnts = crowd(REGION_SURFACE, false);
    this.#sliceAnts = crowd(REGION_NEST, false);
    this.#sliceQueen = crowd(REGION_NEST, true);
    this.#crowdsIn = { garden: [this.#surfaceAnts], slice: [this.#sliceAnts, this.#sliceQueen] };
    this.root = new SceneRoot(GARDEN_HAZE, frameNow);
    this.#stalks = new UprightPicker(plantStalks(ground));
    this.#garden = new GardenLayer(ground, loader, this.#surfaceAnts, {
      ...quality,
      haze: [GARDEN_HAZE.r, GARDEN_HAZE.g, GARDEN_HAZE.b],
    });
    this.#prey = prey
      ? new PreyLayer(loader, this.#antColors, prey.snapshots, prey.picked, PREY_LOD, prey.foes)
      : null;
    this.#opener = new GrassOpener(ants, prey?.snapshots ?? null);
    if (this.#prey) this.#garden.object.add(this.#prey.object);
    this.#slice = new SliceLayer(nest, loader, this.#crowdsIn.slice, climate.zones, quality.soil);
    this.#fx = feedbackFx(climate, ground, capacity, this.#garden, this.#slice);
    this.#light = new SceneLight(quality, gardenAim(ground), this.#slice.aim, sky);
    this.root.add(this.#light.object, this.#garden.object, this.#slice.object);
    const gardenRig = gardenCameraRig(ground);
    this.#gardenRig = gardenRig;
    const { entrance } = ground.blueprint;
    const [garden, slice, light] = [this.#garden, this.#slice, this.#light];
    this.#switcher = sceneViews({ root: this.root, garden, gardenRig, slice, light, entrance });
    this.#director = new CameraDirector(this.#switcher, gardenRig, slice.rig, entrance);
    this.#selection = this.#selectionView(selection);
    this.focus = new CameraGlide(gardenRig, this.#switcher, selection);
    this.eye = this.#antEye(ground, nest, crowd);
    this.#squadRings = new SquadRings(capacity);
    this.root.add(this.#selection.highlight.object, this.#squadRings.object);
  }

  /** The garden ↔ nest switch, for the HUD. */
  get views(): ViewSwitcher {
    return this.#switcher;
  }

  /** Where the player's gestures go. */
  get cameraRig(): CameraRig {
    return this.eye.open ? this.eye.rig : this.#selection.cameraRig;
  }

  /** From how many times as far as the mouse the next picks hit (a finger's, M8-16). */
  set reach(times: number) {
    this.#selection.reach = times;
    if (this.#prey) this.#prey.reach = times;
  }

  /** The id of the ant drawn at (ndcX, ndcY), or −1; an insect's pin lies over the ants. */
  pick(ndcX: number, ndcY: number): number {
    if ((this.#prey?.pickMark(ndcX, ndcY) ?? -1) >= 0) return -1;
    return this.#selection.pick(ndcX, ndcY);
  }

  /** The id of the garden's insect at (ndcX, ndcY), or −1; `aiming` a squad reaches farther. */
  pickPrey(ndcX: number, ndcY: number, aiming = false): number {
    if (this.#switcher.switching || this.#switcher.visible !== 'garden') return -1;
    return this.#prey?.pick(this.root.camera, ndcX, ndcY, this.#heightPx, aiming) ?? -1;
  }

  /**
   * The garden's ground under (ndcX, ndcY), as [x, z] mm in a reused array; null in the nest
   * slice, while the view switches, or off the garden.
   */
  pickGround(ndcX: number, ndcY: number): Float32Array | null {
    if (this.#switcher.switching || this.#switcher.visible !== 'garden') return null;
    const point = this.#groundPoint;
    return this.#garden.pickGround(this.root.camera, ndcX, ndcY, point) ? point : null;
  }

  /** The forest thing under (ndcX, ndcY) (M5-02e): a tree, a snail; null where there is none. */
  pickThing(ndcX: number, ndcY: number): ThingKind | null {
    if (this.#switcher.switching || this.#switcher.visible !== 'garden') return null;
    const ground = this.pickGround(ndcX, ndcY);
    return this.#garden.pickThing(this.root.camera, ndcX, ndcY, ground);
  }

  /** The garden plant whose stalk (or the aphid barn on it) is at (ndcX, ndcY), or −1. */
  pickPlant(ndcX: number, ndcY: number): number {
    if (this.#switcher.switching || this.#switcher.visible !== 'garden') return -1;
    const ground = this.pickGround(ndcX, ndcY);
    return this.#stalks.pick(this.root.camera, ndcX, ndcY, ground);
  }

  /** The slot of the squad whose flag is at (ndcX, ndcY), or null (MS-05b). */
  pickFlag(ndcX: number, ndcY: number): number | null {
    if (this.#switcher.switching || this.#switcher.visible !== 'garden') return null;
    const heightPx = this.root.viewportHeight;
    const view = { heightPx, widthPx: heightPx * this.root.camera.aspect };
    return this.#garden.pickFlag(this.root.camera, ndcX, ndcY, view);
  }

  /** Shows where a `kind` mark of `radiusMm` would go under the pointer; null hides it. */
  aimMark(kind: ShownKind | null, ndcX = 0, ndcY = 0, radiusMm = 0): void {
    const point = kind ? this.pickGround(ndcX, ndcY) : null;
    if (!kind || !point) {
      this.#garden.aimMark(null);
      return;
    }
    this.#garden.aimMark(kind, point[0], point[1], radiusMm);
  }

  /** The pheromone trail being drawn (MS-06); null hides it. */
  aimTrail(points: readonly number[] | null): void {
    this.#garden.aimTrail(points);
  }

  /**
   * The voxel of the slice's cut face under (ndcX, ndcY), as [x, y] grid voxels in a reused
   * array; null in the garden, while the view switches, or off the slice (M3-01).
   */
  pickVoxel(ndcX: number, ndcY: number): Int32Array | null {
    if (this.#switcher.switching || this.#switcher.visible !== 'slice') return null;
    return this.#slice.pickVoxel(this.root.camera, ndcX, ndcY);
  }

  /** The outline of the dig mark being drawn; null hides it (M3-01). */
  aimDig(rect: DigRect | null): void {
    this.#slice.aimDig(rect);
  }

  /** Everything of the view in sight. */
  get shown(): Object3D {
    return (this.#switcher.visible === 'garden' ? this.#garden : this.#slice).object;
  }

  get view(): SceneView {
    return this.#switcher.active;
  }

  /** A meshed soil chunk from the meshing service (positions in slice mm). */
  setSoilChunk(key: number, mesh: SoilChunkMesh): void {
    this.#slice.setChunk(key, mesh);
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
    const garden = this.#switcher.visible === 'garden';
    this.#updateAnts(garden, antBlend, dt);
    // The camera follows the picked ant where it is drawn in this frame.
    this.#selection.update(dt);
    if (garden) this.#prey?.lead(this.#gardenRig, dt);
    if (garden) this.focus.update(dt);
    this.#switcher.apply();
    this.eye.apply(dt);
    this.#prey?.placeSigns(garden ? this.root.camera : null, this.#heightPx, !this.eye.open);
    this.#foodPollS += dt;
    if (this.#foodPollS >= FOOD_POLL_S) {
      this.#foodPollS = 0;
      this.#sync();
    }
    if (garden) {
      const { camera } = this.root;
      if (this.eye.open) this.#opener.updateAtEye(this.eye.rig.body.at);
      else this.#opener.update(antBlend, this.focused);
      this.#garden.parting.show(this.#opener.field);
      this.#garden.atEye = this.eye.open;
      this.#light.fadeHaze(dt, this.#gardenRig.pose.distance);
      this.#garden.update(dt, camera, this.focused, this.#fx?.calm ?? false);
    }
    this.#light.darken(this.eye.open && !garden);
    this.#light.update(dt, this.eye.open ? this.eye.rig.shadowFocus : this.focused);
    this.#fx?.update(dt, this.#ants.current, this.root.camera.position.toArray(this.#eye));
  }

  /** What the camera looks at, and from how far. */
  get focused(): ViewFocus {
    if (this.eye.open) return this.eye.rig.plantsFocus;
    return this.#switcher.visible === 'garden' ? this.#gardenRig.focus : this.#slice.rig.focus;
  }

  /** The photographed light (MR-01), come after the start; the light was even until now. */
  showSky(sky: DataTexture): void {
    this.#light.showSky(this.root, sky);
  }

  /** Before the same frame is drawn again (measuring): the shadow is due as in a next one. */
  redrawShadow(): void {
    this.#light.update(0);
  }

  dispose(): void {
    this.eye.dispose();
    this.#light.dispose();
    this.#garden.dispose();
    this.#slice.dispose();
    this.#surfaceAnts.dispose();
    this.#sliceAnts.dispose();
    this.#sliceQueen.dispose();
    this.#selection.dispose();
    this.#prey?.dispose();
    this.#squadRings.dispose();
    this.#antColors.dispose();
    this.#fx?.dispose();
  }

  /** The ants of the view in sight, drawn `antBlend` between the last two snapshots. */
  #updateAnts(garden: boolean, antBlend: number, dt: number): void {
    const { previous, current } = this.#ants;
    const camera = this.root.camera;
    if (garden) {
      this.#surfaceAnts.update(previous, current, antBlend, dt, camera, this.#heightPx);
      this.#prey?.update(antBlend, dt, camera, this.#heightPx);
      this.#squadRings.update(this.#crowdsIn.garden);
    } else {
      this.#sliceAnts.update(previous, current, antBlend, dt, camera, this.#heightPx);
      this.#sliceQueen.update(previous, current, antBlend, dt, camera, this.#heightPx);
      this.#squadRings.update(this.#crowdsIn.slice);
    }
    // The player's rings are for seeing from above.
    if (this.eye.open) this.#squadRings.object.visible = false;
  }

  /**
   * The model's food, aphids, marks, waste and young; the weather's light and rain, and the wet
   * ground and soil (M1-09); the time of day's light, haze and dew (M1-12).
   */
  #sync(): void {
    this.#garden.sync(this.#sources);
    const works = this.#sources.works?.() ?? null;
    this.#opener.sync(this.#sources.food(), works);
    this.#squadRings.sync(membersShown(this.#sources.squads()));
    const { brood, chambers, waste } = this.#climate;
    this.#slice.syncBrood(brood(), chambers?.() ?? null, waste());
    this.#slice.syncDigging(this.#climate.digging?.() ?? null);
    const second = works?.secondEntrance?.xVoxel ?? null;
    this.#slice.setPlug(this.#climate.entrance?.()?.filled ?? 0, second);
    this.#garden.syncMound(this.#climate.mound?.() ?? null);
    const weather = this.#climate.weather();
    const kind = weather?.kind ?? null;
    const day = this.#climate.day();
    const moisture = this.#climate.moisture();
    const season = this.#season;
    season.sync(this.#climate.season?.() ?? null, day, moisture);
    if (this.#light.sync(day, kind, this.#switcher.visible === 'garden', season.key)) {
      this.#garden.setDaylight(this.#light.brightness, this.#light.haze);
    }
    this.#garden.setClimate(weather, day?.dew ?? 0, moisture);
    this.#garden.setSeason(season);
    this.#slice.setSnow(season.snow);
    if (moisture) this.#slice.setMoisture(moisture.nest, moisture.version);
  }

  #selectionView(selection: SelectionController): SelectionView {
    return new SelectionView({
      selection,
      ants: this.#ants,
      crowds: this.#crowdsIn,
      switcher: this.#switcher,
      director: this.#director,
      garden: this.#gardenRig,
      slice: this.#slice.rig,
      camera: this.root.camera,
      viewportHeight: () => this.root.viewportHeight,
    });
  }

  #antEye(ground: GardenGround, nest: VoxelGridView, crowd: CrowdMaker): AntEye {
    return new AntEye({
      ...{ ground, nest, crowd, ants: this.#ants },
      ...{ root: this.root, switcher: this.#switcher, slice: this.#slice },
      crowds: [this.#surfaceAnts, this.#sliceAnts],
      touch: {
        sense: new AntSense(ground, solidGround(ground)),
        critters: this.#garden.forest.critters,
        crumbs: this.#garden.crumbs,
      },
      showScent: (points) => this.#garden.aimTrail(points, 1),
    });
  }
}
