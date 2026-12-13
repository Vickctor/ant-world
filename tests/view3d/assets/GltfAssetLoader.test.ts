import type { AssetId } from '@view3d/assets/AssetLoader';
import type { AssetSource } from '@view3d/assets/AssetSource';
import { GltfAssetLoader } from '@view3d/assets/GltfAssetLoader';
import { PlaceholderFactory } from '@view3d/assets/PlaceholderFactory';
import type { PropEntry, RuntimeManifest } from '@view3d/assets/RuntimeManifest';
import {
  BufferGeometry,
  DataTexture,
  Float32BufferAttribute,
  Group,
  Mesh,
  type MeshStandardNodeMaterial,
  NearestFilter,
  type Object3D,
  type Texture,
} from '@view3d/gfx/three';
import { afterEach, describe, expect, it, vi } from 'vitest';

function prop(url: string | null, id: string): PropEntry {
  return {
    kind: 'prop',
    url,
    lods: [`${id}_LOD0`, `${id}_LOD1`, `${id}_LOD2`],
    triangles: [3, 2, 1],
    placeholder: { shape: 'ellipsoid', size: [4, 2, 3], color: '#857f77' },
  };
}

function manifest(paletteUrl: string | null = 'tex/palette.png'): RuntimeManifest {
  return {
    version: 1,
    assets: {
      palette: {
        kind: 'texture',
        url: paletteUrl,
        filter: 'nearest',
        placeholder: { color: '#808080' },
      },
      pebble: prop('models/props.glb', 'pebble'),
      soil_pellet: prop('models/props.glb', 'soil_pellet'),
      honeydew_drop: prop(null, 'honeydew_drop'),
      waste: prop('models/broken.glb', 'waste'),
    },
    groups: {},
  };
}

/** A triangle per level, scaled by the node, so the loader must bake the node transform. */
function propScene(ids: readonly string[]): Object3D {
  const scene = new Group();
  for (const id of ids) {
    for (let level = 0; level < 3; level++) {
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
      geometry.setAttribute('normal', new Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
      geometry.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2));
      geometry.setIndex([0, 1, 2]);
      const mesh = new Mesh(geometry);
      mesh.name = `${id}_LOD${level}`;
      mesh.scale.set(2, 3, 1);
      scene.add(mesh);
    }
  }
  return scene;
}

class FakeSource implements AssetSource {
  readonly models: string[] = [];
  readonly textures: string[] = [];

  manifest(): Promise<RuntimeManifest> {
    return Promise.resolve(manifest());
  }

  model(url: string): Promise<Object3D> {
    this.models.push(url);
    if (url.includes('broken')) {
      return Promise.reject(new Error('404'));
    }
    return Promise.resolve(propScene(['pebble', 'soil_pellet']));
  }

  texture(url: string): Promise<Texture> {
    this.textures.push(url);
    return Promise.resolve(new DataTexture(new Uint8Array(4), 1, 1));
  }

  binary(url: string): Promise<ArrayBuffer> {
    return Promise.reject(new Error(`no binary in this fake: ${url}`));
  }
}

function setup(paletteUrl?: string | null) {
  const source = new FakeSource();
  const placeholders = new PlaceholderFactory();
  const loader = new GltfAssetLoader(manifest(paletteUrl), source, placeholders);
  return { source, placeholders, loader };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('GltfAssetLoader', () => {
  it('shows the placeholder first, then swaps in the model and tells listeners', async () => {
    const { loader } = setup();
    const changes: string[] = [];
    loader.onChange('pebble', (handle) => changes.push(handle.status));

    const first = loader.get('pebble');
    expect(first.status).toBe('placeholder');
    expect(first.data).toBe(loader.placeholderOf('pebble'));

    await loader.preload(['pebble']);
    const ready = loader.get('pebble');
    expect(changes).toEqual(['ready']);
    expect(ready.status).toBe('ready');
    expect(ready.version).toBeGreaterThan(first.version);
    expect(ready.data.lods.map((lod) => lod.triangles)).toEqual([1, 1, 1]);
    // The node's scale is baked into the geometry.
    expect(ready.data.size[0]).toBeCloseTo(2, 6);
    expect(ready.data.size[1]).toBeCloseTo(3, 6);
  });

  it('gives every prop the shared palette material, read with nearest filtering', async () => {
    const { loader, source } = setup();
    await loader.preload(['pebble', 'soil_pellet']);
    const pebble = loader.get('pebble').data;
    const pellet = loader.get('soil_pellet').data;
    expect(pebble.material).toBe(pellet.material);
    expect(pebble.material.name).toBe('palette');
    const map = (pebble.material as MeshStandardNodeMaterial).map;
    expect(map?.magFilter).toBe(NearestFilter);
    expect(map?.flipY).toBe(false);
    expect(source.textures).toEqual(['tex/palette.png']);
  });

  it('loads a file shared by several props once', async () => {
    const { loader, source } = setup();
    await loader.preload(['pebble', 'soil_pellet']);
    expect(source.models).toEqual(['models/props.glb']);
  });

  it('keeps the placeholder of an asset that was never generated', async () => {
    const { loader, source } = setup();
    await loader.preload(['honeydew_drop']);
    const handle = loader.get('honeydew_drop');
    expect(handle.status).toBe('placeholder');
    expect(handle.data.size).toEqual([4, 2, 3]);
    expect(source.models).toEqual([]);
  });

  it('marks a failed load and keeps the placeholder', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { loader } = setup();
    await loader.preload(['waste']);
    const handle = loader.get('waste');
    expect(handle.status).toBe('failed');
    expect(handle.data).toBe(loader.placeholderOf('waste'));
    expect(warn).toHaveBeenCalledOnce();
  });

  it('shows an asset the manifest does not know as a grey box', () => {
    const { loader } = setup();
    const handle = loader.get('dead_insect');
    expect(handle.status).toBe('placeholder');
    expect(handle.data.size).toEqual([2, 2, 2]);
    expect(loader.get('unknown_thing' as AssetId<'prop'>).data.size).toEqual([2, 2, 2]);
  });

  it('leaves props grey, not broken, when the palette is missing', async () => {
    const { loader } = setup(null);
    await loader.preload(['pebble']);
    const handle = loader.get('pebble');
    expect(handle.status).toBe('ready');
    const map = (handle.data.material as MeshStandardNodeMaterial).map as DataTexture;
    expect(Array.from(map.image.data as Uint8Array)).toEqual([189, 189, 189, 255]);
  });

  it('frees the model on the last release and loads it again on demand', async () => {
    const { loader, source } = setup();
    loader.retain('pebble');
    loader.retain('pebble');
    await loader.preload(['pebble']);
    let freed = 0;
    for (const lod of loader.get('pebble').data.lods) {
      lod.geometry.addEventListener('dispose', () => freed++);
    }

    loader.release('pebble');
    expect(freed).toBe(0);
    loader.release('pebble');
    expect(freed).toBe(3);
    expect(loader.get('pebble').status).toBe('placeholder');

    await loader.preload(['pebble']);
    expect(loader.get('pebble').status).toBe('ready');
    expect(source.models).toEqual(['models/props.glb']);
  });

  it('stops listening on unsubscribe and drops late results after dispose', async () => {
    const { loader } = setup();
    const changes: string[] = [];
    const stop = loader.onChange('pebble', (handle) => changes.push(handle.status));
    stop();
    await loader.preload(['pebble']);
    expect(changes).toEqual([]);

    const late = setup();
    const pending = late.loader.preload(['soil_pellet']);
    late.loader.dispose();
    await pending;
    expect(late.loader.get('soil_pellet').status).toBe('placeholder');
  });
});
