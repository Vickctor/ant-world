import { SampleWindow } from './SampleWindow';

/** What the picture may give up on a slow machine, one step after the other (MR-07). */
export interface PictureEase {
  /** Share of the tier's resolution, per side. */
  readonly resolution: number;
  /** Drawn with the next lower tier's effects. */
  readonly plainer: boolean;
}

/** The shares of the resolution, given up in this order. */
export const RESOLUTIONS = [1, 0.85, 0.7, 0.6, 0.5] as const;
/** The last share that still looks fine; the ones after it come after the effects. */
const FINE_LEVEL = 2;

/** Frames judged together, or fewer that took this long: a slow machine cannot wait for all. */
const WINDOW_FRAMES = 90;
const WINDOW_MS = 1_500;
/** Slower than 50 frames a second in the middle: the picture has to give. */
const SLOW_MS = 20;
/** Slower than about 28 frames a second: the picture may give up its sharpness too. */
const HARD_MS = 36;
/** Slower than 20 frames a second: one window is enough, and two steps are taken at once. */
const CRAWL_MS = 50;
/** Fast enough to try the step above again. */
const FAST_MS = 17.5;
/** Frames left out after a step, or fewer that took this long: they pay for the new targets. */
const SETTLE_FRAMES = 20;
const SETTLE_MS = 500;
/**
 * A longer frame after a quick one is a pause (a hidden tab, a loaded save), not the picture's
 * cost; after another long one the machine is that slow.
 */
const PAUSE_MS = 250;
const LONG_MS = 100;
/** Slow windows in a row before a step down: one may be a passing load. */
const SLOW_WINDOWS = 2;
/** The whole way down has to win at least this share, or it was not the picture that was slow. */
const WORTH = 0.1;
/** Good time (ms) before the step above is tried again; doubled whenever that fails. */
const RETRY_MS = 60_000;
/** So long (ms) the picture is left alone when easing it did not help; doubled every time. */
const REST_MS = 600_000;

/**
 * Keeps the game smooth on a slow machine (MR-07, ADR-0150): it watches the time between the
 * frames, and when they come too slowly it gives up resolution first, then effects, and on a very
 * slow machine still more resolution. In good times it gives them back one by one: the pixels
 * first, the effects last. When easing does not help (a display or a browser held at 30 frames, a
 * busy simulation), it gives everything back and leaves the picture alone for a long while. It
 * never touches the player's own choice of quality; `onStuck` tells when easing helped, but the
 * picture is still slow.
 */
export class PerfGovernor {
  readonly #window = new SampleWindow(WINDOW_FRAMES);
  readonly #onStep: (ease: PictureEase) => void;
  readonly #onStuck: () => void;
  /** Which of `RESOLUTIONS` is drawn, and whether with plainer effects. */
  #level = 0;
  #plainer = false;
  #settling = SETTLE_FRAMES;
  #settlingMs = SETTLE_MS;
  /** The time the window's frames took (ms), and the last frame's. */
  #windowMs = 0;
  #lastMs = 0;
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

  constructor(onStep: (ease: PictureEase) => void, onStuck: () => void = () => {}) {
    this.#onStep = onStep;
    this.#onStuck = onStuck;
  }

  get ease(): PictureEase {
    return { resolution: RESOLUTIONS[this.#level] ?? 1, plainer: this.#plainer };
  }

  /** One frame came `frameMs` after the one before. */
  frame(frameMs: number): void {
    if (frameMs <= 0) return;
    const paused = frameMs > PAUSE_MS && this.#lastMs < LONG_MS;
    this.#lastMs = frameMs;
    if (this.#restMs > 0) {
      this.#restMs -= Math.min(frameMs, PAUSE_MS);
      return;
    }
    if (paused) {
      this.#restart();
      return;
    }
    if (this.#settling > 0 && this.#settlingMs > 0) {
      this.#settling--;
      this.#settlingMs -= frameMs;
      return;
    }
    this.#window.push(frameMs);
    this.#windowMs += frameMs;
    if (this.#window.count < WINDOW_FRAMES && this.#windowMs < WINDOW_MS) return;
    const middle = this.#window.percentile(50);
    const tookMs = this.#windowMs;
    this.#window.reset();
    this.#windowMs = 0;
    this.#judge(middle, tookMs);
  }

  #judge(middleMs: number, tookMs: number): void {
    if (middleMs > SLOW_MS) {
      this.#goodMs = 0;
      this.#slowWindows++;
      if (this.#slowWindows >= SLOW_WINDOWS || middleMs > CRAWL_MS) this.#slow(middleMs);
      return;
    }
    this.#slowWindows = 0;
    this.#goodMs = middleMs < FAST_MS ? this.#goodMs + tookMs : 0;
    if (this.#goodMs >= this.#retryMs) this.#fast();
  }

  #slow(middleMs: number): void {
    if (this.#level === 0 && !this.#plainer) this.#before = middleMs;
    if (this.#trying) this.#retryMs *= 2;
    this.#trying = false;
    const steps = middleMs > CRAWL_MS ? 2 : 1;
    if (this.#level < FINE_LEVEL)
      this.#go(Math.min(FINE_LEVEL, this.#level + steps), this.#plainer);
    else if (!this.#plainer) this.#go(this.#level, true);
    else if (middleMs > HARD_MS && this.#level < RESOLUTIONS.length - 1) {
      this.#go(Math.min(RESOLUTIONS.length - 1, this.#level + steps), true);
    } else this.#rest(middleMs);
  }

  /** Nothing is left to give up: what did not help is given back. */
  #rest(middleMs: number): void {
    this.#restMs = this.#nextRestMs;
    this.#nextRestMs *= 2;
    if (middleMs > this.#before * (1 - WORTH)) {
      this.#go(0, false);
      return;
    }
    this.#restart();
    this.#onStuck();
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
    this.#windowMs = 0;
    this.#settling = SETTLE_FRAMES;
    this.#settlingMs = SETTLE_MS;
    this.#slowWindows = 0;
  }
}
