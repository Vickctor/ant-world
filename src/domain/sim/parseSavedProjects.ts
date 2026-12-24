import { ANT_UPGRADES } from '@content/balance/antUpgrades';
import { WILD_PASSAGES } from '@content/balance/wildPassages';
import type { SavedProjects } from '../projects/ColonyProjects';
import { UPGRADE_IDS, type UpgradeId } from '../projects/Upgrade';
import { nonNegativeInteger, oneOf, record, share } from './saveFields';

/**
 * The colony's upgrades (schema 23, M2-08; the aphid colony schema 24, M2-08b; the
 * barn and the sun chamber schema 28, M3-02b; the self-closing entrance schema 40, MS-07b;
 * the tree's levels and its twenty new upgrades schema 48, M5-04). The ants' own
 * (M5-04b, ADR-0128), the special areas' passages (M7-07, ADR-0131) and the room for the
 * colony's rules (M10-11) need none: a save without them has none of them made.
 */
export function parseProjects(raw: unknown): SavedProjects {
  const path = 'world.colony.projects';
  const saved = record(raw, path);
  const rawLevels = record(saved.levels, `${path}.levels`);
  const rawProgress = record(saved.progress, `${path}.progress`);
  const levels = {} as Record<UpgradeId, number>;
  const progress = {} as Record<UpgradeId, number>;
  for (const id of UPGRADE_IDS) {
    const later = id in ANT_UPGRADES || id in WILD_PASSAGES || id === 'ruleSlots';
    const missing = later ? 0 : undefined;
    levels[id] = nonNegativeInteger(rawLevels[id] ?? missing, `${path}.levels.${id}`);
    progress[id] = share(rawProgress[id] ?? missing, `${path}.progress.${id}`);
  }
  const building =
    saved.building === null ? null : oneOf(saved.building, UPGRADE_IDS, `${path}.building`);
  return { building, levels, progress, richness: share(saved.richness, `${path}.richness`) };
}
