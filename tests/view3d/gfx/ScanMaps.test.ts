import { configureTiledTexture } from '@view3d/gfx/realistic/ScanMaps';
import { DataTexture, RepeatWrapping, SRGBColorSpace, Texture } from '@view3d/gfx/three';
import { describe, expect, it } from 'vitest';

describe('configureTiledTexture', () => {
  it('sends a loaded picture to the graphics card, repeating', () => {
    const map = new DataTexture(new Uint8Array(4), 1, 1);
    const before = map.version;
    configureTiledTexture(map, false);
    expect(map.version).toBeGreaterThan(before);
    expect(map.wrapS).toBe(RepeatWrapping);
    expect(map.colorSpace).toBe(SRGBColorSpace);
  });

  it('does not send one that has not come yet', () => {
    const map = new Texture();
    configureTiledTexture(map, true);
    expect(map.version).toBe(0);
    expect(map.wrapT).toBe(RepeatWrapping);
  });
});
