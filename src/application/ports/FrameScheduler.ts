/** Drives the game loop: calls back once per display frame (requestAnimationFrame in the browser). */
export interface FrameScheduler {
  /** Calls `onFrame` before every repaint until the returned stop function is called. */
  start(onFrame: () => void): () => void;
}
