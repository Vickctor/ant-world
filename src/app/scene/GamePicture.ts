import { nextDrawing } from '@view3d/gfx/nextDrawing';
import { NullPostPipeline, type PostPipeline } from '@view3d/gfx/PostPipeline';
import type { RenderQuality } from '@view3d/gfx/QualityTier';
import { CinematicPipeline } from '@view3d/gfx/realistic/CinematicPipeline';
import type { WebGPURenderer } from '@view3d/gfx/three';
import type { GameScene } from './GameScene';
import { Lens } from './Lens';

/** What one drawing of the scene costs (MR-01), for the debug panel and the measurement. */
export interface FrameCost {
  readonly drawCalls: number;
  /** The shadow map's included, in the frames that redraw it. */
  readonly triangles: number;
  /** Every texture in the video memory, the render targets' included (MB). */
  readonly textureMb: number;
}

const BYTES_PER_MB = 1_048_576;

/**
 * Turns the scene into a picture (MR-01, apart from `GameView`): the renderer, the post
 * effects, and what a frame costs. With `repeat` the scene is drawn that many times in every
 * frame: once the frame rate breaks, the frame's time over `repeat` is the GPU cost of one
 * drawing (ADR-0014; the GPU's own timestamps overstate it on a lightly loaded GPU).
 */
export class GamePicture {
  readonly #repeat: number;
  #renderer: WebGPURenderer | null = null;
  #scene: GameScene | null = null;
  #post: PostPipeline | null = null;
  /** The film look; null on the low tier, which has no post effects. */
  #film: CinematicPipeline | null = null;
  readonly #lens = new Lens();
  /** The dearest drawing since `cost` was last read: the shadow is not redrawn in every one. */
  #drawCalls = 0;
  #triangles = 0;

  constructor(repeat = 1) {
    this.#repeat = Math.max(1, repeat);
  }

  attach(renderer: WebGPURenderer, scene: GameScene, quality: RenderQuality): void {
    this.#renderer = renderer;
    this.#scene = scene;
    if (quality.occlusion > 0 || quality.depthOfField || quality.bloom) {
      const { root } = scene;
      this.#film = new CinematicPipeline(renderer, root.scene, root.camera, quality);
    }
    this.#post = this.#film ?? new NullPostPipeline();
  }

  /** Compiles the visible view's materials and draws the first frame. */
  async warmUp(): Promise<void> {
    const root = this.#scene?.root;
    if (!root) return;
    if (this.#film && this.#renderer) this.#film.warmUp(this.#renderer);
    else await this.#renderer?.compileAsync(root.scene, root.camera);
    this.draw();
  }

  /** `sharp`: the player gives an order, so nothing may be blurred. */
  focus(dt: number, sharp: boolean): void {
    const scene = this.#scene;
    if (!scene || !this.#film) return;
    const { distance } = scene.focused;
    this.#lens.update(dt, distance, sharp || scene.view !== 'garden' || scene.views.switching);
    this.#film.look(distance, this.#lens.blur);
  }

  draw(): void {
    for (let i = 1; i < this.#repeat; i++) {
      this.#drawOnce();
      this.#scene?.redrawShadow();
      if (this.#renderer) nextDrawing(this.#renderer);
    }
    this.#drawOnce();
  }

  #drawOnce(): void {
    const renderer = this.#renderer;
    const root = this.#scene?.root;
    if (!renderer || !root) return;
    const { render } = renderer.info;
    const calls = render.drawCalls;
    const triangles = render.triangles;
    this.#post?.render(renderer, root.scene, root.camera);
    this.#drawCalls = Math.max(this.#drawCalls, render.drawCalls - calls);
    this.#triangles = Math.max(this.#triangles, render.triangles - triangles);
  }

  /** The dearest drawing since the last call. */
  readonly cost = (): FrameCost => {
    const cost = {
      drawCalls: this.#drawCalls,
      triangles: Math.round(this.#triangles),
      textureMb: (this.#renderer?.info.memory.texturesSize ?? 0) / BYTES_PER_MB,
    };
    this.#drawCalls = 0;
    this.#triangles = 0;
    return cost;
  };

  dispose(): void {
    this.#post?.dispose();
    this.#renderer?.dispose();
    this.#renderer = null;
    this.#scene = null;
  }
}
