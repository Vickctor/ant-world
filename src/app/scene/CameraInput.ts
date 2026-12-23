import type { CameraRig } from '@view3d/scene/CameraRig';
import { CameraKeys } from './CameraKeys';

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
 * A tool that takes a left drag instead of the camera (the dig tool, M3-01): `begin` says
 * whether it takes this press; then it gets the moves and the release.
 */
export interface DragTool {
  begin(ndcX: number, ndcY: number): boolean;
  move(ndcX: number, ndcY: number): void;
  end(ndcX: number, ndcY: number): void;
}

/** Several drag tools as one: the first that takes the press gets the drag. */
export function firstTool(...tools: readonly DragTool[]): DragTool {
  let active: DragTool | null = null;
  return {
    begin(ndcX, ndcY) {
      active = tools.find((tool) => tool.begin(ndcX, ndcY)) ?? null;
      return active !== null;
    },
    move: (ndcX, ndcY) => active?.move(ndcX, ndcY),
    end(ndcX, ndcY) {
      active?.end(ndcX, ndcY);
      active = null;
    },
  };
}

/**
 * Mouse control of the camera, shared by the game, the measurement scene and the asset
 * viewer: wheel zooms, left drag pans, right drag (or Shift + left drag) turns; a left click
 * without dragging is a tap (the spike's dig tool, picking from M1-03); WASD and the arrows
 * slide it (M7-02d). A drag tool, while it
 * takes a press, gets the left drag instead (M3-01).
 */
export class CameraInput {
  readonly #canvas: HTMLCanvasElement;
  readonly #target: CameraTarget;
  readonly #onTap: TapHandler | null;
  readonly #tool: DragTool | null;
  readonly #keys: CameraKeys;
  #pointer: number | null = null;
  #toolDrag = false;
  #turning = false;
  #lastX = 0;
  #lastY = 0;
  #travel = 0;
  #shift = false;

  constructor(
    canvas: HTMLCanvasElement,
    target: CameraTarget,
    onTap: TapHandler | null = null,
    tool: DragTool | null = null,
  ) {
    this.#canvas = canvas;
    this.#target = target;
    this.#onTap = onTap;
    this.#tool = tool;
    this.#keys = new CameraKeys(target);
    canvas.addEventListener('wheel', this.#onWheel, { passive: false });
    canvas.addEventListener('pointerdown', this.#onDown);
    canvas.addEventListener('pointermove', this.#onMove);
    canvas.addEventListener('pointerup', this.#onUp);
    canvas.addEventListener('pointercancel', this.#onUp);
    canvas.addEventListener('contextmenu', this.#onContextMenu);
  }

  dispose(): void {
    this.#keys.dispose();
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
    // The mouse is lent to the player's ant: its buttons are her jaws and antennae (M9-08).
    if (document.pointerLockElement) return;
    if (this.#pointer !== null || (event.button !== 0 && event.button !== 2)) {
      return;
    }
    this.#pointer = event.pointerId;
    const [x, y] = this.#ndc(event);
    this.#toolDrag = event.button === 0 && !event.shiftKey && (this.#tool?.begin(x, y) ?? false);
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
    if (this.#toolDrag) {
      const [x, y] = this.#ndc(event);
      this.#tool?.move(x, y);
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
    const [x, y] = this.#ndc(event);
    if (this.#toolDrag) {
      this.#toolDrag = false;
      this.#tool?.end(x, y);
      return;
    }
    if (this.#onTap && this.#travel < TAP_SLOP_PX) this.#onTap(x, y, this.#shift);
  };

  /** The pointer in normalised device coordinates (−1…1, y up). */
  #ndc(event: PointerEvent): [number, number] {
    const rect = this.#canvas.getBoundingClientRect();
    return [
      ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
      1 - ((event.clientY - rect.top) / Math.max(1, rect.height)) * 2,
    ];
  }

  readonly #onContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
  };
}
