import type { MeshingService, MeshJob, MeshResult } from '@application/ports/MeshingService';
import { SoilMeshSync } from '@application/soil/SoilMeshSync';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { ChunkLayout } from '@domain/soil/ChunkLayout';
import { AIR } from '@domain/soil/SoilMaterial';
import { MESH_PAD } from '@meshing/surfaceNets';
import { describe, expect, it } from 'vitest';
import { starterNest } from '../../support/soilFixtures';

/** Holds jobs until `answer`, so tests can deliver out of order or late. */
class HeldMeshing implements MeshingService {
  readonly jobs: MeshJob[] = [];
  #listener: ((result: MeshResult) => void) | null = null;

  request(job: MeshJob): void {
    this.jobs.push(job);
  }

  onResult(listener: (result: MeshResult) => void): () => void {
    this.#listener = listener;
    return () => {
      this.#listener = null;
    };
  }

  answer(job: MeshJob): void {
    this.#listener?.({
      key: job.key,
      version: job.version,
      positions: new Float32Array(3),
      normals: new Float32Array(3),
      soil: new Uint8Array(4),
      indices: new Uint16Array(3),
      meshMs: 0.5,
    });
  }

  dispose(): void {}
}

function setup() {
  const grid = starterNest();
  const layout = new ChunkLayout(grid, NEST_SLICE.chunkVoxels);
  const service = new HeldMeshing();
  const delivered: number[] = [];
  const sync = new SoilMeshSync(
    grid,
    layout,
    service,
    { pad: MESH_PAD, smoothIterations: 1 },
    (r) => delivered.push(r.key),
  );
  return { grid, layout, service, delivered, sync };
}

describe('SoilMeshSync', () => {
  it('asks for every chunk once at the start', () => {
    const { service, sync } = setup();
    sync.requestAll();
    expect(service.jobs.map((j) => j.key)).toEqual([...Array(20).keys()]);
    const first = service.jobs[0];
    expect(first?.dims).toEqual([32 + 2 * MESH_PAD, 32 + 2 * MESH_PAD, 6 + 2 * MESH_PAD]);
    expect(sync.pending).toBe(20);
  });

  it('re-meshes only the chunk a change lies in, or its neighbours near a seam', () => {
    const { grid, service, sync } = setup();
    sync.requestAll();
    service.jobs.length = 0;

    grid.set(grid.index(48, 48, 0), AIR);
    expect(sync.update()).toBe(1);
    expect(service.jobs.map((j) => j.key)).toEqual([6]);

    service.jobs.length = 0;
    grid.set(grid.index(63, 48, 0), AIR);
    expect(sync.update()).toBe(2);
    expect(service.jobs.map((j) => j.key).sort((a, b) => a - b)).toEqual([6, 7]);
    expect(sync.update()).toBe(0);
  });

  it('drops a result that a newer request has overtaken', () => {
    const { grid, service, delivered, sync } = setup();
    sync.requestAll();
    const old = service.jobs.find((j) => j.key === 6);
    grid.set(grid.index(48, 48, 0), AIR);
    sync.update();
    const fresh = service.jobs.at(-1);
    if (!old || !fresh) throw new Error('missing jobs');
    service.answer(old);
    expect(delivered).toEqual([]);
    service.answer(fresh);
    expect(delivered).toEqual([6]);
  });
});
