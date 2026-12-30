import { FrameLog } from '@application/loop/FrameLog';
import { PerfGovernor, type PictureEase } from '@application/loop/PerfGovernor';
import type { QualityTier } from '@application/ports/SettingsStore';
import { nextDrawing } from '@view3d/gfx/nextDrawing';
import { NullPostPipeline, type PostPipeline } from '@view3d/gfx/PostPipeline';
import {
  filmed,
  pixelRatioFor,
  plainerEffects,
  RENDER_QUALITY,
  sharperOnTouch,
} from '@view3d/gfx/QualityTier';
import { RendererFactory } from '@view3d/gfx/RendererFactory';
import { type CinematicOptions, CinematicPipeline } from '@view3d/gfx/realistic/CinematicPipeline';
import { showHidden } from '@view3d/gfx/showHidden';
import type { WebGPURenderer } from '@view3d/gfx/three';
import type { GameScene } from './GameScene';
import { Lens } from './Lens';
import { frameNow, touchScreen } from './touchScreen';

/** What one drawing of the scene costs (MR-01), for the debug panel and the measurement. */
export interface FrameCost {
  readonly drawCalls: number;
  /** The shadow map's included, in the frames that redraw it. */
  readonly triangles: number;
  /** Every texture in the video memory, the render targets' included (MB). */
  readonly textureMb: number;
}

/** Prototype: pictures for comparing are drawn at the full quality, however slow. */
const HOLD = typeof location !== 'undefined' && new URLSearchParams(location.search).has('hold');
const BYTES_PER_MB = 1_048_576;

/**
 * Turns the scene into a picture (MR-01, apart from `GameView`): the renderer, the post
 * effects, and what a frame costs. With `repeat` the scene is drawn that many times in every
 * frame: once the frame rate breaks, the frame's time over `repeat` is the GPU cost of one
 * drawing (ADR-0014; the GPU's own timestamps overstate it on a lightly loaded GPU).
 *
 * On a slow machine it draws fewer pixels, then plainer effects (MR-07, `PerfGovernor`).
 */
export class GamePicture {
  /** How smoothly it was drawn lately, for a report of a problem. */
  readonly frames = new FrameLog();
  readonly #repeat: number;
  #renderer: WebGPURenderer | null = null;
  #scene: GameScene | null = null;
  #post: PostPipeline | null = null;
  /** The film look; null on the low tier, which has no post effects. */
  #film: CinematicPipeline | null = null;
  readonly #lens = new Lens();
  readonly #governor: PerfGovernor;
  readonly #onEase: (eased: boolean) => void;
  #tier: QualityTier = 'medium';
  #plainer = false;
  /** The canvas (CSS px), and the governor's share of the resolution. */
  #width = 1;
  #height = 1;
  #share = 1;
  /** The pixels under the console are left out (ADR-0151). */
  #cropped = false;
  /** The dearest drawing since `cost` was last read: the shadow is not redrawn in every one. */
  #drawCalls = 0;
  #triangles = 0;

  /**
   * `onEase`: told whether the picture is simpler than the player chose; `onStuck`: that it is
   * too slow even so.
   */
  constructor(repeat = 1, onEase: (eased: boolean) => void = () => {}, onStuck = () => {}) {
    this.#repeat = Math.max(1, repeat);
    this.#onEase = onEase;
    this.#governor = new PerfGovernor((ease) => this.#ease(ease), onStuck);
  }

  attach(renderer: WebGPURenderer, scene: GameScene, tier: QualityTier): void {
    this.#renderer = renderer;
    this.#scene = scene;
    this.#tier = tier;
    this.#show(RENDER_QUALITY[tier]);
  }

