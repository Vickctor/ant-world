import type { ChambersInfo } from '@application/chamberInfo';
import type { CameraController } from '@application/controllers/CameraController';
import type { ChamberController } from '@application/controllers/ChamberController';
import type { ColonyController } from '@application/controllers/ColonyController';
import type { DigController } from '@application/controllers/DigController';
import type { GuardController } from '@application/controllers/GuardController';
import type { SelectionController } from '@application/controllers/SelectionController';
import type { SquadController } from '@application/controllers/SquadController';
import type { TrailController } from '@application/controllers/TrailController';
import type { ViewController } from '@application/controllers/ViewController';
import type { DiggingInfo } from '@application/diggingInfo';
import type { EntranceInfo } from '@application/entranceInfo';
import type { TrailsInfo } from '@application/gardenInfo';
import type { MoundInfo } from '@application/moundInfo';
import type { QualityTier } from '@application/ports/SettingsStore';
import type {
  AphidsInfo,
  BroodInfo,
  DayInfo,
  FoodInfo,
  MarksInfo,
  MoistureInfo,
  SightInfo,
  WasteInfo,
  WeatherInfo,
} from '@application/SimulationPort';
import type { SnapshotBuffer } from '@application/SnapshotBuffer';
import type { SeasonInfo } from '@application/seasonInfo';
import { SoilMeshSync } from '@application/soil/SoilMeshSync';
import type { PostInfo } from '@application/squadsInfo';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import type { Unsubscribe } from '@domain/core/EventBus';
import { ChunkLayout } from '@domain/soil/ChunkLayout';
import type { VoxelGrid } from '@domain/soil/VoxelGrid';
import type { GardenGround } from '@domain/world/GardenGround';
import type { Zone } from '@domain/world/Zone';
import { WorkerMeshingService } from '@infrastructure/workers/WorkerMeshingService';
import { MESH_PAD } from '@meshing/surfaceNets';
import { RENDER_QUALITY } from '@view3d/gfx/QualityTier';
import { type RenderBackend, RendererFactory } from '@view3d/gfx/RendererFactory';
import type { WebGPURenderer } from '@view3d/gfx/three';
import { type DragTool, firstTool } from './CameraInput';
import { DigPointer } from './DigPointer';
import { DrawPace, type PaceSources } from './DrawPace';
import type { FeedbackFeed } from './FeedbackFeed';
import { FoePointer } from './FoePointer';
import { GamePicture } from './GamePicture';
import { GameScene, type PreySources } from './GameScene';
import { type GroundCardControllers, GroundCards } from './GroundCards';
import { isOrdering } from './isOrdering';
import { PostPointer } from './PostPointer';
import { SquadPointer } from './SquadPointer';
import type { Surfaces } from './surfacesInTime';
import { TrailPointer } from './TrailPointer';

/** The cursor over the scene: a hand over an ant, a crosshair to place a mark. */
export type HoverCursor = 'pointer' | 'crosshair' | 'not-allowed' | '';
/** What the hand is over: `ground` is food, a plant or a forest thing (M5-02e). */
export type HoverTarget = 'ant' | 'prey' | 'flag' | 'chamber' | 'ground' | '';

