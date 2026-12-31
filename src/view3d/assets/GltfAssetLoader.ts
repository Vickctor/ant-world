import type { ClipRange } from '../crowd/antRig';
import { loadSculpt } from '../crowd/antSculpt';
import { crowdClips } from '../crowd/crowdClips';
import { createBoneTableTexture } from '../gfx/BoneTableTexture';
import { configurePaletteTexture } from '../gfx/materials/PaletteMaterial';
import { createNatureMaterial } from '../gfx/realistic/NatureMaterial';
import { configureTiledTexture } from '../gfx/realistic/ScanMaps';
import {
  type DataTexture,
  type Material,
  type Object3D,
  SRGBColorSpace,
  type Texture,
} from '../gfx/three';
import type {
  AssetHandle,
  AssetId,
  AssetLoader,
  AssetStatus,
  CreatureData,
  KindOf,
  PropData,
  PropLod,
  Unsubscribe,
} from './AssetLoader';
import type { AssetSource } from './AssetSource';
import { creatureLods } from './creatureLods';
import type { PlaceholderFactory } from './PlaceholderFactory';
import { boundsOf, UNKNOWN_PLACEHOLDER } from './PlaceholderFactory';
import { extractPropLods } from './propGeometry';
import type {
  CreatureEntry,
  ManifestEntry,
  RuntimeManifest,
  TextureEntry,
} from './RuntimeManifest';
import { type NatureHandle, natureMaps } from './scanMaps';
import { TurnQueue } from './TurnQueue';

/** The shared palette every prop maps onto (docs/ASSETS.md, contract). */
const PALETTE: AssetId<'texture'> = 'palette';
const MISSING_PALETTE_COLOR = '#bdbdbd';
const WHITE = [1, 1, 1] as const;

type AnyHandle = AssetHandle<'prop'> | AssetHandle<'texture'> | AssetHandle<'creature'>;
type AnyData = PropData | Texture | CreatureData;
/** GPU data an asset owns: prop geometry, a texture, or a creature's bone table. */
type Owned = readonly PropLod[] | Texture | DataTexture;
type Listener = (handle: AnyHandle) => void;

interface AssetRecord {
  readonly id: string;
  readonly entry: ManifestEntry | undefined;
  handle: AnyHandle;
  refs: number;
  loading: Promise<void> | null;
  /** GPU data this asset owns (freed on the last release); never placeholders or the palette. */
  owned: Owned | null;
  readonly listeners: Set<Listener>;
}

/**
 * The game's AssetLoader over the runtime manifest (docs/ASSETS.md). Props come from .glb files
 * (one file may hold several props, loaded once), get the shared palette material, and are
 * flattened to plain float geometry. A creature's levels of detail become crowd meshes, and its
 * baked bone table a texture. Until an asset is ready, or when it is missing or fails,
 * `get` returns the PlaceholderFactory's stand-in; the swap is announced on `onChange`.
 */
export class GltfAssetLoader implements AssetLoader {
  readonly #manifest: RuntimeManifest;
  readonly #source: AssetSource;
  readonly #placeholders: PlaceholderFactory;
  readonly #records = new Map<string, AssetRecord>();
  readonly #files = new Map<string, Promise<Object3D>>();
  /** The creatures' shells take tens of milliseconds each. */
  readonly #heavy = new TurnQueue();
  #palette: Promise<Material> | null = null;
  #nature: NatureHandle | null = null;
  #disposed = false;
  /** Set before the first prop is asked for: they are drawn without their grain (ADR-0151). */
  plainProps = false;

  constructor(manifest: RuntimeManifest, source: AssetSource, placeholders: PlaceholderFactory) {
    this.#manifest = manifest;
    this.#source = source;
    this.#placeholders = placeholders;
  }

  get manifest(): RuntimeManifest {
    return this.#manifest;
  }

