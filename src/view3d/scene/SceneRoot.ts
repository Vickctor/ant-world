import { type Color, type Object3D, PerspectiveCamera, Scene } from '../gfx/three';

/**
 * The 3D scene and its one camera. Views add their objects here; the host only renders.
 * The camera's pose belongs to the active camera rig (`ViewSwitcher`); this class only keeps
 * its aspect ratio in step with the canvas.
 */
export class SceneRoot {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(35, 16 / 9, 5, 8_000);
  #viewportHeight = 1;

  constructor(background: Color) {
    this.scene.background = background;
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
    this.camera.aspect = width / this.#viewportHeight;
    this.camera.updateProjectionMatrix();
  }
}
