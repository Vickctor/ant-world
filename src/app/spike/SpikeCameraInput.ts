import type { CameraRig } from '@view3d/scene/CameraRig';

/** What the gestures steer: the active view's rig and the canvas height. */
export interface CameraTarget {
  readonly cameraRig: CameraRig;
  readonly root: { readonly viewportHeight: number };
}

const ORBIT_RAD_PER_PX = 0.006;
const WHEEL_PX_PER_STEP = 100;

/**
 * Mouse control of the measurement scene's camera: wheel zooms, left drag pans, right drag
 * (or Shift + left drag) turns. The game's own input layer (M1-01) will replace this.
 */
export class SpikeCameraInput {
  readonly #canvas: HTMLCanvasElement;
  readonly #target: CameraTarget;
  #pointer: number | null = null;
  #turning = false;
  #lastX = 0;
  #lastY = 0;

  constructor(canvas: HTMLCanvasElement, target: CameraTarget) {
    this.#canvas = canvas;
    this.#target = target;
    canvas.addEventListener('wheel', this.#onWheel, { passive: false });
    canvas.addEventListener('pointerdown', this.#onDown);
    canvas.addEventListener('pointermove', this.#onMove);
    canvas.addEventListener('pointerup', this.#onUp);
    canvas.addEventListener('pointercancel', this.#onUp);
    canvas.addEventListener('contextmenu', this.#onContextMenu);
  }

  dispose(): void {
    const canvas = this.#canvas;
    canvas.removeEventListener('wheel', this.#onWheel);
    canvas.removeEventListener('pointerdown', this.#onDown);
    canvas.removeEventListener('pointermove', this.#onMove);
    canvas.removeEventListener('pointerup', this.#onUp);
    canvas.removeEventListener('pointercancel', this.#onUp);
    canvas.removeEventListener('contextmenu', this.#onContextMenu);
  }

  readonly #onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    const pixels = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * 16 : event.deltaY;
    this.#target.cameraRig.zoom(-pixels / WHEEL_PX_PER_STEP);
  };

  readonly #onDown = (event: PointerEvent): void => {
    if (this.#pointer !== null || (event.button !== 0 && event.button !== 2)) {
      return;
    }
    this.#pointer = event.pointerId;
    this.#turning = event.button === 2 || event.shiftKey;
    this.#lastX = event.clientX;
    this.#lastY = event.clientY;
    this.#canvas.setPointerCapture(event.pointerId);
  };

  readonly #onMove = (event: PointerEvent): void => {
    if (event.pointerId !== this.#pointer) {
      return;
    }
    const dx = event.clientX - this.#lastX;
    const dy = event.clientY - this.#lastY;
    this.#lastX = event.clientX;
    this.#lastY = event.clientY;
    const rig = this.#target.cameraRig;
    if (this.#turning) {
      rig.orbit(-dx * ORBIT_RAD_PER_PX, dy * ORBIT_RAD_PER_PX);
    } else {
      rig.pan(dx, dy, this.#target.root.viewportHeight);
    }
  };

  readonly #onUp = (event: PointerEvent): void => {
    if (event.pointerId !== this.#pointer) {
      return;
    }
    this.#pointer = null;
    if (this.#canvas.hasPointerCapture(event.pointerId)) {
      this.#canvas.releasePointerCapture(event.pointerId);
    }
  };

  readonly #onContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
  };
}
