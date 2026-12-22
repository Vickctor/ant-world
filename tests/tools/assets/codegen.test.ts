import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { generateAssetIds } from '../../../tools/assets/codegen.ts';
import { assetPaths } from '../../../tools/assets/paths.ts';
import { readScans } from '../../../tools/assets/scans.ts';
import type { SourceAsset, SourceManifest } from '../../../tools/assets/sourceManifest.ts';
import { readSourceManifest } from '../../../tools/assets/sourceManifest.ts';

function propAsset(items: readonly string[]): SourceAsset {
  return {
    recipe: 'recipes/x.py',
    mode: 'generated',
    sourceHash: '0',
    outputs: { model: 'raw/x.glb' },
    items: Object.fromEntries(
      items.map((id) => [
        id,
        {
          kind: 'prop',
          label: id,
          triangles: [3, 2, 1],
          placeholder: { shape: 'box', size: [1, 1, 1], color: '#000000' },
        },
      ]),
    ),
  };
}

describe('generateAssetIds', () => {
  it('lists kinds alphabetically and groups in recipe order', () => {
    const manifest: SourceManifest = {
      version: 1,
      assets: {
        tex: {
          recipe: 'recipes/tex.py',
          mode: 'generated',
          sourceHash: '0',
          outputs: {},
          items: { grain: { kind: 'texture', label: 'grain', filter: 'linear' } },
        },
        food: propAsset(['seed', 'apple']),
      },
    };
    const code = generateAssetIds(manifest);
    expect(code).toContain(
      ["  apple: 'prop',", "  grain: 'texture',", "  seed: 'prop',"].join('\n'),
    );
    expect(code).toContain(["  food: ['seed', 'apple'],", "  tex: ['grain'],"].join('\n'));
    expect(code.endsWith('} as const;\n')).toBe(true);
  });

  it('wraps a group that would pass the line width', () => {
    const items = Array.from({ length: 12 }, (_, i) => `long_item_name_${i}`);
    const code = generateAssetIds({ version: 1, assets: { many: propAsset(items) } });
    expect(code).toContain("  many: [\n    'long_item_name_0',\n");
    for (const line of code.split('\n')) {
      expect(line.length).toBeLessThanOrEqual(100);
    }
  });

  it('matches the committed module', () => {
    const paths = assetPaths();
    expect(readFileSync(paths.codegen, 'utf8')).toBe(
      generateAssetIds(readSourceManifest(paths), Object.keys(readScans(paths)?.textures ?? {})),
    );
  });
});
