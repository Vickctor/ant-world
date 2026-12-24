import type { MeshingService, MeshJob, MeshResult } from '@application/ports/MeshingService';
import type { Unsubscribe } from '@domain/core/EventBus';

/**
 * Meshing in a module worker: jobs go out with their voxel window transferred, results come
 * back with their vertex buffers transferred; nothing is copied either way.
 */
export class WorkerMeshingService implements MeshingService {
  readonly #worker: Worker;
  readonly #listeners: ((result: MeshResult) => void)[] = [];

  constructor() {
    this.#worker = new Worker(new URL('./meshing.worker.ts', import.meta.url), {
      type: 'module',
      name: 'meshing',
    });
    this.#worker.onmessage = (event: MessageEvent<MeshResult>) => {
      for (let i = 0; i < this.#listeners.length; i++) {
        this.#listeners[i]?.(event.data);
      }
    };
    // Without this a failed job would only show as soil that never changes.
    this.#worker.onerror = ({ message }) => console.error('Meshing worker failed:', message);
  }

  request(job: MeshJob): void {
    this.#worker.postMessage(job, [job.material.buffer as ArrayBuffer]);
  }

  onResult(listener: (result: MeshResult) => void): Unsubscribe {
    this.#listeners.push(listener);
    return () => {
      const index = this.#listeners.indexOf(listener);
      if (index >= 0) this.#listeners.splice(index, 1);
    };
  }

  dispose(): void {
    this.#worker.terminate();
    this.#listeners.length = 0;
  }
}
