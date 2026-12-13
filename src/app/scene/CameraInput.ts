import type { CameraRig } from '@view3d/scene/CameraRig';

/** What the gestures steer: the active view's rig and the canvas height. */
export interface CameraTarget {
  readonly cameraRig: CameraRig;
  readonly root: { readonly viewportHeight: number };
}

const ORBIT_RAD_PER_PX = 0.006;
const WHEEL_PX_PER_STEP = 100;
/** A press that moves less than this (px) in all is a tap, not a drag. */
const TAP_SLOP_PX = 4;

/** A tap at normalised device coordinates; `alternate` when Shift was held. */
export type TapHandler = (ndcX: number, ndcY: number, alternate: boolean) => void;

/**
 * Mouse control of the camera, shared by the game, the measurement scene and the asset
 * viewer: wheel zooms, left drag pans, right drag (or Shift + left drag) turns; a left click
 * without dragging is a tap (the spike's dig tool, picking from M1-03).
 */
export class CameraInput {
  readonly #canvas: HTMLCanvasElement;
  readonly #target: CameraTarget;
  readonly #onTap: TapHandler | null;
  #pointer: number | null = null;
  #turning = false;
  #lastX = 0;
  #lastY = 0;
  #travel = 0;
  #shift = false;

  constructor(canvas: HTMLCanvasElement, target: CameraTarget, onTap: TapHandler | null = null) {
    this.#canvas = canvas;
    this.#target = target;
    this.#onTap = onTap;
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
    this.#shift = event.button === 0 && event.shiftKey;
    this.#travel = event.button === 0 ? 0 : Number.POSITIVE_INFINITY;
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
    this.#travel += Math.abs(dx) + Math.abs(dy);
    if (this.#travel < TAP_SLOP_PX) {
      return;
    }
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
    if (this.#onTap && this.#travel < TAP_SLOP_PX) {
      const rect = this.#canvas.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const y = 1 - ((event.clientY - rect.top) / Math.max(1, rect.height)) * 2;
      this.#onTap(x, y, this.#shift);
    }
  };

  readonly #onContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
  };
}
