import type { CrowdMeshData } from '../crowd/placeholderAnt';
import type { CrowdAnimation } from '../crowd/SnapshotCrowdWriter';
import type { BufferGeometry, DataTexture, Material, Texture } from '../gfx/three';
import type { ASSET_KINDS } from './assetIds.gen';

/** What an asset becomes in the game. `static` (M1-01) comes later. */
export type AssetKind = 'prop' | 'texture' | 'creature';

type KnownAssets = typeof ASSET_KINDS;

/** A known asset id, optionally narrowed to one kind: `AssetId<'prop'>`. */
export type AssetId<K extends AssetKind = AssetKind> = {
  [I in keyof KnownAssets]: KnownAssets[I] extends K ? I : never;
}[keyof KnownAssets];

/** The kind of a known asset id. */
export type KindOf<I extends AssetId> = KnownAssets[I];

/**
 * `placeholder`: not loaded (yet), or the file was never generated; `ready`: the real asset;
 * `failed`: loading failed, and the placeholder stays.
 */
export type AssetStatus = 'placeholder' | 'ready' | 'failed';

export interface PropLod {
  /** Float attributes in the prop's own space (mm, y up, origin on the ground). */
  readonly geometry: BufferGeometry;
  readonly triangles: number;
}

export interface PropData {
  /** LOD0 first. A placeholder repeats one shape. */
  readonly lods: readonly PropLod[];
  /** Shared: the palette material, or a placeholder colour. Never dispose it. */
  readonly material: Material;
  /** Width, height, depth (mm). */
  readonly size: readonly [number, number, number];
}

/** A rigged model for the crowd renderer: geometry per level of detail and its bone table. */
export interface CreatureData {
  /** LOD0 first, in the bind pose (mm, y up, forward +z); a placeholder repeats one mesh. */
  readonly lods: readonly CrowdMeshData[];
  /** Shared by every view of the creature; the loader owns it. */
  readonly boneTable: DataTexture;
  readonly animation: CrowdAnimation;
  /** Width, height, depth (mm) of LOD0. */
  readonly size: readonly [number, number, number];
}

export interface AssetDataMap {
  readonly prop: PropData;
  readonly texture: Texture;
  readonly creature: CreatureData;
}

export interface AssetHandle<K extends AssetKind = AssetKind> {
  readonly status: AssetStatus;
  readonly data: AssetDataMap[K];
  /** Grows with every change, so a view can tell an old handle from a new one. */
  readonly version: number;
}

export type Unsubscribe = () => void;

/**
 * Loads the game's assets (docs/ASSETS.md, Betöltés a játékban). `get` is synchronous and never
 * throws: until the asset is ready it returns a placeholder built from the manifest, and starts
 * loading. Views swap in the real data on `onChange`. The same mechanism covers a missing
 * asset, progressive loading and, later, reloading during development.
 */
export interface AssetLoader {
  preload(ids: readonly AssetId[], onProgress?: (progress: number) => void): Promise<void>;
  get<I extends AssetId>(id: I): AssetHandle<KindOf<I>>;
  onChange<I extends AssetId>(
    id: I,
    callback: (handle: AssetHandle<KindOf<I>>) => void,
  ): Unsubscribe;
  /** A scanned texture's mean colour (linear), from the manifest; white when it has none. */
  meanOf(id: AssetId<'texture'>): readonly [number, number, number];
  /** A view starts using the asset: it stays loaded until the matching `release`. */
  retain(id: AssetId): void;
  /** Reference-counted: the last release frees the asset's GPU data. */
  release(id: AssetId): void;
}