  /** The frame came `dt` s after the last one, as at the full pace; measuring draws slowly on purpose. */
  pace(dt: number): void {
    if (HOLD) {
      const share = (window as unknown as { hvShare?: number }).hvShare ?? 0.12;
      if (share !== this.#share) {
        this.#share = share;
        this.#refine();
      }
      return;
    }
    if (this.#repeat === 1) this.#governor.frame(dt * 1_000);
  }

  /** The same frame for the log, in its own time. */
  log(dt: number): void {
    const scene = this.#scene;
    if (scene) this.frames.note(scene.eye.open ? 'eye' : scene.view, dt * 1_000);
  }

  /** The canvas's size changed (CSS px): how finely it is drawn follows. */
  resize(width: number, height: number): void {
    this.#width = width;
    this.#height = height;
    this.#cropped = false;
    this.#refine();
  }

  #refine(): void {
    const quality = touchScreen() ? sharperOnTouch(this.#tier) : RENDER_QUALITY[this.#tier];
    const ratio = pixelRatioFor(quality, window.devicePixelRatio, this.#width, this.#height);
    this.#renderer?.setPixelRatio(ratio * this.#share);
  }

  #ease({ resolution, plainer }: PictureEase): void {
    this.#share = resolution;
    this.#refine();
    if (plainer !== this.#plainer) {
      this.#plainer = plainer;
      this.#show(plainer ? plainerEffects(this.#tier) : RENDER_QUALITY[this.#tier]);
    }
    this.#onEase(plainer || resolution < 1);
  }

  /** From now on the scene is drawn with these effects. */
  #show(effects: CinematicOptions): void {
    const root = this.#scene?.root;
    if (!this.#renderer || !root) return;
    this.#post?.dispose();
    this.#film = filmed(effects)
      ? new CinematicPipeline(this.#renderer, root.scene, root.camera, effects)
      : null;
    this.#post = this.#film ?? new NullPostPipeline();
  }

  /** Compiles both views' materials, whatever they hide now too, and draws the first frame. */
  async warmUp(): Promise<void> {
    const scene = this.#scene;
    const renderer = this.#renderer;
    if (!scene || !renderer) return;
    await scene.views.tour(async () => {
      const putBack = showHidden(scene.shown);
      try {
        if (this.#film) await this.#film.warmUp(renderer);
        else await renderer.compileAsync(scene.root.scene, scene.root.camera);
      } finally {
        putBack();
      }
    });
    // Disposed meanwhile: nothing is left to draw.
    if (this.#renderer) this.draw();
  }

  /** `sharp`: the player gives an order, so nothing may be blurred. */
  focus(dt: number, sharp: boolean): void {
    const scene = this.#scene;
    if (!scene || !this.#film) return;
    const { open, rig } = scene.eye;
    if (open) {
      this.#lens.update(dt, rig.focus.distance, false);
      if (rig.behindMm === 0) this.#film.lookFromEye(this.#lens.blur);
      else this.#film.look(rig.focus.distance, 0);
      return;
    }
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

  /**
   * Without the film look only what the console leaves free is drawn: it is opaque, and covers a
   * fifth of the canvas. An ant's eye sees all of it.
   */
  #crop(renderer: WebGPURenderer, eyeOpen: boolean): void {
    const cropped = !this.#film && !eyeOpen;
    if (cropped === this.#cropped) return;
    this.#cropped = cropped;
    const free = this.#height - frameNow(this.#height).bottomPx;
    renderer.setScissor(0, 0, this.#width, Math.max(1, free));
    renderer.setScissorTest(cropped);
  }

  #drawOnce(): void {
    const renderer = this.#renderer;
    const root = this.#scene?.root;
    if (!renderer || !root) return;
    this.#crop(renderer, this.#scene?.eye.open ?? false);
    const { render } = renderer.info;
    const calls = render.drawCalls;
    const triangles = render.triangles;
    this.#post?.render(renderer, root.scene, root.camera);
    this.#drawCalls = Math.max(this.#drawCalls, render.drawCalls - calls);
    this.#triangles = Math.max(this.#triangles, render.triangles - triangles);
  }

  /** The graphics API in use; null before the renderer is there. */
  get backend(): string | null {
    return this.#renderer ? RendererFactory.backendOf(this.#renderer) : null;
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
