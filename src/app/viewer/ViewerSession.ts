import type { AssetId } from '@view3d/assets/AssetLoader';
import type { ShowcaseSlot, ShowcaseSlotState } from '@view3d/assets/AssetShowcase';
import { AssetShowcase } from '@view3d/assets/AssetShowcase';
import { CreatureShowcase, type ShowcaseClip } from '@view3d/assets/CreatureShowcase';
import { GltfAssetLoader } from '@view3d/assets/GltfAssetLoader';
import { HttpAssetSource } from '@view3d/assets/HttpAssetSource';
import { PlaceholderFactory } from '@view3d/assets/PlaceholderFactory';
import type { RuntimeManifest } from '@view3d/assets/RuntimeManifest';
import { type RenderBackend, RendererFactory } from '@view3d/gfx/RendererFactory';
import {
  CircleGeometry,
  Color,
  GridHelper,
  Mesh,
  MeshStandardNodeMaterial,
  type WebGPURenderer,
} from '@view3d/gfx/three';
import { type GardenCameraPose, GardenCameraRig } from '@view3d/scene/GardenCameraRig';
import { LightingRig } from '@view3d/scene/LightingRig';
import { SceneRoot } from '@view3d/scene/SceneRoot';
import type { ViewerCamera, ViewerOptions } from './viewerOptions';
import { LOD_LEVELS, resolveCreature, resolveSlots } from './viewerSlots';

const BACKGROUND = new Color(0.62, 0.68, 0.58);
const GROUND_COLOR = '#a8957a';
/** No model has this colour, so its picture is easily cut out (tools/art/console). */
const BLUE_GROUND = '#1848ff';
const GROUND_RADIUS_MM = 140;
/** A 1 mm grid near the props and a 10 mm one around it: sizes read at a glance. */
const FINE_GRID_MM = 40;
const COARSE_GRID_MM = 200;
const GRID_LIFT_MM = 0.02;
const NEAR_MM = 0.5;
const PRESENTER_EVERY_NTH_FRAME = 15;

const LIMITS = {
  halfMm: 80,
  minDistanceMm: 4,
  maxDistanceMm: 600,
  minPitch: 0.12,
  maxPitch: 1.5,
} as const;

/** How far left of the row's middle the camera aims, as a share of the row. */
const PANEL_SHIFT = 0.12;

/** Close camera distance per mm of row: props fill the view, creatures are seen closer. */
const PROP_FRAMING = 1.5;
const CREATURE_FRAMING = 1.2;
/** Close-up distance per mm of the item's largest side. */
const FOCUS_FRAMING = 2.4;

/** Matches the garden scene's close camera (M0-07): what a player sees at real size. */
const GAME_DISTANCE_MM = 170;

export type ViewerStatus = 'loading' | 'running' | 'failed';

/**
 * The asset viewer (`/?viewer=props`, docs/ASSETS.md): the props of a recipe, one prop at all
 * three levels of detail, or a rigged model (`ant_worker`) animated by the crowd renderer, on
 * the ground under the game's lights, with a millimetre grid. The same loader as the game
 * shows a placeholder for a missing asset; a switch shows every placeholder, to compare sizes.
 */
export class ViewerSession {
  readonly options: ViewerOptions;
  readonly factory = new RendererFactory();
  readonly root = new SceneRoot(BACKGROUND);
  readonly cameraRig: GardenCameraRig;
  readonly slots: readonly ShowcaseSlot[];
  /** The rigged model shown instead of props, if the target is one. */
  readonly creature: AssetId<'creature'> | null;
  readonly #lighting: LightingRig;
  readonly #placeholders = new PlaceholderFactory();
  readonly #ground: Mesh;
  readonly #grids: GridHelper[];
  #loader: GltfAssetLoader | null = null;
  #showcase: AssetShowcase | CreatureShowcase | null = null;
  #lastFrameMs: number | null = null;
  #renderer: WebGPURenderer | null = null;
  #status: ViewerStatus = 'loading';
  #error: string | null = null;
  #lod = 0;
  #showPlaceholders = false;
  #frame = 0;
  readonly #listeners = new Set<() => void>();

