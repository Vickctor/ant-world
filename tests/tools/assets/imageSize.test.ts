import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pngSize, webpSize } from '../../../tools/assets/imageSize.ts';
import { assetPaths } from '../../../tools/assets/paths.ts';

describe('pngSize', () => {
  it('reads the committed palette as 128 × 128', () => {
    const bytes = readFileSync(join(assetPaths().raw, 'palette.png'));
    expect(pngSize(bytes)).toEqual([128, 128]);
  });

  it('returns null for anything else', () => {
    expect(pngSize(new Uint8Array(32))).toBeNull();
    expect(pngSize(new TextEncoder().encode('{"not": "a png"}'))).toBeNull();
  });
});

describe('webpSize', () => {
  it('reads the committed garden backdrop as 1024 × 512', () => {
    const bytes = readFileSync(join(assetPaths().raw, 'garden_backdrop.webp'));
    expect(webpSize(bytes)).toEqual([1024, 512]);
  });

  it('returns null for anything else', () => {
    expect(webpSize(readFileSync(join(assetPaths().raw, 'palette.png')))).toBeNull();
    expect(webpSize(new Uint8Array(64))).toBeNull();
  });
});
