import { type CameraRig, ZOOM_PER_STEP } from '@view3d/scene/CameraRig';

/** A finger on the canvas (CSS px). */
export interface Finger {
  readonly x: number;
  readonly y: number;
}

/** What two fingers do: not told apart yet, spread or turned, or dragged side by side. */
type Meaning = 'open' | 'pinch' | 'tilt';

/** The fingers move this far (px) before they mean anything. */
const SLOP_PX = 12;
/** A pinch slides the view only once its middle went this far (px): hands are not steady. */
const SLIDE_SLOP_PX = 28;
const ORBIT_RAD_PER_PX = 0.006;

/**
 * Two fingers on the scene (M8-16): spreading them zooms, turning them turns the view, and moving
 * them on slides it, as on a map; dragged side by side they turn and tilt the camera, as the right
 * mouse button does. The first movement decides which, so a zoom does not tilt. With a drawing
 * tool in hand (`mapOnly`) side by side slides too: one finger draws then, and cannot.
 */
export class PinchGesture {
  #meaning: Meaning = 'open';
  #sliding = false;
  #startX = 0;
  #startY = 0;
  #startSpan = 1;
  #startAngle = 0;
  #x = 0;
  #y = 0;
  #span = 1;
  #angle = 0;

  begin(a: Finger, b: Finger, mapOnly: boolean): void {
    this.#meaning = mapOnly ? 'pinch' : 'open';
    this.#sliding = mapOnly;
    this.#read(a, b);
    this.#startX = this.#x;
    this.#startY = this.#y;
    this.#startSpan = this.#span;
    this.#startAngle = this.#angle;
  }

  /** One of the fingers moved. */
  move(a: Finger, b: Finger, rig: CameraRig, viewportHeight: number): void {
    if (this.#meaning === 'open') {
      this.#meaning = this.#decide(a, b);
      // What it took to decide is not made up for at once: the view would jump.
      if (this.#meaning !== 'open') this.#read(a, b);
      return;
    }
    const { x, y, span, angle } = this.#last();
    this.#read(a, b);
    const dx = this.#x - x;
    const dy = this.#y - y;
    if (this.#meaning === 'tilt') {
      rig.orbit(-dx * ORBIT_RAD_PER_PX, dy * ORBIT_RAD_PER_PX);
      return;
    }
    if (this.#span !== span) rig.zoom(Math.log(this.#span / span) / Math.log(ZOOM_PER_STEP));
    const turned = shortTurn(this.#angle - angle);
    if (turned !== 0) rig.orbit(turned, 0);
    if (this.#slides()) rig.pan(dx, dy, viewportHeight);
  }

  /** Whether the middle has gone far enough to slide the view with it. */
  #slides(): boolean {
    this.#sliding ||= Math.hypot(this.#x - this.#startX, this.#y - this.#startY) > SLIDE_SLOP_PX;
    return this.#sliding;
  }

  #decide(a: Finger, b: Finger): Meaning {
    const middle = Math.hypot((a.x + b.x) / 2 - this.#startX, (a.y + b.y) / 2 - this.#startY);
    const span = spanOf(a, b);
    const spread = Math.abs(span - this.#startSpan);
    const turned = Math.abs(shortTurn(angleOf(a, b) - this.#startAngle)) * (span / 2);
    if (Math.max(middle, spread, turned) < SLOP_PX) return 'open';
    return middle > Math.max(spread, turned) ? 'tilt' : 'pinch';
  }

  #last() {
    return { x: this.#x, y: this.#y, span: this.#span, angle: this.#angle };
  }

  #read(a: Finger, b: Finger): void {
    this.#x = (a.x + b.x) / 2;
    this.#y = (a.y + b.y) / 2;
    this.#span = spanOf(a, b);
    this.#angle = angleOf(a, b);
  }
}

function spanOf(a: Finger, b: Finger): number {
  return Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
}

/** Clockwise on the screen, where y grows downwards. */
function angleOf(a: Finger, b: Finger): number {
  return Math.atan2(b.y - a.y, b.x - a.x);
}

/** The same turn the short way round, −π … π. */
function shortTurn(radians: number): number {
  return Math.atan2(Math.sin(radians), Math.cos(radians));
}
