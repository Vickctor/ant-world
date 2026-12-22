import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { HttpAssetSource } from '@view3d/assets/HttpAssetSource';
import { nextDrawing } from '@view3d/gfx/nextDrawing';
import { type RenderBackend, RendererFactory } from '@view3d/gfx/RendererFactory';
import { CinematicPipeline } from '@view3d/gfx/realistic/CinematicPipeline';
import type { WebGPURenderer } from '@view3d/gfx/three';
import { pathPlace } from '@view3d/sample/AntPath';
import { SampleCameraRig } from '@view3d/sample/SampleCameraRig';
import { SampleScene } from '@view3d/sample/SampleScene';
import { SAMPLE_QUALITY } from '@view3d/sample/sampleQuality';
import { SAMPLE_POSES, type SampleOptions, type SampleView } from './sampleOptions';

export interface SampleViewModel {
  readonly status: 'loading' | 'running' | 'failed';
  readonly error: string | null;
  readonly view: SampleView;
  readonly backend: RenderBackend | null;
  readonly fps: number | null;
  readonly ants: number;
  /** Triangles drawn in the last frame, the shadow map's included. */
  readonly triangles: number;
  readonly drawCalls: number;
  readonly textureMb: number;
}

/** The walker the „hangya” view follows: one on the garden's trail. */
const FOLLOWED_ANT = 5;
const FPS_EVERY_MS = 500;
const MAX_STEP_S = 0.1;

/** The realistic sample (`/?sample=realistic`, ADR-0112): its scene, camera and frames. */
export class SampleSession implements ViewModelSource<SampleViewModel> {
  readonly options: SampleOptions;
  readonly cameraRig: SampleCameraRig;
  readonly #factory = new RendererFactory();
  readonly #listeners = new Set<() => void>();
  readonly #place = pathPlace();
  #model: SampleViewModel;
  #renderer: WebGPURenderer | null = null;
  #scene: SampleScene | null = null;
  #post: CinematicPipeline | null = null;
  #timeS: number;
  #lastMs: number | null = null;
  #frames = 0;
  #countedFromMs = 0;

  constructor(options: SampleOptions) {
    this.options = options;
    this.#timeS = options.freeze ?? 0;
    this.cameraRig = new SampleCameraRig(SAMPLE_POSES[options.view]);
    this.#model = {
      status: 'loading',
      error: null,
      view: options.view,
      backend: null,
      fps: null,
      ants: 0,
      triangles: 0,
      drawCalls: 0,
      textureMb: 0,
    };
  }

  /** What `CameraInput` needs to turn pixels into mm. */
  get root(): { readonly viewportHeight: number } {
    return this.#scene?.root ?? { viewportHeight: 1 };
  }

  get maxPixelRatio(): number {
    return SAMPLE_QUALITY[this.options.quality].maxPixelRatio;
  }

  readonly getSnapshot = (): SampleViewModel => this.#model;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  async start(canvas: HTMLCanvasElement): Promise<void> {
    const quality = SAMPLE_QUALITY[this.options.quality];
    const [renderer, scene] = await Promise.all([
      this.#factory.create({
        canvas,
        backend: this.options.backend,
        antialias: false,
        trackTimestamp: false,
      }),
      SampleScene.load(new HttpAssetSource(`${import.meta.env.BASE_URL}assets/`), quality),
    ]);
    scene.configure(renderer);
    this.#renderer = renderer;
    this.#scene = scene;
    this.#post = new CinematicPipeline(renderer, scene.root.scene, scene.root.camera, quality);
    this.#follow();
    this.cameraRig.settle();
    this.#set({
      status: 'running',
      backend: RendererFactory.backendOf(renderer),
      ants: scene.colony.ants,
    });
  }

  failed(error: unknown): void {
    this.#set({ status: 'failed', error: error instanceof Error ? error.message : String(error) });
  }

  resize(width: number, height: number, pixelRatio: number): void {
    this.#renderer?.setPixelRatio(Math.min(pixelRatio, this.maxPixelRatio));
    this.#renderer?.setSize(width, height, false);
    this.#scene?.root.resize(width, height);
  }

  readonly setView = (view: SampleView): void => {
    this.#set({ view });
    this.cameraRig.glideTo(SAMPLE_POSES[view]);
    this.#follow();
  };

  frame(nowMs: number = performance.now()): void {
    const [renderer, scene, post] = [this.#renderer, this.#scene, this.#post];
    if (!renderer || !scene || !post) return;
    const dt = Math.min(MAX_STEP_S, (nowMs - (this.#lastMs ?? nowMs)) / 1_000);
    this.#lastMs = nowMs;
    if (this.options.freeze === null) this.#timeS += dt;
    this.#follow();
    this.cameraRig.update(dt);
    this.cameraRig.apply(scene.root.camera);
    scene.update(this.#timeS);
    // A macro lens: the nearer the camera, the thinner the sharp layer.
    const distance = this.cameraRig.distance;
    post.look(distance, distance < 60 ? 2.6 : 1.5);
    for (let i = 0; i < this.options.repeat; i++) {
      if (i > 0) nextDrawing(renderer);
      post.render(renderer, scene.root.scene, scene.root.camera);
    }
    this.#count(nowMs);
  }

  dispose(): void {
    this.#post?.dispose();
    this.#scene?.dispose();
    this.#renderer?.dispose();
  }

  #follow(): void {
    if (this.#model.view !== 'ant' || !this.#scene) return;
    this.#scene.colony.walkerAt(FOLLOWED_ANT, this.#timeS, this.#place);
    this.cameraRig.follow(this.#place.position.addScaledVector(this.#place.normal, 0.8));
  }

  #count(nowMs: number): void {
    this.#frames++;
    const passed = nowMs - this.#countedFromMs;
    if (passed < FPS_EVERY_MS) return;
    this.#set({
      fps: Math.round((this.#frames * 1_000) / passed),
      triangles: (this.#renderer?.info.render.triangles ?? 0) / this.options.repeat,
      drawCalls: (this.#renderer?.info.render.drawCalls ?? 0) / this.options.repeat,
      textureMb: (this.#renderer?.info.memory.texturesSize ?? 0) / 1_048_576,
    });
    this.#frames = 0;
    this.#countedFromMs = nowMs;
  }

  #set(change: Partial<SampleViewModel>): void {
    this.#model = { ...this.#model, ...change };
    for (const listener of this.#listeners) listener();
  }
}
