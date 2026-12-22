import type { CameraTarget } from './CameraInput';

/**
 * The share of the canvas's height the view slides per second while a key is held: the same pace
 * on screen however far out the camera is.
 */
const SCREENS_PER_SECOND = 0.8;
/** A frame longer than this (s) counts as this long: a stalled tab does not fling the camera. */
const MAX_FRAME_S = 0.1;

/** The keys that slide the view, and which way: x to the right, y forward. */
const DIRECTIONS: Readonly<Record<string, readonly [number, number]>> = {
  KeyW: [0, 1],
  ArrowUp: [0, 1],
  KeyS: [0, -1],
  ArrowDown: [0, -1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

/** What takes the keys itself: a text field, a list, a slider. */
function typing(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
}

/**
 * WASD and the arrow keys slide the camera (M7-02d), as a left drag would: forward is away from
 * the camera, on the screen's up. Held keys add up; a key held while typing in a field, or with
 * a modifier, is left alone. It runs its own frames, only while a key is held.
 */
export class CameraKeys {
  readonly #target: CameraTarget;
  readonly #held = new Set<string>();
  #lastMs = -1;
  #frame = 0;

  constructor(target: CameraTarget) {
    this.#target = target;
    window.addEventListener('keydown', this.#onDown);
    window.addEventListener('keyup', this.#onUp);
    window.addEventListener('blur', this.#onBlur);
  }

  dispose(): void {
    window.removeEventListener('keydown', this.#onDown);
    window.removeEventListener('keyup', this.#onUp);
    window.removeEventListener('blur', this.#onBlur);
    cancelAnimationFrame(this.#frame);
  }

  /** Each frame while a key is held: slides the camera for the time since the last one. */
  readonly #slide = (nowMs: number): void => {
    const dt = this.#lastMs < 0 ? 0 : Math.min(MAX_FRAME_S, (nowMs - this.#lastMs) / 1_000);
    this.#lastMs = nowMs;
    if (this.#held.size === 0) {
      this.#frame = 0;
      this.#lastMs = -1;
      return;
    }
    this.#frame = requestAnimationFrame(this.#slide);
    let right = 0;
    let forward = 0;
    for (const code of this.#held) {
      const [x, y] = DIRECTIONS[code] ?? [0, 0];
      right += x;
      forward += y;
    }
    const height = this.#target.root.viewportHeight;
    const step = height * SCREENS_PER_SECOND * dt;
    // Sliding right drags the ground left; forward drags it towards the bottom.
    if (step > 0 && (right !== 0 || forward !== 0)) {
      this.#target.cameraRig.pan(-right * step, forward * step, height);
    }
  };

  readonly #onDown = (event: KeyboardEvent): void => {
    if (!(event.code in DIRECTIONS) || event.ctrlKey || event.metaKey || event.altKey) return;
    if (typing(event.target)) return;
    this.#held.add(event.code);
    if (this.#frame === 0) this.#frame = requestAnimationFrame(this.#slide);
    if (event.code.startsWith('Arrow')) event.preventDefault();
  };

  readonly #onUp = (event: KeyboardEvent): void => {
    this.#held.delete(event.code);
  };

  readonly #onBlur = (): void => {
    this.#held.clear();
  };
}
