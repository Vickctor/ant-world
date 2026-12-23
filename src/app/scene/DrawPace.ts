import { DrawRhythm } from '@application/loop/DrawRhythm';

/** The least time between two drawn frames (ms): about 60 and 30 a second. */
const LIVE_MS = 1_000 / 60;
const STILL_MS = 1_000 / 30;
/** After the player's last gesture the picture stays live this long: the camera still glides. */
const GESTURE_MS = 2_000;

export interface PaceSources {
  /** The player lets the picture spare the machine (a setting of the device). */
  readonly sparing: () => boolean;
  readonly paused: () => boolean;
}

/**
 * How often the scene is drawn (ADR-0120): no oftener than 60 times a second, and half as often
 * while the game stands paused and nobody moves the camera.
 */
export class DrawPace {
  readonly #sources: PaceSources;
  readonly #rhythm = new DrawRhythm();
  #still = false;
  #gestureMs = Number.NEGATIVE_INFINITY;
  #touched = false;

  constructor(sources: PaceSources) {
    this.#sources = sources;
  }

  /** The player moved, clicked, scrolled or pressed a key. */
  touch(): void {
    this.#touched = true;
  }

  /** The picture is drawn more rarely on purpose: its frames tell nothing about the machine. */
  get still(): boolean {
    return this.#still;
  }

  /** Whether the frame at `nowMs` is drawn. */
  due(nowMs: number): boolean {
    if (this.#touched) this.#gestureMs = nowMs;
    this.#touched = false;
    const sparing = this.#sources.sparing();
    this.#still = sparing && this.#sources.paused() && nowMs - this.#gestureMs > GESTURE_MS;
    return this.#rhythm.due(nowMs, this.#still ? STILL_MS : sparing ? LIVE_MS : 0);
  }
}
