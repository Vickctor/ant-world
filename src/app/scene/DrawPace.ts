import { DrawRhythm } from '@application/loop/DrawRhythm';

/** The least time between two drawn frames (ms): about 60 and 30 a second. */
const LIVE_MS = 1_000 / 60;
const STILL_MS = 1_000 / 30;
/** After the player's last gesture the picture stays live this long: the camera still glides. */
const GESTURE_MS = 2_000;

export interface PaceSources {
  /** The player lets the picture spare the machine (a setting of the device). */
  readonly sparing: () => boolean;
  /** The player asked for half the frames, evenly (ADR-0154). */
  readonly halved: () => boolean;
  readonly paused: () => boolean;
  /** The tests' `&draws=`: at least this long between two drawings (ms); 0: as usual. */
  readonly restMs?: number;
}

/**
 * How often the scene is drawn (ADR-0120): no oftener than 60 times a second, and half as often
 * while the game stands paused and nobody moves the camera, or always if the player asks for it.
 */
export class DrawPace {
  readonly #sources: PaceSources;
  readonly #rhythm = new DrawRhythm();
  #still = false;
  #gestureMs = Number.NEGATIVE_INFINITY;
  #touched = false;
  #drawnMs = Number.NEGATIVE_INFINITY;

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

  /** How many times longer than usual the frames may take: 2 at half the frames. */
  get stretch(): number {
    return this.#sources.halved() ? 2 : 1;
  }

  /** Whether the frame at `nowMs` is drawn. */
  due(nowMs: number): boolean {
    const { restMs = 0 } = this.#sources;
    if (restMs > 0) return this.#rested(nowMs, restMs);
    if (this.#touched) this.#gestureMs = nowMs;
    this.#touched = false;
    const sparing = this.#sources.sparing();
    this.#still = sparing && this.#sources.paused() && nowMs - this.#gestureMs > GESTURE_MS;
    if (this.#still || this.#sources.halved()) return this.#rhythm.due(nowMs, STILL_MS);
    return this.#rhythm.due(nowMs, sparing ? LIVE_MS : 0);
  }

  #rested(nowMs: number, restMs: number): boolean {
    this.#still = true;
    if (nowMs - this.#drawnMs < restMs) return false;
    this.#drawnMs = nowMs;
    return true;
  }
}
