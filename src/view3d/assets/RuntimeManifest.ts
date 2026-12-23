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
  /** The photographed light all round (an .hdr; MR-02); null or missing: none. */
  readonly sky?: string | null;
}

export type ManifestEntry = PropEntry | TextureEntry | CreatureEntry;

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

/**
 * A rigged model the crowd renderer draws (the ant): its levels of detail from the .glb, its
 * clips from the baked bone table (docs/ASSETS.md "A hangyatömeg rajzolása").
 */
export interface CreatureEntry {
  readonly kind: 'creature';
  /** The .glb (meshes and skin, no animations); null when not generated yet. */
  readonly url: string | null;
  /** The bone table: RGBA half floats, `table.width` × `table.height`, little-endian. */
  readonly animation: string | null;
  readonly lods: readonly string[];
  readonly triangles: readonly number[];
  /** Bone-table row order (the skeleton contract). */
  readonly bones: readonly string[];
  readonly sockets: readonly string[];
  readonly table: { readonly width: number; readonly height: number; readonly fps: number };
  /** Where each clip sits on the table's x axis. */
  readonly clips: Readonly<Record<string, { readonly start: number; readonly frames: number }>>;
  /** Distance of one walk cycle at scale 1 (mm). */
  readonly strideLength: number;
  /** Where each leg's sole stands in the rest pose, by its bone: the clips were made for it. */
  readonly feet: Readonly<Record<string, readonly [number, number, number]>>;
  readonly placeholder: PlaceholderSpec;
}

/**
 * `nearest`: colour cells (the palette), no mipmaps; `linear`: ordinary images; `tiled`: a
 * scanned surface that repeats (MR-02).
 */
export type TextureFilter = 'nearest' | 'linear' | 'tiled';

export interface TextureEntry {
  readonly kind: 'texture';
  readonly url: string | null;
  readonly filter: TextureFilter;
  /** `data`: numbers, not colours (a normal map); left out: a colour. */
  readonly space?: 'color' | 'data';
  /** A scan's mean colour (linear). */
  readonly mean?: readonly [number, number, number];
  /** The colour a missing texture shows as. */
  readonly placeholder: { readonly color: string };
}
