import { DataTexture, DataUtils, HalfFloatType, NearestFilter, RGBAFormat } from 'three/webgpu';

/**
 * The bone table as an RGBA16F texture: x = frame, y = bone × 2 (rotation row, translation
 * row). Read with `textureLoad` (no filtering), which WebGL 2 supports without extensions.
 */
export function createBoneTableTexture(
  texels: Float32Array,
  width: number,
  height: number,
): DataTexture {
  if (texels.length !== width * height * 4) {
    throw new RangeError(`Bone table has ${texels.length} floats, expected ${width * height * 4}`);
  }
  const half = new Uint16Array(texels.length);
  for (let i = 0; i < texels.length; i++) {
    half[i] = DataUtils.toHalfFloat(texels[i] ?? 0);
  }
  const texture = new DataTexture(half, width, height, RGBAFormat, HalfFloatType);
  texture.minFilter = NearestFilter;
  texture.magFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}
