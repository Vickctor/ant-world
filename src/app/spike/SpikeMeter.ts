import { SampleWindow } from '@application/loop/SampleWindow';

const WINDOW = 600;
const HITCH_MS = 50;
/** Frame gaps during the first second (shader compilation, uploads) are not hitches. */
const LOAD_GRACE_MS = 1_000;

/**
 * Timing of the render measurement. CPU time is the main-thread work of one frame: scene
 * update, scene graph traversal, command encoding. GPU time comes from timestamp queries,
 * a few frames late. A hitch is a gap of more than 50 ms between frames after loading.
 */
export class SpikeMeter {
  readonly cpu = new SampleWindow(WINDOW);
  readonly gpu = new SampleWindow(WINDOW);
  readonly interval = new SampleWindow(WINDOW);
  hitches = 0;
  frames = 0;
  drawCalls = 0;
  triangles = 0;
  #frameStart = 0;
  #lastFrame = -1;
  #countHitchesAfter = Number.POSITIVE_INFINITY;

  begin(nowMs: number): void {
    if (this.#lastFrame < 0) {
      this.#countHitchesAfter = nowMs + LOAD_GRACE_MS;
    } else {
      const gap = nowMs - this.#lastFrame;
      this.interval.push(gap);
      if (nowMs > this.#countHitchesAfter && gap > HITCH_MS) {
        this.hitches++;
      }
    }
    this.#lastFrame = nowMs;
    this.#frameStart = nowMs;
  }

  end(nowMs: number, drawCalls: number, triangles: number): void {
    this.cpu.push(nowMs - this.#frameStart);
    this.drawCalls = drawCalls;
    this.triangles = triangles;
    this.frames++;
  }

  readonly recordGpu = (gpuMs: number): void => {
    this.gpu.push(gpuMs);
  };

  /** Starts a clean measurement (after warm-up); hitches count from now on. */
  reset(nowMs: number): void {
    this.cpu.reset();
    this.gpu.reset();
    this.interval.reset();
    this.hitches = 0;
    this.frames = 0;
    this.#countHitchesAfter = nowMs;
  }
}
