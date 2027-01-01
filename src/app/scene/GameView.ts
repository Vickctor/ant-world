import { SoilMeshSync } from '@application/soil/SoilMeshSync';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import type { Unsubscribe } from '@domain/core/EventBus';
import { ChunkLayout } from '@domain/soil/ChunkLayout';
import { WorkerMeshingService } from '@infrastructure/workers/WorkerMeshingService';
import { MESH_PAD } from '@meshing/surfaceNets';
import { RENDER_QUALITY } from '@view3d/gfx/QualityTier';
import { RendererFactory } from '@view3d/gfx/RendererFactory';
import type { WebGPURenderer } from '@view3d/gfx/three';
import { AntRide } from './AntRide';
import { type DragTool, firstTool, type TapHandler } from './CameraInput';
import { ChamberSignPlacer, type SignedNest } from './ChamberSignPlacer';
import { DigPointer } from './DigPointer';
import { DrawPace } from './DrawPace';
import { FoePointer } from './FoePointer';
import { GamePicture } from './GamePicture';
import { GameScene } from './GameScene';
import type { GameViewInput } from './GameViewInput';
import { GroundCards } from './GroundCards';
import { isOrdering } from './isOrdering';
import { PostPointer } from './PostPointer';
import { SquadPointer } from './SquadPointer';
import type { Surfaces } from './surfacesInTime';
import { TrailPointer } from './TrailPointer';

/** A finger picks from this many times as far as the mouse (M8-16). */
const FINGER_REACH = 2;
/** The start waits at most this long for the scene's models, asking this often (ms). */
const MODELS_WAIT_MS = 10_000;
const MODELS_POLL_MS = 30;

