import type { Unsubscribe } from '@domain/core/EventBus';

/**
 * One chunk to mesh (docs/ARCHITECTURE.md "Worker és hálózás"): the voxels of its padded
 * window, copied, so the request can be handed to a worker.
 */
export interface MeshJob {
  /** The chunk's id in its layout. */
  readonly key: number;
  /** The requester's version for this chunk: an older result is dropped. */
  readonly version: number;
  /** Material ids of the window, x fastest; transferred to the worker. */
  readonly material: Uint8Array;
  readonly dims: readonly [number, number, number];
  /** Grid coordinates of the chunk's first voxel. */
  readonly origin: readonly [number, number, number];
  readonly voxelMm: number;
  readonly cutFaceZ: number;
  readonly smoothIterations: number;
}

export interface MeshResult {
  readonly key: number;
  readonly version: number;
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  /** Four bytes per vertex: material id, depth from the cut face, occlusion, spare. */
  readonly soil: Uint8Array;
  readonly indices: Uint16Array;
  /** Time the mesher spent on this chunk (worker-side), for the measurement panel. */
  readonly meshMs: number;
}

/**
 * Turns voxel windows into surfaces off the simulation path. The only asynchronous thing
 * between the model and the view: results never flow back into the simulation.
 */
export interface MeshingService {
  request(job: MeshJob): void;
  onResult(listener: (result: MeshResult) => void): Unsubscribe;
  dispose(): void;
}