export interface GameViewInput {
  readonly ground: GardenGround;
  /** What the scene is built from, already on its way when the view is made. */
  readonly surfaces: Promise<Surfaces>;
  /** The nest slice's soil; read-only here, re-meshed where the model changed it. */
  readonly nest: VoxelGrid;
  /** The ants' poses, written by the simulation. */
  readonly ants: SnapshotBuffer;
  /** The garden's living insects and the picked one (MS-08). */
  readonly prey: PreySources;
  /** How far between the last two snapshots to draw them now. */
  readonly antBlend: () => number;
  /** The garden's food (a cached port query): the scene asks for it a few times a second. */
  readonly food: () => FoodInfo | null;
  /** How lately ants walked the ground (MS-04). */
  readonly sight?: () => SightInfo | null;
  /** The garden's aphids (M1-07), asked for as often as the food. */
  readonly aphids: () => AphidsInfo | null;
  /** The player's marks on the garden (M1-08), asked for as often as the food. */
  readonly marks: () => MarksInfo | null;
  /** The weather and the soil's moisture (M1-09), asked for as often as the food. */
  readonly weather: () => WeatherInfo | null;
  readonly moisture: () => MoistureInfo | null;
  /** The garden's year (M4-01b): the season's colours, frost and light. */
  readonly season?: () => SeasonInfo | null;
  /** The colony's waste (M1-10): the midden shows it. */
  readonly waste: () => WasteInfo | null;
  /** The colony's young (M2-01): the brood chamber's piles show them. */
  readonly brood: () => BroodInfo | null;
  /** The chambers and what is put by in them (MR-03): the nest's heaps show it. */
  readonly stores: () => ChambersInfo | null;
  /** The time of day (M1-12): the light, the haze and the dew follow it. */
  readonly day: () => DayInfo | null;
  /** The device's quality tier (M1-12), as it was when the page loaded. */
  readonly quality: QualityTier;
  /** The directives: with a mark tool armed, a click on the garden places a mark. */
  readonly directives: ColonyController;
  /** The squads (MS-05b): a click on food plans one, on a flag or a member commands it. */
  readonly squads: SquadController;
  /** The guard posts (MS-10): armed, a click on the garden marks one. */
  readonly guards: GuardController;
  readonly posts: () => readonly PostInfo[];
  /** The pheromone trails (MS-06): armed, a drag across the garden draws one. */
  readonly drawing: TrailController;
  readonly trails: () => TrailsInfo | null;
  /** The dig tool (M3-01): armed, a drag across the slice's cut face marks a place to dig. */
  readonly dig: DigController;
  /** The player's dig marks, asked for as often as the food (M3-01). */
  readonly digging: () => DiggingInfo | null;
  /** The mound's raised ground (M3-01b). */
  readonly mound?: () => MoundInfo | null;
  /** The nest entrance, filled with soil or open (MS-07). */
  readonly entrance?: () => EntranceInfo | null;
  /** The nest's zones by id, the same array as chambers are dug (M3-02). */
  readonly zones?: readonly Zone[];
  /** The events that get a small light (M5-02). */
  readonly feedback?: FeedbackFeed;
  /** A click on a nest chamber opens its card (M3-02c). */
  readonly chambers?: ChamberController;
  /** A click on food, a dandelion or a forest thing opens its card (M4-02b, M5-02e). */
  readonly cards?: GroundCardControllers;
  /** The size of a mark the tool places (mm), for its preview under the pointer. */
  readonly markRadiusMm: number;
  /** The picked ant: the scene draws its ring and follows it. */
  readonly selection: SelectionController;
  /** The HUD's view switch; the scene's switch is attached to it once the scene is up. */
  readonly views: ViewController;
  /** Called when the scene changes view, so the HUD can follow at once. */
  readonly onViewChange: () => void;
  /** The minimap's camera (M7-02d), attached once the scene is up. */
  readonly camera?: CameraController;
  readonly backend: RenderBackend;
  /** Told when the picture is drawn simpler than chosen, because the machine is slow (MR-07). */
  readonly onEase?: (eased: boolean) => void;
  /** Draws every frame this many times (measuring only, MR-01). */
  readonly repeat?: number;
  /** How often the scene is drawn: the player's setting, and whether the game stands. */
  readonly pace: PaceSources;
}

/**
 * The game's 3D view (M1-01): the renderer, the asset loader, the meshing worker and the
 * scene. The host gives it a canvas; once the renderer and the asset manifest are ready, it
 * builds the scene and draws a frame on every frame of the game loop.
 */
export class GameView {
  readonly #input: GameViewInput;
  readonly #factory = new RendererFactory();
  /** Draws the scene; tells what a frame costs. */
  readonly picture: GamePicture;
  readonly #meshing = new WorkerMeshingService();
  readonly #soil: SoilMeshSync;
  /** What a left drag does instead of moving the camera: drawing a trail or marking a dig. */
  readonly dragTool: DragTool;
  #scene: GameScene | null = null;
  #lastFrameMs = -1;
  readonly #pace: DrawPace;
  /** The tools' and the squads' listeners, which put the previews away. */
  #stops: Unsubscribe[] = [];
  readonly #digPointer: DigPointer;
  readonly #cards: GroundCards;
  readonly #squadPointer: SquadPointer;
  readonly #postPointer: PostPointer;
  readonly #trailPointer: TrailPointer;
  readonly #foePointer: FoePointer;
  #over: HoverTarget = '';
  #settle: () => void = () => {};
  /**
   * Settles once the first frame is drawn (shaders compiled), or the view failed: the game
   * loop starts after it, so the warm-up's long frame does not count as time away.
   */
  readonly ready = new Promise<void>((resolve) => {
    this.#settle = resolve;
  });

