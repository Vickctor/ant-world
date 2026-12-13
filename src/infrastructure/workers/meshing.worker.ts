import type { MeshJob, MeshResult } from '@application/ports/MeshingService';
import { SurfaceNetsScratch } from '@meshing/surfaceNets';
import { resultTransfers, runMeshJob } from './meshJob';

/** The worker's side of `postMessage` (the project compiles against the DOM library). */
interface WorkerScope {
  onmessage: ((event: MessageEvent<MeshJob>) => void) | null;
  postMessage(message: MeshResult, transfer: Transferable[]): void;
}

const scope = self as unknown as WorkerScope;
const scratch = new SurfaceNetsScratch();

scope.onmessage = (event) => {
  const result = runMeshJob(event.data, scratch, () => performance.now());
  scope.postMessage(result, resultTransfers(result));
};
