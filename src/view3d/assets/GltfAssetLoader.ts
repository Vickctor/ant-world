import { configurePaletteTexture, createPaletteMaterial } from '../gfx/materials/PaletteMaterial';
import { type Material, type Object3D, SRGBColorSpace, type Texture } from '../gfx/three';
import type {
  AssetHandle,
  AssetId,
  AssetLoader,
  AssetStatus,
  KindOf,
  PropData,
  PropLod,
  Unsubscribe,
} from './AssetLoader';
import type { AssetSource } from './AssetSource';
import type { PlaceholderFactory } from './PlaceholderFactory';
import { UNKNOWN_PLACEHOLDER } from './PlaceholderFactory';
import { extractPropLods } from './propGeometry';
import type { ManifestEntry, RuntimeManifest } from './RuntimeManifest';

/** The shared palette every prop maps onto (docs/ASSETS.md, contract). */
const PALETTE: AssetId<'texture'> = 'palette';
const MISSING_PALETTE_COLOR = '#bdbdbd';

type AnyHandle = AssetHandle<'prop'> | AssetHandle<'texture'>;
type Listener = (handle: AnyHandle) => void;

interface AssetRecord {
  readonly id: string;
  readonly entry: ManifestEntry | undefined;
  handle: AnyHandle;
  refs: number;
  loading: Promise<void> | null;
  /** GPU data this asset owns (freed on the last release); never placeholders or the palette. */
  owned: readonly PropLod[] | Texture | null;
  readonly listeners: Set<Listener>;
}

/**
 * The game's AssetLoader over the runtime manifest (docs/ASSETS.md). Props come from .glb files
 * (one file may hold several props, loaded once), get the shared palette material, and are
 * flattened to plain float geometry. Until an asset is ready, or when it is missing or fails,
 * `get` returns the PlaceholderFactory's stand-in; the swap is announced on `onChange`.
 */
export class GltfAssetLoader implements AssetLoader {
  readonly #manifest: RuntimeManifest;
  readonly #source: AssetSource;
  readonly #placeholders: PlaceholderFactory;
  readonly #records = new Map<string, AssetRecord>();
  readonly #files = new Map<string, Promise<Object3D>>();
  #palette: Promise<Material> | null = null;
  #disposed = false;

  constructor(manifest: RuntimeManifest, source: AssetSource, placeholders: PlaceholderFactory) {
    this.#manifest = manifest;
    this.#source = source;
    this.#placeholders = placeholders;
  }

  get manifest(): RuntimeManifest {
    return this.#manifest;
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
        } else {
          const texture = await this.#source.texture(url);
          if (entry.filter === 'nearest') {
            configurePaletteTexture(texture);
          } else {
            texture.colorSpace = SRGBColorSpace;
          }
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

  #finish(record: AssetRecord, owned: readonly PropLod[] | Texture, data: PropData | Texture) {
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
        return createPaletteMaterial(texture);
      });
    }
    return this.#palette;
  }

  #placeholderOf(record: AssetRecord): PropData | Texture {
    const { entry } = record;
    if (entry?.kind === 'texture') {
      return this.#placeholders.texture(entry.placeholder.color);
    }
    return this.#placeholders.prop(record.id, entry?.placeholder ?? UNKNOWN_PLACEHOLDER);
  }

  #set(record: AssetRecord, status: AssetStatus, data: PropData | Texture): void {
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

function disposeOwned(owned: readonly PropLod[] | Texture): void {
  if (Array.isArray(owned)) {
    for (const lod of owned) lod.geometry.dispose();
  } else {
    (owned as Texture).dispose();
  }
}
