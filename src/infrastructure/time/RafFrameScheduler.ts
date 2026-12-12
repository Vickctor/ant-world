import type { FrameScheduler } from '@application/ports/FrameScheduler';

/**
 * Frames from `requestAnimationFrame`. The next frame is requested before the callback
 * runs, so an exception in one frame does not stop the loop. Hidden tabs get no frames:
 * the time keeper sees the absence as a gap when the tab returns.
 */
export class RafFrameScheduler implements FrameScheduler {
  start(onFrame: () => void): () => void {
    let running = true;
    let handle = 0;
    const tick = (): void => {
      if (!running) {
        return;
      }
      handle = requestAnimationFrame(tick);
      onFrame();
    };
    handle = requestAnimationFrame(tick);
    return () => {
      running = false;
      cancelAnimationFrame(handle);
    };
  }
}
