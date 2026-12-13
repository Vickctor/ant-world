import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RedFormat,
  RepeatWrapping,
} from 'three/webgpu';
import { tileableNoise } from './tileableNoise';

const GRAIN_SIZE = 256;
/** The grain texture repeats every 48 mm: about one texel per screen pixel in the slice view. */
export const GRAIN_SCALE_PER_MM = 1 / 48;

/** The tileable soil grain both ground materials share the look of (docs/ASSETS.md). */
export function createGrainTexture(): DataTexture {
  const grain = new DataTexture(
    tileableNoise(GRAIN_SIZE, 7, 4, 8),
    GRAIN_SIZE,
    GRAIN_SIZE,
    RedFormat,
  );
  grain.wrapS = RepeatWrapping;
  grain.wrapT = RepeatWrapping;
  grain.minFilter = LinearMipmapLinearFilter;
  grain.magFilter = LinearFilter;
  grain.generateMipmaps = true;
  grain.needsUpdate = true;
  return grain;
}
