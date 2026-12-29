import type { CameraRig } from '@view3d/scene/CameraRig';
import { CameraKeys } from './CameraKeys';
import { type Finger, PinchGesture } from './PinchGesture';

/** What the gestures steer: the active view's rig and the canvas height. */
export interface CameraTarget {
  readonly cameraRig: CameraRig;
  readonly root: { readonly viewportHeight: number };
}

const ORBIT_RAD_PER_PX = 0.006;
const WHEEL_PX_PER_STEP = 100;
/** A press that moves less than this (px) in all is a tap, not a drag. */
const TAP_SLOP_PX = 4;
/** A fingertip rolls more than a mouse (M8-16). */
const FINGER_SLOP_PX = 12;

/** A tap at normalised device coordinates; `alternate` when Shift was held, `finger` by touch. */
export type TapHandler = (ndcX: number, ndcY: number, alternate: boolean, finger: boolean) => void;

/**
 * A tool that takes a left drag instead of the camera (the dig tool, M3-01): `begin` says
 * whether it takes this press; then it gets the moves and the release, or `cancel` when
 * the press turns out to be the first finger of two (M8-16).
 */
export interface DragTool {
  begin(ndcX: number, ndcY: number): boolean;
  move(ndcX: number, ndcY: number): void;
  end(ndcX: number, ndcY: number): void;
  cancel(): void;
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
    cancel() {
      active?.cancel();
      active = null;
    },
  };
}

/**
 * Mouse control of the camera, shared by the game, the measurement scene and the asset
 * viewer: wheel zooms, left drag pans, right drag (or Shift + left drag) turns; a left click
 * without dragging is a tap (the spike's dig tool, picking from M1-03); WASD and the arrows
 * slide it (M7-02d). A drag tool, while it
 * takes a press, gets the left drag instead (M3-01). A finger is the left button; two of them are
 * a `PinchGesture` (M8-16).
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
  #slop = TAP_SLOP_PX;
  readonly #pinch = new PinchGesture();
  /** Where the first two fingers are, by pointer id. */
  readonly #fingers = new Map<number, { x: number; y: number }>();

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
    canvas.addEventListener('pointercancel', this.#onCancel);
    canvas.addEventListener('contextmenu', this.#onContextMenu);
  }

  dispose(): void {
    this.#keys.dispose();
    const canvas = this.#canvas;
    canvas.removeEventListener('wheel', this.#onWheel);
    canvas.removeEventListener('pointerdown', this.#onDown);
    canvas.removeEventListener('pointermove', this.#onMove);
    canvas.removeEventListener('pointerup', this.#onUp);
    canvas.removeEventListener('pointercancel', this.#onCancel);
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
    if (event.pointerType === 'touch' && this.#secondFinger(event)) return;
    if (this.#pointer !== null || (event.button !== 0 && event.button !== 2)) {
      return;
    }
    this.#pointer = event.pointerId;
    const [x, y] = this.#ndc(event);
    this.#toolDrag = event.button === 0 && !event.shiftKey && (this.#tool?.begin(x, y) ?? false);
    this.#turning = event.button === 2 || event.shiftKey;
    this.#shift = event.button === 0 && event.shiftKey;
    this.#travel = event.button === 0 ? 0 : Number.POSITIVE_INFINITY;
    this.#slop = event.pointerType === 'mouse' ? TAP_SLOP_PX : FINGER_SLOP_PX;
    this.#lastX = event.clientX;
    this.#lastY = event.clientY;
    this.#canvas.setPointerCapture(event.pointerId);
  };

  /** Notes a finger; whether it is not the first one, and so not a press of its own. */
  #secondFinger(event: PointerEvent): boolean {
    // The mouse, or a pen, has the view: the hand resting beside it does not count.
    if (this.#pointer !== null && !this.#fingers.has(this.#pointer)) return true;
    if (this.#fingers.size >= 2) return true;
    this.#fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const [a, b] = this.#pair();
    if (!a || !b) return false;
    const drawing = this.#toolDrag;
    if (drawing) this.#tool?.cancel();
    this.#toolDrag = false;
    this.#travel = Number.POSITIVE_INFINITY;
    this.#canvas.setPointerCapture(event.pointerId);
    this.#pinch.begin(a, b, drawing);
    return true;
  }

  #pair(): Finger[] {
    return [...this.#fingers.values()];
  }

  /** A finger of two moved; false where there is only one. */
  #pinched(event: PointerEvent): boolean {
    const finger = this.#fingers.get(event.pointerId);
    if (!finger) return false;
    finger.x = event.clientX;
    finger.y = event.clientY;
    const [a, b] = this.#pair();
    if (!a || !b) return false;
    this.#pinch.move(a, b, this.#target.cameraRig, this.#target.root.viewportHeight);
    return true;
  }

  /** A finger of two is lifted: the other one goes on sliding the view from where it is. */
  #lifted(event: PointerEvent): boolean {
    if (!this.#fingers.delete(event.pointerId)) return false;
    const [rest] = this.#fingers;
    if (!rest) return false;
    const [id, { x, y }] = rest;
    this.#pointer = id;
    this.#lastX = x;
    this.#lastY = y;
    return true;
  }

  readonly #onMove = (event: PointerEvent): void => {
    if (this.#pinched(event)) return;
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
    if (this.#travel < this.#slop) {
      return;
    }
    const rig = this.#target.cameraRig;
    if (this.#turning) {
      rig.orbit(-dx * ORBIT_RAD_PER_PX, dy * ORBIT_RAD_PER_PX);
    } else {
      rig.pan(dx, dy, this.#target.root.viewportHeight);
    }
  };

  /** The browser took the press away: nothing is placed or picked. */
  readonly #onCancel = (event: PointerEvent): void => {
    if (event.pointerId === this.#pointer) {
      if (this.#toolDrag) this.#tool?.cancel();
      this.#toolDrag = false;
      this.#travel = Number.POSITIVE_INFINITY;
    }
    this.#onUp(event);
  };

  readonly #onUp = (event: PointerEvent): void => {
    if (this.#lifted(event)) return;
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
    if (!this.#onTap || this.#travel >= this.#slop) return;
    this.#onTap(x, y, this.#shift, event.pointerType === 'touch');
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
