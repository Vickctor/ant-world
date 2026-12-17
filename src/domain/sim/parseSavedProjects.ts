import type { SavedProjects } from '../projects/ColonyProjects';
import { UPGRADE_IDS, type UpgradeId } from '../projects/Upgrade';
import { oneOf, record, share } from './saveFields';

/**
 * The colony's upgrades (schema 23, M2-08; the aphid colony schema 24, M2-08b; the
 * barn and the sun chamber schema 28, M3-02b; the self-closing entrance schema 40, MS-07b).
 */
export function parseProjects(raw: unknown): SavedProjects {
  const path = 'world.colony.projects';
  const saved = record(raw, path);
  const progress = record(saved.progress, `${path}.progress`);
  const done = {} as Record<UpgradeId, number>;
  for (const id of UPGRADE_IDS) done[id] = share(progress[id], `${path}.progress.${id}`);
  const building =
    saved.building === null ? null : oneOf(saved.building, UPGRADE_IDS, `${path}.building`);
  return { building, progress: done, richness: share(saved.richness, `${path}.richness`) };
}
