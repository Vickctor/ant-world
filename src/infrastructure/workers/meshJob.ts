import type { MeshJob, MeshResult } from '@application/ports/MeshingService';
import { type SurfaceNetsScratch, surfaceNets } from '@meshing/surfaceNets';

/** Meshes one job; `now` is the clock the timing uses (performance.now in both threads). */
export function runMeshJob(
  job: MeshJob,
  scratch: SurfaceNetsScratch,
  now: () => number,
): MeshResult {
  const start = now();
  const mesh = surfaceNets(
    {
      material: job.material,
      dims: job.dims,
      origin: job.origin,
      voxelMm: job.voxelMm,
      cutFaceZ: job.cutFaceZ,
      smoothIterations: job.smoothIterations,
    },
    scratch,
  );
  return { key: job.key, version: job.version, ...mesh, meshMs: now() - start };
}

/** The buffers a result hands over to the receiving thread. */
export function resultTransfers(result: MeshResult): ArrayBuffer[] {
  return [
    result.positions.buffer as ArrayBuffer,
    result.normals.buffer as ArrayBuffer,
    result.soil.buffer as ArrayBuffer,
    result.indices.buffer as ArrayBuffer,
  ];
}
