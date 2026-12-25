import { NatureMaps, type NaturePart } from '../gfx/realistic/NatureMaps';
import { SCAN_PARTS, ScanMaps, type ScanPart } from '../gfx/realistic/ScanMaps';
import type { Texture } from '../gfx/three';
import type { AssetId, AssetLoader } from './AssetLoader';

/** The scanned grounds: the asset ids of their parts, and their mean colours (scans.json). */
const GROUNDS = {
  /** Fine, crumbly earth: the soil everywhere. */
  soil: { color: 'farm_soil', normal: 'farm_soil_normal', arm: 'farm_soil_arm' },
  /** Forest floor with small stones and twigs. */
  forest: {
    color: 'forest_ground_04',
    normal: 'forest_ground_04_normal',
    arm: 'forest_ground_04_arm',
  },
} as const satisfies Record<string, Record<ScanPart, AssetId<'texture'>>>;

export type GroundName = keyof typeof GROUNDS;

/** Every texture the ground and the nest need before the first frame. */
export const GROUND_TEXTURES: readonly AssetId<'texture'>[] = Object.values(GROUNDS).flatMap(
  (parts) => Object.values(parts),
);

export interface ScanHandle {
  readonly maps: ScanMaps;
  release(): void;
}

/** The scanned ground `name`: what is loaded of it now, the rest as it comes. */
export function groundScan(loader: AssetLoader, name: GroundName): ScanHandle {
  const ids = GROUNDS[name];
  for (const part of SCAN_PARTS) loader.retain(ids[part]);
  const mean = loader.meanOf(ids.color);
  const maps = new ScanMaps(
    {
      color: loader.get(ids.color).data,
      normal: loader.get(ids.normal).data,
      arm: loader.get(ids.arm).data,
    },
    mean,
  );
  const stops = SCAN_PARTS.map((part) =>
    loader.onChange(ids[part], (handle) => maps.set(part, handle.data)),
  );
  return {
    maps,
    release: () => {
      for (const stop of stops) stop();
      for (const part of SCAN_PARTS) loader.release(ids[part]);
    },
  };
}

const NATURE_PARTS: readonly NaturePart[] = ['foliage', 'bark'];

export interface NatureHandle {
  readonly maps: NatureMaps;
  release(): void;
}

/** What the props' material reads beside its `palette` (MR-04): loaded now, or as it comes. */
export function natureMaps(loader: AssetLoader, palette: Texture, plain = false): NatureHandle {
  for (const part of NATURE_PARTS) loader.retain(part);
  const grain = groundScan(loader, 'soil');
  const maps = new NatureMaps(
    palette,
    loader.get('foliage').data,
    loader.get('bark').data,
    grain.maps,
    plain,
  );
  const stops = NATURE_PARTS.map((part) =>
    loader.onChange(part, (handle) => maps.set(part, handle.data)),
  );
  return {
    maps,
    release: () => {
      for (const stop of stops) stop();
      for (const part of NATURE_PARTS) loader.release(part);
      grain.release();
      maps.dispose();
    },
  };
}
