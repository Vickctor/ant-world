import { texture } from 'three/tsl';
import {
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
  type TextureNode,
} from 'three/webgpu';

/** What a scanned surface is made of: colour, bumps, and occlusion–roughness–metalness. */
export const SCAN_PARTS = ['color', 'normal', 'arm'] as const;
export type ScanPart = (typeof SCAN_PARTS)[number];

const ANISOTROPY = 8;

/**
 * A scan repeats on both sides; `data` holds numbers, not colours. One still on its way is sent to
 * the graphics card when it comes: its loader asks for that.
 */
export function configureTiledTexture(map: Texture, data: boolean): void {
  map.wrapS = RepeatWrapping;
  map.wrapT = RepeatWrapping;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = ANISOTROPY;
  if (!data) map.colorSpace = SRGBColorSpace;
  if (map.image) map.needsUpdate = true;
}

/**
 * A scanned ground's textures, as nodes several materials may read (MR-02). A texture that
 * comes late is swapped in with `set`; the materials stay as they are.
 */
export class ScanMaps {
  readonly color: TextureNode;
  readonly normal: TextureNode;
  readonly arm: TextureNode;
  /** The scan's mean colour (linear): dividing by it leaves the detail alone. */
  readonly mean: readonly [number, number, number];

  constructor(
    maps: Readonly<Record<ScanPart, Texture>>,
    mean: readonly [number, number, number] = [1, 1, 1],
  ) {
    this.color = texture(maps.color);
    this.normal = texture(maps.normal);
    this.arm = texture(maps.arm);
    this.mean = mean;
  }

  set(part: ScanPart, map: Texture): void {
    this[part].value = map;
  }
}