  constructor(input: GameViewInput) {
    this.#input = input;
    this.picture = new GamePicture(input.repeat, input.onEase);
    this.#pace = new DrawPace(input.pace);
    this.#digPointer = new DigPointer(input.dig, () => this.#scene);
    this.#cards = new GroundCards(input.cards ?? {});
    this.#squadPointer = new SquadPointer(input.squads, input.selection);
    this.#postPointer = new PostPointer(input.guards);
    this.#trailPointer = new TrailPointer(input.drawing, () => this.#scene);
    this.#foePointer = new FoePointer(input.prey.foes, input.squads, () => this.#scene);
    this.dragTool = firstTool(this.#trailPointer, this.#digPointer);
    this.#soil = new SoilMeshSync(
      input.nest,
      new ChunkLayout(input.nest, NEST_SLICE.chunkVoxels),
      this.#meshing,
      { pad: MESH_PAD, smoothIterations: NEST_SLICE.meshSmoothIterations },
      (result) => this.#scene?.setSoilChunk(result.key, result),
    );
  }

  /** Null until `attach`. */
  get scene(): GameScene | null {
    return this.#scene;
  }

  get surfaces(): Promise<Surfaces> {
    return this.#input.surfaces;
  }

  createRenderer(canvas: HTMLCanvasElement): Promise<WebGPURenderer> {
    return this.#factory.create({
      canvas,
      backend: this.#input.backend,
      // The film look smooths the edges itself; the low tier does without.
      antialias: false,
      trackTimestamp: false,
    });
  }

  attach(renderer: WebGPURenderer, { loader, light }: Surfaces): GameScene {
    this.#factory.configure(renderer);
    const quality = RENDER_QUALITY[this.#input.quality];
    const scene = new GameScene(
      this.#input.ground,
      this.#input.nest,
      loader,
      this.#input.ants,
      this.#input.selection,
      this.#input.food,
      this.#input.aphids,
      this.#input.marks,
      {
        weather: this.#input.weather,
        season: this.#input.season,
        moisture: this.#input.moisture,
        waste: this.#input.waste,
        brood: this.#input.brood,
        chambers: this.#input.stores,
        day: this.#input.day,
        digging: this.#input.digging,
        mound: this.#input.mound,
        sight: this.#input.sight,
        zones: this.#input.zones,
        feedback: this.#input.feedback,
        squads: () => this.#squadsShown(),
        trails: this.#input.trails,
        posts: this.#input.posts,
        entrance: this.#input.entrance,
      },
      quality,
      this.#input.prey,
      light.sky,
    );
    this.#scene = scene;
    this.picture.attach(renderer, scene, this.#input.quality);
    void light.late.then((sky) => sky && this.#scene?.showSky(sky));
    // A tool put away (placed, or cancelled in the panel) takes its preview with it.
    const { directives, squads, guards, dig } = this.#input;
    this.#stops = [
      directives.onChange(() => directives.tool || scene.aimMark(null)),
      squads.onChange(() => squads.armed || squads.selected !== null || scene.aimMark(null)),
      guards.onChange(() => guards.armed || scene.aimMark(null)),
      dig.onChange(() => dig.armed || scene.aimDig(null)),
    ];
    this.#input.camera?.attach(scene.focus);
    this.#soil.requestAll();
    scene.views.onChange(this.#input.onViewChange);
    this.#input.views.attach(scene.views);
    this.#input.onViewChange();
    return scene;
  }

  resize(width: number, height: number): void {
    this.#scene?.resize(width, height);
  }

  /** Compiles the visible view's materials and draws the first frame; then `ready`. */
  async warmUp(): Promise<void> {
    this.#scene?.update(0, 1);
    await this.picture.warmUp();
    this.#settle();
  }

  /** The view could not start: the game runs without it. */
  failed(error: unknown): void {
    console.error('Hangyavilág: the 3D view did not start', error);
    this.#settle();
  }

  /**
   * A click on the scene: with a mark tool armed, places its mark on the garden there;
   * otherwise picks the ant under it, or lets go of the picked one; a chamber of the nest
   * opens its card (M3-02c).
   */
  readonly tap = (ndcX: number, ndcY: number): void => {
    const scene = this.#scene;
    if (!scene) return;
    const directives = this.#input.directives;
    if (directives.tool) {
      const point = scene.pickGround(ndcX, ndcY);
      if (point) directives.placeMark(point[0] ?? 0, point[1] ?? 0);
      return;
    }
    if (this.#postPointer.tap(scene, ndcX, ndcY)) return;
    if (this.#squadPointer.tap(scene, ndcX, ndcY)) return;
    this.#open(scene, ndcX, ndcY);
  };

  /**
   * The card of what is under the pointer: an ant, an insect (MS-08), a chamber, or what lies on
   * the forest floor (M4-02b, M5-02e); or none.
   */
  #open(scene: GameScene, ndcX: number, ndcY: number): void {
    const { selection, prey, chambers } = this.#input;
    const id = scene.pick(ndcX, ndcY);
    const insect = id < 0 ? scene.pickPrey(ndcX, ndcY) : -1;
    const voxel = id < 0 ? scene.pickVoxel(ndcX, ndcY) : null;
    if (id >= 0) selection.select(id);
    else selection.clear();
    if (insect >= 0) prey.picked.open(insect);
    else prey.picked.close();
    if (voxel) chambers?.openAt(voxel[0] ?? 0, voxel[1] ?? 0);
    else chambers?.close();
    this.#cards.open(scene, ndcX, ndcY, id < 0 && insect < 0 && !voxel);
  }

  /** The squads, and the one planned, as the garden shows them (MS-05b). */
  #squadsShown() {
    const { draft, squads, selected } = this.#input.squads;
    return { plan: draft, squads, selected };
  }

  /**
   * The pointer moved: the cursor to show. With a mark tool armed, the mark's preview follows
   * it over the garden (a crosshair); otherwise a hand over an ant, a chamber or food.
   */
  readonly hover = (ndcX: number, ndcY: number): HoverCursor => {
    const scene = this.#scene;
    this.#over = '';
    if (!scene) return '';
    this.#foePointer.hover(ndcX, ndcY);
    const tooled = this.#digPointer.hover(ndcX, ndcY) ?? this.#trailPointer.hover(ndcX, ndcY);
    if (tooled) return tooled;
    const { tool } = this.#input.directives;
    if (tool) {
      scene.aimMark(tool, ndcX, ndcY, this.#input.markRadiusMm);
      return scene.pickGround(ndcX, ndcY) ? 'crosshair' : 'not-allowed';
    }
    const aiming =
      this.#postPointer.hover(scene, ndcX, ndcY) ?? this.#squadPointer.hover(scene, ndcX, ndcY);
    if (aiming) return aiming;
    this.#over = this.#target(scene, ndcX, ndcY);
    return this.#over ? 'pointer' : '';
  };

  /** What the hand was last over (the canvas's `data-over`; the e2e helper reads it). */
  get over(): HoverTarget {
    return this.#over;
  }

  #target(scene: GameScene, ndcX: number, ndcY: number): HoverTarget {
    if (scene.pick(ndcX, ndcY) >= 0) return 'ant';
    if (scene.pickPrey(ndcX, ndcY) >= 0) return 'prey';
    if (this.#squadPointer.overFlag(scene, ndcX, ndcY)) return 'flag';
    const voxel = scene.pickVoxel(ndcX, ndcY);
    if (voxel && this.#input.chambers?.at(voxel[0] ?? 0, voxel[1] ?? 0)) return 'chamber';
    return this.#cards.over(scene, ndcX, ndcY) ? 'ground' : '';
  }

  /** The pointer left the scene: no mark preview. */
  readonly leave = (): void => {
    this.#foePointer.leave();
    this.#scene?.aimMark(null);
    this.#scene?.aimDig(null);
  };

  /** The player's hand moved: the picture is drawn at its full pace for a while. */
  readonly touch = (): void => this.#pace.touch();

  /** One frame, if this one is drawn: re-mesh changed soil, move the camera, draw. */
  readonly frame = (nowMs: number): void => {
    const scene = this.#scene;
    if (!scene || !this.#pace.due(nowMs)) return;
    const dt = this.#lastFrameMs < 0 ? 0 : (nowMs - this.#lastFrameMs) / 1_000;
    this.#lastFrameMs = nowMs;
    this.#soil.update();
    this.#foePointer.frame(dt);
    scene.update(dt, this.#input.antBlend());
    this.picture.focus(dt, isOrdering(this.#input));
    if (!this.#pace.still) this.picture.pace(dt);
    this.picture.draw();
  };

  dispose(): void {
    for (const stop of this.#stops) stop();
    this.#input.views.attach(null);
    this.#input.camera?.attach(null);
    this.#soil.dispose();
    this.#meshing.dispose();
    this.#scene?.dispose();
    this.#scene = null;
    this.picture.dispose();
  }
}
