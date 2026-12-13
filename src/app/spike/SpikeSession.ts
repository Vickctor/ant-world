import { PresenterScheduler } from '@application/presenters/PresenterScheduler';
import { GpuTimer } from '@view3d/gfx/GpuTimer';
import { NullPostPipeline, type PostPipeline } from '@view3d/gfx/PostPipeline';
import { RendererFactory } from '@view3d/gfx/RendererFactory';
import type { WebGPURenderer } from '@view3d/gfx/three';
import { SpikeMeter } from './SpikeMeter';
import { SpikeScene } from './SpikeScene';
import { SpikeStatsPresenter } from './SpikeStatsPresenter';
import type { GardenSpikeOptions } from './spikeOptions';

/**
 * One run of the render measurement: the scene, the renderer settings, the meter and the
 * panel's presenter. The host creates the renderer through `factory`, attaches it, and calls
 * `frame` once per animation frame.
 */
export class SpikeSession {
  readonly options: GardenSpikeOptions;
  readonly factory = new RendererFactory();
  readonly scene: SpikeScene;
  readonly meter = new SpikeMeter();
  readonly stats: SpikeStatsPresenter;
  readonly #presenters = new PresenterScheduler();
  readonly #post: PostPipeline = new NullPostPipeline();
  #renderer: WebGPURenderer | null = null;
  #gpu: GpuTimer | null = null;
  #lastFrameMs = -1;

  constructor(options: GardenSpikeOptions) {
    this.options = options;
    this.scene = new SpikeScene(options);
    this.stats = new SpikeStatsPresenter(this.meter, options, this.scene);
    this.#presenters.add(this.stats);
  }

  get ready(): boolean {
    return this.#renderer !== null && this.meter.frames > 0;
  }

  /** Creates the renderer with the requested backend. */
  createRenderer(canvas: HTMLCanvasElement): Promise<WebGPURenderer> {
    return this.factory.create({
      canvas,
      backend: this.options.backend,
      antialias: true,
      trackTimestamp: true,
    });
  }

  attach(renderer: WebGPURenderer): void {
    this.factory.configure(renderer);
    renderer.setPixelRatio(1);
    this.#renderer = renderer;
    this.#gpu = new GpuTimer(renderer, this.meter.recordGpu);
    this.stats.running(RendererFactory.backendOf(renderer));
  }

  resize(width: number, height: number): void {
    this.scene.resize(width, height);
  }

  /** Garden ↔ nest slice; the panel shows the new view at once. */
  readonly toggleView = (): void => {
    this.scene.toggleView();
    this.#presenters.refreshNow();
  };

  /** One frame: update, render through the post pipeline, measure. */
  frame(nowMs: number): void {
    const renderer = this.#renderer;
    if (!renderer) {
      return;
    }
    this.meter.begin(nowMs);
    const dt = this.#lastFrameMs < 0 ? 0 : (nowMs - this.#lastFrameMs) / 1_000;
    this.#lastFrameMs = nowMs;
    this.scene.update(dt);
    for (let i = 0; i < this.options.repeat; i++) {
      this.#post.render(renderer, this.scene.root.scene, this.scene.root.camera);
    }
    this.meter.end(
      performance.now(),
      renderer.info.render.drawCalls,
      renderer.info.render.triangles,
    );
    this.#gpu?.afterFrame();
    this.#presenters.onFrame(nowMs);
  }

  resetStats(): void {
    this.meter.reset(performance.now());
    this.#presenters.refreshNow();
  }

  dispose(): void {
    this.#post.dispose();
    this.scene.dispose();
    this.#renderer?.dispose();
    this.#renderer = null;
  }
}
