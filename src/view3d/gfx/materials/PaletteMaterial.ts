import {
  Color,
  DataTexture,
  MeshStandardNodeMaterial,
  NearestFilter,
  SRGBColorSpace,
  type Texture,
} from '../three';

const ROUGHNESS = 0.85;
const PLACEHOLDER_ROUGHNESS = 0.95;

/**
 * Prepares the palette texture (docs/ASSETS.md): lossless cells read with nearest filtering and
 * no mipmaps, so a cell never bleeds into its neighbour. UVs follow glTF (v = 0 at the top), so
 * the image is not flipped.
 */
export function configurePaletteTexture<T extends Texture>(texture: T): T {
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.flipY = false;
  texture.needsUpdate = true;
  return texture;
}

/** The one material every palette-mapped model shares; the asset loader owns it. */
export function createPaletteMaterial(palette: Texture): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ roughness: ROUGHNESS, metalness: 0 });
  material.map = palette;
  material.name = 'palette';
  return material;
}

/** A flat colour for placeholders and missing textures. */
export function createPlaceholderMaterial(color: string): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({
    color: new Color(color),
    roughness: PLACEHOLDER_ROUGHNESS,
    metalness: 0,
  });
  material.name = `placeholder ${color}`;
  return material;
}

/** A 1 × 1 texture of one colour: what a missing texture shows. */
export function createSolidTexture(color: string): DataTexture {
  // getHex gives the sRGB value back; the texture is read as sRGB.
  const hex = new Color(color).getHex();
  const texture = new DataTexture(
    new Uint8Array([(hex >> 16) & 0xff, (hex >> 8) & 0xff, hex & 0xff, 0xff]),
    1,
    1,
  );
  return configurePaletteTexture(texture);
}
