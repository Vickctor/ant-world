import type { WebGPURenderer } from 'three/webgpu';

/**
 * GPU time of the last rendered frame, from timestamp queries (WebGPU `timestamp-query`,
 * WebGL 2 `EXT_disjoint_timer_query_webgl2`). Results arrive asynchronously, a few frames
 * late; at most one resolution is in flight. Measurement only: needs `trackTimestamp`.
 */
export class GpuTimer {
  readonly #renderer: WebGPURenderer;
  readonly #sink: (gpuMs: number) => void;
  #pending = false;

  constructor(renderer: WebGPURenderer, sink: (gpuMs: number) => void) {
    this.#renderer = renderer;
    this.#sink = sink;
  }

  /** Call after each frame's last render call. */
  afterFrame(): void {
    if (this.#pending) {
      return;
    }
    this.#pending = true;
    this.#renderer.resolveTimestampsAsync('render').then(this.#resolved, this.#failed);
  }

  readonly #resolved = (gpuMs: number | undefined): void => {
    this.#pending = false;
    if (gpuMs !== undefined && gpuMs > 0) {
      this.#sink(gpuMs);
    }
  };

  readonly #failed = (): void => {
    this.#pending = false;
  };
}
