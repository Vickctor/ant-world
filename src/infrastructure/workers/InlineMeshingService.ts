import type { MeshingService, MeshJob, MeshResult } from '@application/ports/MeshingService';
import type { Unsubscribe } from '@domain/core/EventBus';
import { SurfaceNetsScratch } from '@meshing/surfaceNets';
import { runMeshJob } from './meshJob';

/**
 * Meshing on the calling thread, answered at once: for tests, and as a fallback where
 * module workers are missing.
 */
export class InlineMeshingService implements MeshingService {
  readonly #scratch = new SurfaceNetsScratch();
  readonly #listeners: ((result: MeshResult) => void)[] = [];
  readonly #now: () => number;

  constructor(now: () => number = () => 0) {
    this.#now = now;
  }

  request(job: MeshJob): void {
    const result = runMeshJob(job, this.#scratch, this.#now);
    for (let i = 0; i < this.#listeners.length; i++) {
      this.#listeners[i]?.(result);
    }
  }

  onResult(listener: (result: MeshResult) => void): Unsubscribe {
    this.#listeners.push(listener);
    return () => {
      const index = this.#listeners.indexOf(listener);
      if (index >= 0) this.#listeners.splice(index, 1);
    };
  }

  dispose(): void {
    this.#listeners.length = 0;
  }
}
