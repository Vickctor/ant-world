/**
 * public/assets/manifest.json: what the game can load, written by `pnpm assets:build`
 * (tools/assets/build.ts, which imports these types). Every declared asset is listed, also one
 * whose file is missing: then `url` is null, and the loader shows its placeholder.
 */
export interface RuntimeManifest {
  readonly version: 1;
  readonly assets: Readonly<Record<string, ManifestEntry>>;
  /** Assets generated together (a recipe), e.g. `props` → its items; the viewer shows groups. */
  readonly groups: Readonly<Record<string, readonly string[]>>;
}

export type ManifestEntry = PropEntry | TextureEntry;

export type PlaceholderShape = 'box' | 'ellipsoid';

/** What the PlaceholderFactory builds while the real asset is missing or loading. */
export interface PlaceholderSpec {
  readonly shape: PlaceholderShape;
  /** Width, height, depth in mm (x, y up, z forward). */
  readonly size: readonly [number, number, number];
  /** sRGB `#rrggbb`. */
  readonly color: string;
}

export interface PropEntry {
  readonly kind: 'prop';
  /** Relative to the manifest; null when the model has not been generated yet. */
  readonly url: string | null;
  /** Node names in the .glb, LOD0 first. */
  readonly lods: readonly string[];
  readonly triangles: readonly number[];
  readonly placeholder: PlaceholderSpec;
}

/** `nearest`: colour cells (the palette), no mipmaps; `linear`: ordinary images. */
export type TextureFilter = 'nearest' | 'linear';

export interface TextureEntry {
  readonly kind: 'texture';
  readonly url: string | null;
  readonly filter: TextureFilter;
  /** The colour a missing texture shows as. */
  readonly placeholder: { readonly color: string };
}
