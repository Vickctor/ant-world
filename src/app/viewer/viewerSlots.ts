import type { AssetId } from '@view3d/assets/AssetLoader';
import type { ShowcaseSlot } from '@view3d/assets/AssetShowcase';
import { ASSET_GROUPS, ASSET_KINDS } from '@view3d/assets/assetIds.gen';

/** Levels of detail per prop (docs/ASSETS.md, contract). */
export const LOD_LEVELS = 3;

/** The generated asset ids, or a test's own. */
export interface AssetCatalog {
  readonly groups: Readonly<Record<string, readonly string[]>>;
  readonly kinds: Readonly<Record<string, string>>;
}

const GENERATED: AssetCatalog = { groups: ASSET_GROUPS, kinds: ASSET_KINDS };

/**
 * The rigged model `/?viewer=<target>` shows (a creature id, or a recipe that holds one);
 * null for anything else.
 */
export function resolveCreature(
  target: string,
  catalog: AssetCatalog = GENERATED,
): AssetId<'creature'> | null {
  const isCreature = (id: string): id is AssetId<'creature'> => catalog.kinds[id] === 'creature';
  if (isCreature(target)) return target;
  return catalog.groups[target]?.find(isCreature) ?? null;
}

/**
 * What `/?viewer=<target>` shows: a recipe's props side by side, or one prop three times
 * (LOD0, LOD1, LOD2); empty when the target is unknown or has no props.
 */
export function resolveSlots(target: string, catalog: AssetCatalog = GENERATED): ShowcaseSlot[] {
  const isProp = (id: string): id is AssetId<'prop'> => catalog.kinds[id] === 'prop';
  const group = catalog.groups[target];
  if (group) {
    return group.filter(isProp).map((id) => ({ id, fixedLod: null }));
  }
  if (isProp(target)) {
    return Array.from({ length: LOD_LEVELS }, (_, level) => ({ id: target, fixedLod: level }));
  }
  return [];
}
