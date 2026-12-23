import { antBuildOf } from '../crowd/antBuilds';
import { ANT_DETAILS, buildAntMesh } from '../crowd/antMesh';
import { antRestOf } from '../crowd/antRest';
import type { CrowdMeshData } from '../crowd/crowdMesh';
import { shelled } from '../crowd/insectShells';
import type { Object3D } from '../gfx/three';
import { extractCrowdLods, jointsOf } from './creatureGeometry';
import type { CreatureEntry } from './RuntimeManifest';

/**
 * A creature's meshes, finest first. The ants are built here from code (MR-03) onto the loaded
 * model's skeleton, so its clips fit; the other animals are drawn as they were modelled, each in its own shell (MR-06).
 */
export function creatureLods(
  id: string,
  scene: Object3D,
  entry: Pick<CreatureEntry, 'lods' | 'bones' | 'feet'>,
): CrowdMeshData[] {
  const modelled = extractCrowdLods(scene, entry.lods, entry.bones);
  const build = antBuildOf(id);
  const finest = modelled[0];
  if (!build || !finest) return modelled.map((mesh) => shelled(id, mesh));
  const rest = antRestOf(jointsOf(scene), finest, entry.feet);
  return ANT_DETAILS.map((_, level) => buildAntMesh(rest, build, level));
}