  constructor(options: ViewerOptions) {
    this.options = options;
    this.slots = resolveSlots(options.target);
    this.creature = this.slots.length === 0 ? resolveCreature(options.target) : null;
    this.root.camera.near = NEAR_MM;
    this.root.camera.updateProjectionMatrix();
    this.#lighting = new LightingRig(
      { shadowMapSize: 2_048, shadowEveryNthFrame: 1 },
      { target: [0, 0, 0], sunOffset: [70, 160, 90], shadowHalfExtentMm: 45 },
    );
    const groundMaterial = new MeshStandardNodeMaterial({
      color: new Color(options.blueGround ? BLUE_GROUND : GROUND_COLOR),
      roughness: 1,
      metalness: 0,
    });
    this.#ground = new Mesh(new CircleGeometry(GROUND_RADIUS_MM, 64), groundMaterial);
    this.#ground.rotation.x = -Math.PI / 2;
    this.#ground.receiveShadow = true;
    const fine = new GridHelper(FINE_GRID_MM, FINE_GRID_MM, 0x6f5f4a, 0x8f7e66);
    const coarse = new GridHelper(COARSE_GRID_MM, COARSE_GRID_MM / 10, 0x5a4b39, 0x5a4b39);
    fine.position.y = GRID_LIFT_MM;
    coarse.position.y = GRID_LIFT_MM * 2;
    this.#grids = [fine, coarse];
    if (options.blueGround) for (const grid of this.#grids) grid.visible = false;
    this.root.add(this.#lighting.object, this.#ground, fine, coarse);
    this.cameraRig = new GardenCameraRig(LIMITS, () => 0, this.#pose(options.camera, 12));
  }

  get status(): ViewerStatus {
    return this.#status;
  }

  get error(): string | null {
    return this.#error;
  }

  get backend(): RenderBackend | null {
    return this.#renderer ? RendererFactory.backendOf(this.#renderer) : null;
  }

  get lod(): number {
    return this.#lod;
  }

  get showPlaceholders(): boolean {
    return this.#showPlaceholders;
  }

  /** The rigged model's motion; null when the viewer shows props. */
  get clip(): ShowcaseClip | null {
    return this.#showcase instanceof CreatureShowcase ? this.#showcase.clip : null;
  }

  /** Every slot's status, size and triangles; empty until the manifest arrived. */
  states(): readonly ShowcaseSlotState[] {
    return this.#showcase?.states() ?? [];
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  loadManifest(): Promise<RuntimeManifest> {
    return new HttpAssetSource(`${import.meta.env.BASE_URL}assets/`).manifest();
  }

  createRenderer(canvas: HTMLCanvasElement): Promise<WebGPURenderer> {
    return this.factory.create({
      canvas,
      backend: this.options.backend,
      antialias: true,
      trackTimestamp: false,
    });
  }

  attach(renderer: WebGPURenderer, manifest: RuntimeManifest): void {
    this.factory.configure(renderer);
    this.#renderer = renderer;
    const loader = new GltfAssetLoader(
      manifest,
      new HttpAssetSource(`${import.meta.env.BASE_URL}assets/`),
      this.#placeholders,
    );
    const creature = this.creature;
    const showcase = creature
      ? new CreatureShowcase(loader, creature, () => this.#placeholders.creature())
      : new AssetShowcase(loader, this.slots, (id) => loader.placeholderOf(id));
    for (const id of creature ? [creature] : this.slots.map((slot) => slot.id)) {
      loader.onChange(id, () => this.#changed());
    }
    this.#loader = loader;
    this.#showcase = showcase;
    this.root.add(showcase.object);
    this.cameraRig.setPose(this.#pose(this.options.camera, showcase.width));
    this.#status = 'running';
    this.#changed();
  }

  failed(error: unknown): void {
    this.#status = 'failed';
    this.#error = error instanceof Error ? error.message : String(error);
    this.#changed();
  }

  resize(width: number, height: number): void {
    this.root.resize(width, height);
  }

  readonly setLod = (level: number): void => {
    this.#lod = Math.min(LOD_LEVELS - 1, Math.max(0, level));
    if (this.#showcase instanceof AssetShowcase) {
      this.#showcase.setLod(this.#lod);
    }
    this.#changed();
  };

  readonly setClip = (clip: ShowcaseClip): void => {
    if (this.#showcase instanceof CreatureShowcase) {
      this.#showcase.setClip(clip);
      this.#changed();
    }
  };

  readonly setShowPlaceholders = (show: boolean): void => {
    this.#showPlaceholders = show;
    this.#showcase?.setShowPlaceholders(show);
    this.#changed();
  };

  /** Aims the camera close at one slot (the panel's „közelről” button). */
  readonly focus = (index: number): void => {
    const showcase = this.#showcase;
    const state = showcase?.states()[index];
    if (!showcase || !state) return;
    const [targetX, targetZ] = showcase.slotCenter(index);
    const extent = Math.max(...state.size);
    this.cameraRig.setPose({
      targetX,
      targetZ,
      yaw: 0.25,
      pitch: 0.5,
      distance: Math.max(LIMITS.minDistanceMm * 2, extent * FOCUS_FRAMING),
    });
  };

  readonly setCamera = (camera: ViewerCamera): void => {
    this.cameraRig.setPose(this.#pose(camera, this.#showcase?.width ?? 12));
  };

  frame(nowMs: number = performance.now()): void {
    const renderer = this.#renderer;
    if (!renderer) return;
    const dt = this.#lastFrameMs === null ? 0 : Math.min(0.1, (nowMs - this.#lastFrameMs) / 1000);
    this.#lastFrameMs = nowMs;
    if (this.#showcase instanceof CreatureShowcase) {
      this.#showcase.update(dt);
    }
    this.cameraRig.apply(this.root.camera);
    this.#lighting.update(this.#frame);
    renderer.render(this.root.scene, this.root.camera);
    this.#frame++;
    if (this.#frame % PRESENTER_EVERY_NTH_FRAME === 0) {
      this.#changed();
    }
  }

  dispose(): void {
    this.#showcase?.dispose();
    this.#loader?.dispose();
    this.#placeholders.dispose();
    this.#ground.geometry.dispose();
    (this.#ground.material as MeshStandardNodeMaterial).dispose();
    for (const grid of this.#grids) grid.dispose();
    this.#renderer?.dispose();
  }

  /** Looks a little left of the row's middle, so the row clears the panel on the left. */
  #pose(camera: ViewerCamera, rowWidth: number): GardenCameraPose {
    const targetX = -rowWidth * PANEL_SHIFT;
    return camera === 'game'
      ? { targetX, targetZ: 0, yaw: 0.25, pitch: 0.5, distance: GAME_DISTANCE_MM }
      : {
          targetX,
          targetZ: 0,
          yaw: 0.25,
          pitch: 0.62,
          distance: Math.max(14, rowWidth * (this.creature ? CREATURE_FRAMING : PROP_FRAMING)),
        };
  }

  #changed(): void {
    for (const listener of this.#listeners) listener();
  }
}
