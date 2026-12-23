import { SampleWindow } from './SampleWindow';

/** What the picture may give up on a slow machine, one step after the other (MR-07). */
export interface PictureEase {
  /** Share of the tier's resolution, per side. */
  readonly resolution: number;
  /** Drawn with the next lower tier's effects. */
  readonly plainer: boolean;
}

/** The shares of the resolution, given up in this order. */
export const RESOLUTIONS = [1, 0.85, 0.7] as const;

/** Frames judged together. */
const WINDOW_FRAMES = 90;
/** Slower than 50 frames a second in the middle: the picture has to give. */
const SLOW_MS = 20;
/** Fast enough to try the step above again. */
const FAST_MS = 17.5;
/** Frames left out after a step: they pay for the new render targets. */
const SETTLE_FRAMES = 20;
/** A longer frame is a pause (a hidden tab, a loaded save), not the picture's cost. */
const PAUSE_MS = 250;
/** Slow windows in a row before a step down: one may be a passing load. */
const SLOW_WINDOWS = 2;
/** The whole way down has to win at least this share, or it was not the picture that was slow. */
const WORTH = 0.1;
/** Good time (ms) before the step above is tried again; doubled whenever that fails. */
const RETRY_MS = 60_000;
/** So long (ms) the picture is left alone when easing it did not help; doubled every time. */
const REST_MS = 600_000;

/**
 * Keeps the game smooth on a slow machine (MR-07): it watches the time between the frames, and
 * when they come too slowly it gives up resolution first, then effects. In good times it gives
 * them back one by one: the pixels first, the effects last. When easing does not help (a
 * display or a browser held at 30 frames, a busy simulation), it gives everything back and
 * leaves the picture alone for a long while. It never touches the player's own choice of quality.
 */
export class PerfGovernor {
  readonly #window = new SampleWindow(WINDOW_FRAMES);
  readonly #onStep: (ease: PictureEase) => void;
  /** Which of `RESOLUTIONS` is drawn, and whether with plainer effects. */
  #level = 0;
  #plainer = false;
  #settling = SETTLE_FRAMES;
  #slowWindows = 0;
  /** The middle frame time before the first step down (ms). */
  #before = 0;
  #goodMs = 0;
  #retryMs = RETRY_MS;
  /** The last step was up, on trial. */
  #trying = false;
  /** Time left (ms) to leave the picture alone. */
  #restMs = 0;
  #nextRestMs = REST_MS;

  constructor(onStep: (ease: PictureEase) => void) {
    this.#onStep = onStep;
  }

  get ease(): PictureEase {
    return { resolution: RESOLUTIONS[this.#level] ?? 1, plainer: this.#plainer };
  }

  /** One frame came `frameMs` after the one before. */
  frame(frameMs: number): void {
    if (frameMs <= 0) return;
    if (this.#restMs > 0) {
      this.#restMs -= Math.min(frameMs, PAUSE_MS);
      return;
    }
    if (frameMs > PAUSE_MS) {
      this.#restart();
      return;
    }
    if (this.#settling > 0) {
      this.#settling--;
      return;
    }
    this.#window.push(frameMs);
    if (this.#window.count < WINDOW_FRAMES) return;
    const middle = this.#window.percentile(50);
    this.#window.reset();
    this.#judge(middle);
  }

  #judge(middleMs: number): void {
    if (middleMs > SLOW_MS) {
      this.#goodMs = 0;
      this.#slowWindows++;
      if (this.#slowWindows >= SLOW_WINDOWS) this.#slow(middleMs);
      return;
    }
    this.#slowWindows = 0;
    this.#goodMs = middleMs < FAST_MS ? this.#goodMs + middleMs * WINDOW_FRAMES : 0;
    if (this.#goodMs >= this.#retryMs) this.#fast();
  }

  #slow(middleMs: number): void {
    if (this.#level === 0 && !this.#plainer) this.#before = middleMs;
    if (this.#trying) this.#retryMs *= 2;
    this.#trying = false;
    if (this.#level < RESOLUTIONS.length - 1) this.#go(this.#level + 1, this.#plainer);
    else if (!this.#plainer) this.#go(this.#level, true);
    else this.#rest(middleMs);
  }

  /** Nothing is left to give up: what did not help is given back. */
  #rest(middleMs: number): void {
    this.#restMs = this.#nextRestMs;
    this.#nextRestMs *= 2;
    if (middleMs > this.#before * (1 - WORTH)) this.#go(0, false);
    else this.#restart();
  }

  /** One step back up. The effects come last: they are built anew, which takes a moment. */
  #fast(): void {
    this.#goodMs = 0;
    this.#trying = false;
    if (this.#level > 0) this.#go(this.#level - 1, this.#plainer);
    else if (this.#plainer) this.#go(0, false);
    else return;
    this.#trying = true;
  }

  #go(level: number, plainer: boolean): void {
    this.#level = level;
    this.#plainer = plainer;
    this.#restart();
    this.#onStep(this.ease);
  }

  #restart(): void {
    this.#window.reset();
    this.#settling = SETTLE_FRAMES;
    this.#slowWindows = 0;
  }
}
