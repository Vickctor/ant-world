import type { AssetLoader } from '@view3d/assets/AssetLoader';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeFilmLook, openInFilmLook } from '../../support/filmLook';

/** The film's earth over a network (ADR-0173): even until its pictures come, never black. */
describe('groundScan in the film look', () => {
  beforeEach(openInFilmLook);
  afterEach(() => {
    vi.doUnmock('@view3d/gfx/again');
    vi.restoreAllMocks();
    closeFilmLook();
  });

  async function scanWith(load: (url: string) => Promise<unknown>) {
    const { TextureLoader } = await import('@view3d/gfx/three');
    vi.spyOn(TextureLoader.prototype, 'loadAsync').mockImplementation(load as never);
    // One try is enough here: how it tries again has its own test.
    vi.doMock('@view3d/gfx/again', () => ({ again: (once: () => unknown) => once() }));
    const { groundScan } = await import('@view3d/assets/scanMaps');
    return groundScan({} as AssetLoader, 'soil').maps;
  }

  it('starts with even earth of the mean colour, each part on its own', async () => {
    const maps = await scanWith(() => new Promise(() => {}));
    const { Color } = await import('@view3d/gfx/three');
    const [r, g, b] = (maps.color.value.image as { data: Uint8Array }).data;
    const even = new Color(`rgb(${r}, ${g}, ${b})`);
    expect(even.r).toBeCloseTo(maps.mean[0], 2);
    expect(even.g).toBeCloseTo(maps.mean[1], 2);
    expect(even.b).toBeCloseTo(maps.mean[2], 2);
    expect(new Set([maps.color.value, maps.normal.value, maps.arm.value]).size).toBe(3);
  });

  it('swaps in what comes, and keeps the even part for what does not', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { Texture } = await import('@view3d/gfx/three');
    const picture = new Texture();
    const maps = await scanWith((url) =>
      url.endsWith('soil.webp') ? Promise.resolve(picture) : Promise.reject(new Error('offline')),
    );
    const normal = maps.normal.value;
    await vi.waitFor(() => expect(warn).toHaveBeenCalledTimes(2));
    expect(maps.color.value).toBe(picture);
    expect(maps.normal.value).toBe(normal);
  });
});
