import { describe, expect, it } from 'vitest';
import { checkAssets } from '../../tools/assets/check.ts';
import { assetPaths } from '../../tools/assets/paths.ts';

/**
 * The committed raw output against the contract (docs/ASSETS.md), without Blender: the same
 * check `pnpm assets:check` runs in CI, so a stale recipe or a broken export fails the tests.
 */
describe('committed assets', () => {
  it('are fresh, follow the contract and match the generated ids', async () => {
    expect(await checkAssets(assetPaths())).toEqual([]);
  });
});
