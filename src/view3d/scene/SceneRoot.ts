import { type Color, type Object3D, PerspectiveCamera, Scene } from '../gfx/three';

/**
 * The share of the canvas's height the screen's bars leave free (ADR-0105), for a camera rig
 * that fits a whole thing into view: 1 without bars.
 */
export function freeShare(camera: PerspectiveCamera): number {
  const share = camera.userData.freeShare;
  return typeof share === 'number' && share > 0 ? share : 1;
}

/**
 * The 3D scene and its one camera. Views add their objects here; the host only renders.
 * The camera's pose belongs to the active camera rig (`ViewSwitcher`); this class only keeps
 * its aspect ratio in step with the canvas, and draws the camera's centre in the middle of the
 * part of the canvas that the screen's bars leave free (ADR-0105).
 */
export class SceneRoot {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(35, 16 / 9, 5, 8_000);
  #viewportHeight = 1;
  /** CSS pixels the bars cover at the canvas's top and bottom. */
  readonly #frame: { readonly topPx: number; readonly bottomPx: number };

  constructor(background: Color, frame = { topPx: 0, bottomPx: 0 }) {
    this.scene.background = background;
    this.#frame = frame;
  }

  /** Canvas height in CSS pixels: the camera rigs turn drags into world distances with it. */
  get viewportHeight(): number {
    return this.#viewportHeight;
  }

  add(...objects: Object3D[]): void {
    this.scene.add(...objects);
  }

  setBackground(color: Color): void {
    this.scene.background = color;
  }

  resize(width: number, height: number): void {
    this.#viewportHeight = Math.max(1, height);
    const w = Math.max(1, width);
    const h = this.#viewportHeight;
    this.camera.aspect = w / h;
    // The picture moves up by half of what the console covers more than the top bar does; the
    // projection carries the shift, so picking and on-screen marks follow it.
    const shift = (this.#frame.bottomPx - this.#frame.topPx) / 2;
    const free = h - this.#frame.topPx - this.#frame.bottomPx;
    if (shift !== 0 && free > 0) this.camera.setViewOffset(w, h, 0, shift, w, h);
    else this.camera.clearViewOffset();
    this.camera.userData.freeShare = free > 0 ? free / h : 1;
    this.camera.updateProjectionMatrix();
  }
}