/** The cursor over the scene: a hand over an ant, a crosshair to place a mark. */
export type HoverCursor = 'pointer' | 'crosshair' | 'not-allowed' | '';
/** What the hand is over: `ground` is food, a plant or a forest thing (M5-02e). */
export type HoverTarget = 'ant' | 'prey' | 'flag' | 'chamber' | 'ground' | '';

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
  #ride: AntRide | null = null;
  #lastFrameMs = -1;
  readonly #pace: DrawPace;
  #loader: Surfaces['loader'] | null = null;
  /** The tools' and the squads' listeners, which put the previews away. */
  #stops: Unsubscribe[] = [];
  readonly #digPointer: DigPointer;
  readonly #cards: GroundCards;
  readonly #squadPointer: SquadPointer;
  readonly #postPointer: PostPointer;
  readonly #depotPointer: PostPointer;
  readonly #trailPointer: TrailPointer;
  readonly #foePointer: FoePointer;
  readonly #chamberSigns: ChamberSignPlacer;
  #over: HoverTarget = '';
  /** The last click's: a finger hits from farther (M8-16). */
  #reach = 1;
  #settle: () => void = () => {};
  /**
   * Settles once the first frame is drawn (shaders compiled), or the view failed: the game
   * loop starts after it, so the warm-up's long frame does not count as time away.
   */
  readonly ready = new Promise<void>((resolve) => {
    this.#settle = resolve;
  });

  #onBuilt: () => void = () => {};
  /** Settles once the scene is built and only its shaders and late models are to come. */
  readonly built = new Promise<void>((resolve) => {
    this.#onBuilt = resolve;
  });

  constructor(input: GameViewInput) {
    this.#input = input;
    this.picture = new GamePicture(input.repeat, input.onEase, input.onStuck);
    this.#pace = new DrawPace(input.pace);
    this.#digPointer = new DigPointer(input.dig, () => this.#scene);
    this.#cards = new GroundCards(input.cards ?? {});
    this.#squadPointer = new SquadPointer(input.squads, input.selection);
    this.#postPointer = new PostPointer(input.guards);
    this.#depotPointer = new PostPointer(input.works.controller, true);
    this.#trailPointer = new TrailPointer(input.drawing, () => this.#scene);
    this.#foePointer = new FoePointer(input.prey.foes, input.squads, () => this.#scene);
    this.#chamberSigns = new ChamberSignPlacer(input.chambers, input.stores);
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
    loader.plainProps = quality.soil === 'plain';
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
        ...{ web: this.#input.web, wilds: this.#input.wilds, bird: this.#input.bird },
        ...{ beasts: this.#input.beasts, roamer: this.#input.roamer },
        flight: this.#input.flight,
        sightings: this.#input.sightings,
        works: this.#input.works.info,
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
    this.#loader = loader;
    this.#ride = new AntRide(scene.eye, this.#input.ride);
    this.picture.attach(renderer, scene, this.#input.quality);
    void light.late.then((sky) => sky && this.#scene?.showSky(sky));
    // A tool put away (placed, or cancelled in the panel) takes its preview with it.
    this.#stops = clearedPreviews(this.#input, scene);
    this.#input.camera?.attach(scene.focus);
    this.#soil.requestAll();
    scene.views.onChange(this.#input.onViewChange);
    this.#input.views.attach(scene.views);
    this.#input.onViewChange();
    return scene;
  }

  resize(width: number, height: number): void {
    this.picture.resize(width, height);
    this.#scene?.resize(width, height);
    this.#chamberSigns.resize(width, height);
  }

  /** Compiles the visible view's materials and draws the first frame; then `ready`. */
  async warmUp(): Promise<void> {
    this.#onBuilt();
    await this.#modelsIn();
    await this.picture.warmUp();
    this.#settle();
  }

  /**
   * Waits for the models the scene asked for, which come in one by one: their materials are
   * compiled behind the loading screen too, and nothing pops into the running game.
   */
  async #modelsIn(): Promise<void> {
    const until = performance.now() + MODELS_WAIT_MS;
    do {
      this.#scene?.update(0, 1);
      await new Promise((resolve) => setTimeout(resolve, MODELS_POLL_MS));
    } while (this.#scene && !this.#loader?.idle && performance.now() < until);
    this.#scene?.update(0, 1);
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
  readonly tap: TapHandler = (ndcX, ndcY, _alternate, finger): void => {
    const scene = this.#scene;
    if (!scene || this.#ride?.tap()) return;
    this.#reach = finger ? FINGER_REACH : 1;
    scene.reach = this.#reach;
    this.#click(scene, ndcX, ndcY);
    scene.reach = 1;
  };

  #click(scene: GameScene, ndcX: number, ndcY: number): void {
    const directives = this.#input.directives;
    if (directives.tool) {
      const point = scene.pickGround(ndcX, ndcY, directives.tool === 'avoid');
      if (point) directives.placeMark(point[0] ?? 0, point[1] ?? 0);
      return;
    }
    if (this.#postPointer.tap(scene, ndcX, ndcY)) return;
    if (this.#depotPointer.tap(scene, ndcX, ndcY)) return;
    if (this.#squadPointer.tap(scene, ndcX, ndcY)) return;
    this.#open(scene, ndcX, ndcY);
  }

  /**
   * The card of what is under the pointer: an ant, an insect (MS-08), a chamber, or what lies on
   * the forest floor (M4-02b, M5-02e); or none.
   */
  #open(scene: GameScene, ndcX: number, ndcY: number): void {
    const { selection, prey, chambers } = this.#input;
    const signed = this.#chamberSigns.pick(ndcX, ndcY, this.#reach);
    const id = signed === null ? scene.pick(ndcX, ndcY) : -1;
    const insect = id < 0 ? scene.pickPrey(ndcX, ndcY) : -1;
    const voxel = id < 0 ? scene.pickVoxel(ndcX, ndcY) : null;
    if (id >= 0) selection.select(id);
    else selection.clear();
    if (insect >= 0) prey.picked.open(insect);
    else prey.picked.close();
    if (signed !== null) chambers?.open(signed);
    else if (voxel) chambers?.openAt(voxel[0] ?? 0, voxel[1] ?? 0);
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
    if (!scene || scene.eye.open) return '';
    this.#foePointer.hover(ndcX, ndcY);
    const tooled = this.#digPointer.hover(ndcX, ndcY) ?? this.#trailPointer.hover(ndcX, ndcY);
    if (tooled) return tooled;
    const { tool } = this.#input.directives;
    if (tool) {
      scene.aimMark(tool, ndcX, ndcY, this.#input.markRadiusMm);
      return scene.pickGround(ndcX, ndcY, tool === 'avoid') ? 'crosshair' : 'not-allowed';
    }
    const aiming =
      this.#postPointer.hover(scene, ndcX, ndcY) ??
      this.#depotPointer.hover(scene, ndcX, ndcY) ??
      this.#squadPointer.hover(scene, ndcX, ndcY);
    if (aiming) return aiming;
    this.#over = this.#target(scene, ndcX, ndcY);
    return this.#over ? 'pointer' : '';
  };

  /** What the hand was last over (the canvas's `data-over`; the e2e helper reads it). */
  get over(): HoverTarget {
    return this.#over;
  }

  #target(scene: GameScene, ndcX: number, ndcY: number): HoverTarget {
    if (this.#chamberSigns.pick(ndcX, ndcY) !== null) return 'chamber';
    if (scene.pick(ndcX, ndcY) >= 0) return 'ant';
    if (scene.pickPrey(ndcX, ndcY) >= 0) return 'prey';
    if (this.#squadPointer.overFlag(scene, ndcX, ndcY)) return 'flag';
    const voxel = scene.pickVoxel(ndcX, ndcY);
    if (voxel && this.#input.chambers?.anyAt(voxel[0] ?? 0, voxel[1] ?? 0)) return 'chamber';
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
    this.#ride?.frame(dt);
    scene.update(dt, this.#input.antBlend());
    this.#chamberSigns.frame(dt, signedNest(scene));
    this.picture.focus(dt, isOrdering(this.#input));
    if (!this.#pace.still) {
      this.picture.pace(dt / this.#pace.stretch);
      this.picture.log(dt);
    }
    this.picture.draw();
  };

  dispose(): void {
    for (const stop of this.#stops) stop();
    this.#input.views.attach(null);
    this.#input.camera?.attach(null);
    this.#soil.dispose();
    this.#meshing.dispose();
    this.#ride?.dispose();
    this.#scene?.dispose();
    this.#scene = null;
    this.picture.dispose();
  }
}

/** The nest as its chambers' signs see it (M8-22). */
function signedNest({ root, slice, views, eye }: GameScene): SignedNest {
  const shown = views.visible === 'slice' && !views.switching && !eye.open;
  return { camera: root.camera, rig: slice.rig, shown };
}

/** Takes each tool's preview off the scene when the tool is put away. */
function clearedPreviews(input: GameViewInput, scene: GameScene): Unsubscribe[] {
  const { directives, squads, guards, dig } = input;
  const depots = input.works.controller;
  return [
    directives.onChange(() => directives.tool || scene.aimMark(null)),
    squads.onChange(() => squads.armed || squads.selected !== null || scene.aimMark(null)),
    guards.onChange(() => guards.armed || scene.aimMark(null)),
    depots.onChange(() => depots.armed || scene.aimMark(null)),
    dig.onChange(() => dig.armed || scene.aimDig(null)),
  ];
}
