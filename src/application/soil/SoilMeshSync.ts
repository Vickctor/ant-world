import type { Unsubscribe } from '@domain/core/EventBus';
import type { ChunkLayout } from '@domain/soil/ChunkLayout';
import type { VoxelGridView } from '@domain/soil/VoxelGrid';
import type { MeshingService, MeshResult } from '../ports/MeshingService';

export interface SoilMeshOptions {
  /** Window padding the mesher needs (`MESH_PAD`). */
  readonly pad: number;
  readonly smoothIterations: number;
}

/**
 * Keeps a habitat's soil meshes in step with its voxels: it reads the change log, asks the
 * meshing service for the chunks a change touches (including neighbours whose window
 * reaches it), and passes on only results that are still current.
 */
export class SoilMeshSync {
  readonly #grid: VoxelGridView;
  readonly #layout: ChunkLayout;
  readonly #service: MeshingService;
  readonly #options: SoilMeshOptions;
  readonly #onMesh: (result: MeshResult) => void;
  readonly #requested: Uint32Array;
  readonly #delivered: Uint32Array;
  readonly #dirty: Uint8Array;
  readonly #bounds = new Int32Array(6);
  readonly #coords = new Int32Array(3);
  readonly #near = new Int32Array(27);
  readonly #unsubscribe: Unsubscribe;
  #cursor: number;
  #requests = 0;

  constructor(
    grid: VoxelGridView,
    layout: ChunkLayout,
    service: MeshingService,
    options: SoilMeshOptions,
    onMesh: (result: MeshResult) => void,
  ) {
    this.#grid = grid;
    this.#layout = layout;
    this.#service = service;
    this.#options = options;
    this.#onMesh = onMesh;
    this.#requested = new Uint32Array(layout.count);
    this.#delivered = new Uint32Array(layout.count);
    this.#dirty = new Uint8Array(layout.count);
    this.#cursor = grid.changes.sequence;
    this.#unsubscribe = service.onResult(this.#receive);
  }

  /** Chunks asked for and not answered yet (with their latest version). */
  get pending(): number {
    let n = 0;
    for (let i = 0; i < this.#requested.length; i++) {
      if (this.#requested[i] !== this.#delivered[i]) n++;
    }
    return n;
  }

  /** Meshing requests sent so far. */
  get requests(): number {
    return this.#requests;
  }

  requestAll(): void {
    for (let chunk = 0; chunk < this.#layout.count; chunk++) {
      this.#request(chunk);
    }
    this.#cursor = this.#grid.changes.sequence;
  }

  /** Picks up the voxel changes since the last call; returns how many chunks it re-requested. */
  update(): number {
    const changes = this.#grid.changes;
    const end = changes.sequence;
    if (end === this.#cursor) {
      return 0;
    }
    if (changes.lost(this.#cursor)) {
      this.requestAll();
      return this.#layout.count;
    }
    const near = this.#near;
    const coords = this.#coords;
    const sx = this.#grid.sx;
    const sy = this.#grid.sy;
    for (let s = this.#cursor; s < end; s++) {
      const cell = changes.cellAt(s);
      coords[0] = cell % sx;
      coords[1] = Math.floor(cell / sx) % sy;
      coords[2] = Math.floor(cell / (sx * sy));
      const count = this.#layout.chunksNear(
        coords[0] ?? 0,
        coords[1] ?? 0,
        coords[2] ?? 0,
        this.#options.pad,
        near,
      );
      for (let i = 0; i < count; i++) {
        this.#dirty[near[i] ?? 0] = 1;
      }
    }
    this.#cursor = end;
    let requested = 0;
    for (let chunk = 0; chunk < this.#dirty.length; chunk++) {
      if (this.#dirty[chunk] === 1) {
        this.#dirty[chunk] = 0;
        this.#request(chunk);
        requested++;
      }
    }
    return requested;
  }

  dispose(): void {
    this.#unsubscribe();
  }

  #request(chunk: number): void {
    const bounds = this.#bounds;
    this.#layout.bounds(chunk, bounds);
    const pad = this.#options.pad;
    const x0 = bounds[0] ?? 0;
    const y0 = bounds[1] ?? 0;
    const z0 = bounds[2] ?? 0;
    const wx = (bounds[3] ?? 0) + 2 * pad;
    const wy = (bounds[4] ?? 0) + 2 * pad;
    const wz = (bounds[5] ?? 0) + 2 * pad;
    // A fresh buffer per request: it is transferred to the worker.
    const material = new Uint8Array(wx * wy * wz);
    this.#grid.copyWindow(x0 - pad, y0 - pad, z0 - pad, wx, wy, wz, material);
    const version = (this.#requested[chunk] ?? 0) + 1;
    this.#requested[chunk] = version;
    this.#requests++;
    this.#service.request({
      key: chunk,
      version,
      material,
      dims: [wx, wy, wz],
      origin: [x0, y0, z0],
      voxelMm: this.#grid.voxelMm,
      cutFaceZ: this.#grid.sz,
      smoothIterations: this.#options.smoothIterations,
    });
  }

  readonly #receive = (result: MeshResult): void => {
    if (result.version !== this.#requested[result.key]) {
      return;
    }
    this.#delivered[result.key] = result.version;
    this.#onMesh(result);
  };
}