  /** Nothing asked for is on its way. */
  get idle(): boolean {
    for (const { loading } of this.#records.values()) if (loading) return false;
    return true;
  }

  get<I extends AssetId>(id: I): AssetHandle<KindOf<I>> {
    const record = this.#record(id);
    if (record.handle.status === 'placeholder' && !record.loading) {
      this.#load(record);
    }
    return record.handle as AssetHandle<KindOf<I>>;
  }

  async preload(ids: readonly AssetId[], onProgress?: (progress: number) => void): Promise<void> {
    let done = 0;
    await Promise.all(
      ids.map(async (id) => {
        const record = this.#record(id);
        await (record.loading ?? this.#load(record));
        done++;
        onProgress?.(done / ids.length);
      }),
    );
  }

  onChange<I extends AssetId>(
    id: I,
    callback: (handle: AssetHandle<KindOf<I>>) => void,
  ): Unsubscribe {
    const listener = callback as Listener;
    const record = this.#record(id);
    record.listeners.add(listener);
    return () => {
      record.listeners.delete(listener);
    };
  }

  meanOf(id: AssetId<'texture'>): readonly [number, number, number] {
    const entry = this.#record(id).entry;
    return (entry?.kind === 'texture' && entry.mean) || WHITE;
  }

  retain(id: AssetId): void {
    this.#record(id).refs++;
  }

  release(id: AssetId): void {
    const record = this.#record(id);
    record.refs = Math.max(0, record.refs - 1);
    if (record.refs === 0 && record.owned && !record.loading) {
      this.#free(record);
      this.#set(record, 'placeholder', this.#placeholderOf(record));
    }
  }

  /** The stand-in of an asset, whatever its status (the asset viewer compares the two). */
  placeholderOf(id: AssetId<'prop'>): PropData {
    return this.#placeholderOf(this.#record(id)) as PropData;
  }

  dispose(): void {
    this.#disposed = true;
    this.#nature?.release();
    this.#nature = null;
    for (const record of this.#records.values()) {
      this.#free(record);
      record.listeners.clear();
    }
    this.#records.clear();
    this.#files.clear();
    this.#palette?.then((material) => material.dispose());
    this.#palette = null;
  }

  // -- loading ----------------------------------------------------------------------------------

  #record(id: string): AssetRecord {
    let record = this.#records.get(id);
    if (!record) {
      const entry = this.#manifest.assets[id];
      record = {
        id,
        entry,
        handle: { status: 'placeholder', data: null as never, version: 0 },
        refs: 0,
        loading: null,
        owned: null,
        listeners: new Set(),
      };
      record.handle = {
        status: 'placeholder',
        data: this.#placeholderOf(record),
        version: 0,
      } as AnyHandle;
      this.#records.set(id, record);
    }
    return record;
  }

  #load(record: AssetRecord): Promise<void> {
    const { entry } = record;
    if (!entry?.url) {
      // Unknown, or declared but never generated: the placeholder is all there is.
      this.#set(record, 'failed', this.#placeholderOf(record));
      return Promise.resolve();
    }
    const url = entry.url;
    const task = (async () => {
      try {
        if (entry.kind === 'prop') {
          const [scene, material] = await Promise.all([this.#file(url), this.#paletteMaterial()]);
          const lods = extractPropLods(scene, entry.lods);
          const box = lods[0]?.geometry.boundingBox;
          const size: [number, number, number] = box
            ? [box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z]
            : [...entry.placeholder.size];
          this.#finish(record, lods, { lods, material, size });
        } else if (entry.kind === 'creature') {
          const data = await this.#creature(record.id, entry, url);
          this.#finish(record, data.boneTable, data);
        } else {
          const texture = await this.#source.texture(url, entry.filter !== 'nearest');
          configureTexture(texture, entry);
          this.#finish(record, texture, texture);
        }
      } catch (error) {
        console.warn(`Asset ${record.id} failed to load; keeping its placeholder`, error);
        this.#set(record, 'failed', this.#placeholderOf(record));
      } finally {
        record.loading = null;
      }
    })();
    record.loading = task;
    return task;
  }

  async #creature(id: string, entry: CreatureEntry, url: string): Promise<CreatureData> {
    if (!entry.animation) {
      throw new Error('the bone table is missing');
    }
    const [scene, bytes] = await Promise.all([
      this.#file(url),
      this.#source.binary(entry.animation),
    ]);
    await loadSculpt();
    const lods = await this.#heavy.run(() => creatureLods(id, scene, entry));
    const { width, height, fps } = entry.table;
    const boneTable = createBoneTableTexture(new Uint16Array(bytes), width, height);
    let clips: ClipRange[];
    try {
      clips = crowdClips(entry.clips);
    } catch (error) {
      boneTable.dispose();
      throw error;
    }
    return {
      lods,
      boneTable,
      animation: { clips, strideMm: entry.strideLength, fps },
      size: boundsOf(lods[0]?.positions ?? new Float32Array()),
    };
  }

  #finish(record: AssetRecord, owned: Owned, data: AnyData) {
    if (this.#disposed) {
      disposeOwned(owned);
      return;
    }
    record.owned = owned;
    this.#set(record, 'ready', data);
  }

  #file(url: string): Promise<Object3D> {
    let file = this.#files.get(url);
    if (!file) {
      file = this.#source.model(url);
      this.#files.set(url, file);
      file.catch(() => this.#files.delete(url));
    }
    return file;
  }

  /** The palette material, made once; a missing palette leaves the props grey, not broken. */
  #paletteMaterial(): Promise<Material> {
    if (!this.#palette) {
      const record = this.#record(PALETTE);
      record.refs++;
      this.#palette = (record.loading ?? this.#load(record)).then(() => {
        const texture =
          record.handle.status === 'ready'
            ? (record.handle.data as Texture)
            : this.#placeholders.texture(MISSING_PALETTE_COLOR);
        this.#nature = natureMaps(this, texture, this.plainProps);
        return createNatureMaterial(this.#nature.maps);
      });
    }
    return this.#palette;
  }

  #placeholderOf(record: AssetRecord): AnyData {
    const { entry } = record;
    if (entry?.kind === 'texture') {
      const { color } = entry.placeholder;
      if (entry.filter !== 'tiled') return this.#placeholders.texture(color);
      return this.#placeholders.scan(record.id, color, entry.space === 'data');
    }
    if (entry?.kind === 'creature') {
      return this.#placeholders.creature();
    }
    return this.#placeholders.prop(record.id, entry?.placeholder ?? UNKNOWN_PLACEHOLDER);
  }

  #set(record: AssetRecord, status: AssetStatus, data: AnyData): void {
    record.handle = { status, data, version: record.handle.version + 1 } as AnyHandle;
    for (const listener of record.listeners) {
      listener(record.handle);
    }
  }

  #free(record: AssetRecord): void {
    if (record.owned) {
      disposeOwned(record.owned);
      record.owned = null;
    }
  }
}

function configureTexture(texture: Texture, entry: TextureEntry): void {
  if (entry.filter === 'nearest') configurePaletteTexture(texture);
  else if (entry.filter === 'tiled') configureTiledTexture(texture, entry.space === 'data');
  else texture.colorSpace = SRGBColorSpace;
}

function disposeOwned(owned: Owned): void {
  if (Array.isArray(owned)) {
    for (const lod of owned) lod.geometry.dispose();
  } else {
    (owned as Texture).dispose();
  }
}
