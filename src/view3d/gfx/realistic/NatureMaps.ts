import { texture } from 'three/tsl';
import { DataTexture, RGBAFormat, type Texture, type TextureNode } from 'three/webgpu';
import type { ScanMaps } from './ScanMaps';
import { PALETTE_CELLS, surfaceImages } from './surfaceTable';

/** The parts of `NatureMaps` that load apart from the palette. */
export type NaturePart = 'foliage' | 'bark';

/**
 * What everything that grew or lies in the garden is drawn from (MR-04): the palette, the table
 * of what its cells are made of, the leaves' atlas, the bark's tile and the grain of the scanned
 * ground. One set, shared by all their materials; a texture that comes late is swapped in.
 */
export class NatureMaps {
  readonly palette: TextureNode;
  /** Roughness, grain, light through, plant. */
  readonly skin: TextureNode;
  /** Bark, falling leaves, moss, scars. */
  readonly wood: TextureNode;
  /** Tone, outline, light through (tools/art/surfaces/foliage.py). */
  readonly foliage: TextureNode;
  /** Slope across and along, height (tools/art/surfaces/bark.py). */
  readonly bark: TextureNode;
  readonly grain: ScanMaps;

  constructor(palette: Texture, foliage: Texture, bark: Texture, grain: ScanMaps) {
    const { skin, wood } = surfaceImages();
    this.palette = texture(palette);
    this.skin = texture(cells(skin));
    this.wood = texture(cells(wood));
    this.foliage = texture(foliage);
    this.bark = texture(bark);
    this.grain = grain;
  }

  set(part: NaturePart, map: Texture): void {
    this[part].value = map;
  }

  /** The table's textures; the others are the loader's. */
  dispose(): void {
    this.skin.value.dispose();
    this.wood.value.dispose();
  }
}

function cells(image: Uint8Array): DataTexture {
  const map = new DataTexture(image, PALETTE_CELLS, PALETTE_CELLS, RGBAFormat);
  map.needsUpdate = true;
  return map;
}
