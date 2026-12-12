import { type Color, type Object3D, PerspectiveCamera, Scene } from '../gfx/three';

const FIELD_OF_VIEW_DEG = 30;
const FRAME_MARGIN = 1.15;

/**
 * The 3D scene and its camera. Views add their objects here; the host (plain loop or React
 * Three Fiber) only renders. The camera looks at the farm from the front and keeps the whole
 * farm in view at any aspect ratio; the player camera rig (M1-01) will take over from this.
 */
export class SceneRoot {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(FIELD_OF_VIEW_DEG, 1, 10, 4_000);
  readonly #focusWidth: number;
  readonly #focusHeight: number;
  readonly #focusY: number;

  constructor(background: Color, focus: { widthMm: number; heightMm: number }) {
    this.scene.background = background;
    this.#focusWidth = focus.widthMm * FRAME_MARGIN;
    this.#focusHeight = focus.heightMm * FRAME_MARGIN;
    this.#focusY = focus.heightMm / 2;
    this.resize(16, 9);
  }

  add(...objects: Object3D[]): void {
    this.scene.add(...objects);
  }

  resize(width: number, height: number): void {
    const aspect = width / Math.max(1, height);
    const halfFov = (FIELD_OF_VIEW_DEG * Math.PI) / 360;
    const visibleHeight = Math.max(this.#focusHeight, this.#focusWidth / aspect);
    const distance = visibleHeight / 2 / Math.tan(halfFov);
    this.camera.aspect = aspect;
    this.camera.position.set(0, this.#focusY, distance);
    this.camera.lookAt(0, this.#focusY, 0);
    this.camera.updateProjectionMatrix();
  }
}
