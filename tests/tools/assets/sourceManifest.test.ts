import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { assetStatuses, checkAssets } from '../../../tools/assets/check.ts';
import { type AssetPaths, assetPaths } from '../../../tools/assets/paths.ts';
import {
  formatJson,
  readSourceManifest,
  type SourceManifest,
  sourceHash,
  writeSourceManifest,
} from '../../../tools/assets/sourceManifest.ts';

const REPO = assetPaths();

/** A throwaway copy of what decides freshness: recipes, pipeline, version, manifest, raw. */
function copyAssetSources(): AssetPaths {
  const root = mkdtempSync(join(tmpdir(), 'hv-assets-'));
  const paths = assetPaths(root);
  const skipCaches = (source: string): boolean => !source.includes('__pycache__');
  cpSync(REPO.recipes, paths.recipes, { recursive: true, filter: skipCaches });
  cpSync(REPO.pipeline, paths.pipeline, { recursive: true, filter: skipCaches });
  cpSync(REPO.raw, paths.raw, { recursive: true });
  cpSync(REPO.versionFile, paths.versionFile);
  cpSync(REPO.manifest, paths.manifest);
  return paths;
}

function states(paths: AssetPaths): Record<string, string> {
  return Object.fromEntries(assetStatuses(paths).map((status) => [status.id, status.state]));
}

function append(file: string, text: string): void {
  writeFileSync(file, readFileSync(file, 'utf8') + text);
}

const ALL_STALE = {
  ant_queen: 'stale',
  ant_worker: 'stale',
  backdrop: 'stale',
  brood: 'stale',
  forest_bushes: 'stale',
  forest_deadwood: 'stale',
  forest_litter: 'stale',
  forest_saplings: 'stale',
  forest_trees: 'stale',
  fruit: 'stale',
  garden_props: 'stale',
  palette: 'stale',
  prey_beetle: 'stale',
  prey_carabus: 'stale',
  prey_caterpillar: 'stale',
  prey_dead: 'stale',
  prey_elater: 'stale',
  prey_grub: 'stale',
  prey_larva: 'stale',
  prey_nymph: 'stale',
  prey_rare: 'stale',
  prey_spider: 'stale',
  props: 'stale',
};

describe('asset freshness (sourceHash)', () => {
  let paths: AssetPaths;

  beforeEach(() => {
    paths = copyAssetSources();
  });

  afterEach(() => {
    rmSync(paths.root, { recursive: true, force: true });
  });

  it('finds the committed generations fresh', () => {
    expect(states(paths)).toEqual({
      ant_queen: 'fresh',
      ant_worker: 'fresh',
      backdrop: 'fresh',
      brood: 'fresh',
      forest_bushes: 'fresh',
      forest_deadwood: 'fresh',
      forest_litter: 'fresh',
      forest_saplings: 'fresh',
      forest_trees: 'fresh',
      fruit: 'fresh',
      garden_props: 'fresh',
      palette: 'fresh',
      prey_beetle: 'fresh',
      prey_carabus: 'fresh',
      prey_caterpillar: 'fresh',
      prey_dead: 'fresh',
      prey_elater: 'fresh',
      prey_grub: 'fresh',
      prey_larva: 'fresh',
      prey_nymph: 'fresh',
      prey_rare: 'fresh',
      prey_spider: 'fresh',
      props: 'fresh',
    });
  });

  it('flags only the asset whose recipe changed', async () => {
    append(join(paths.recipes, 'props.py'), '\n# tweak\n');
    expect(states(paths)).toEqual({
      ant_queen: 'fresh',
      ant_worker: 'fresh',
      backdrop: 'fresh',
      brood: 'fresh',
      forest_bushes: 'fresh',
      forest_deadwood: 'fresh',
      forest_litter: 'fresh',
      forest_saplings: 'fresh',
      forest_trees: 'fresh',
      fruit: 'fresh',
      garden_props: 'fresh',
      palette: 'fresh',
      prey_beetle: 'fresh',
      prey_carabus: 'fresh',
      prey_caterpillar: 'fresh',
      prey_dead: 'fresh',
      prey_elater: 'fresh',
      prey_grub: 'fresh',
      prey_larva: 'fresh',
      prey_nymph: 'fresh',
      prey_rare: 'fresh',
      prey_spider: 'fresh',
      props: 'stale',
    });
    const problems = await checkAssets(paths);
    expect(problems.some((line) => line.includes('`pnpm assets:gen props`'))).toBe(true);
  });

  it('flags every generated asset when hvart, the runner or the Blender version changes', () => {
    append(join(paths.hvart, 'palette.py'), '\n');
    expect(states(paths)).toEqual(ALL_STALE);

    paths = copyAssetSources();
    append(join(paths.pipeline, 'run.py'), '\n');
    expect(states(paths)).toEqual(ALL_STALE);

    paths = copyAssetSources();
    writeFileSync(paths.versionFile, '5.4\n');
    expect(states(paths)).toEqual(ALL_STALE);
  });

  it('ignores line endings and Python caches', () => {
    const before = sourceHash(paths, 'props');
    const recipe = join(paths.recipes, 'props.py');
    writeFileSync(recipe, readFileSync(recipe, 'utf8').replace(/\n/g, '\r\n'));
    writeFileSync(join(paths.hvart, '__pycache__.py.cache'), 'not python');
    expect(sourceHash(paths, 'props')).toBe(before);
  });

  it('tells missing, orphan and adopted assets apart', () => {
    writeFileSync(join(paths.recipes, 'leaves.py'), 'def build(ctx):\n    pass\n');
    const manifest = readSourceManifest(paths);
    const props = manifest.assets.props;
    if (!props) throw new Error('props missing from the manifest');
    const changed: SourceManifest = {
      version: 1,
      assets: {
        ...manifest.assets,
        props: { ...props, mode: 'adopted', sourceHash: 'hand edited' },
        moss: { ...props, recipe: 'recipes/moss.py' },
      },
    };
    writeSourceManifest(paths, changed);
    expect(states(paths)).toEqual({
      ant_queen: 'fresh',
      ant_worker: 'fresh',
      backdrop: 'fresh',
      brood: 'fresh',
      forest_bushes: 'fresh',
      forest_deadwood: 'fresh',
      forest_litter: 'fresh',
      forest_saplings: 'fresh',
      forest_trees: 'fresh',
      fruit: 'fresh',
      garden_props: 'fresh',
      leaves: 'missing',
      moss: 'orphan',
      palette: 'fresh',
      prey_beetle: 'fresh',
      prey_carabus: 'fresh',
      prey_caterpillar: 'fresh',
      prey_dead: 'fresh',
      prey_elater: 'fresh',
      prey_grub: 'fresh',
      prey_larva: 'fresh',
      prey_nymph: 'fresh',
      prey_rare: 'fresh',
      prey_spider: 'fresh',
      props: 'adopted',
    });
  });

  it('skips recipe helpers that start with an underscore', () => {
    writeFileSync(join(paths.recipes, '_shared.py'), 'X = 1\n');
    expect(Object.keys(states(paths))).toEqual([
      'ant_queen',
      'ant_worker',
      'backdrop',
      'brood',
      'forest_bushes',
      'forest_deadwood',
      'forest_litter',
      'forest_saplings',
      'forest_trees',
      'fruit',
      'garden_props',
      'palette',
      'prey_beetle',
      'prey_carabus',
      'prey_caterpillar',
      'prey_dead',
      'prey_elater',
      'prey_grub',
      'prey_larva',
      'prey_nymph',
      'prey_rare',
      'prey_spider',
      'props',
    ]);
  });
});

describe('formatJson', () => {
  it('breaks an array of plain values over lines when it would pass 100 columns', () => {
    const names = Array.from({ length: 12 }, (_, i) => `bone_${i}`);
    const json = formatJson({ short: names.slice(0, 3), long: names });
    expect(json.split('\n')[1]).toBe('  "short": ["bone_0", "bone_1", "bone_2"],');
    expect(json.split('\n')[2]).toBe('  "long": [');
    expect(json.split('\n')[3]).toBe('    "bone_0",');
    expect(JSON.parse(json)).toEqual({ short: names.slice(0, 3), long: names });
  });

  it('writes JSON the way Biome formats it', () => {
    const json = formatJson({
      version: 1,
      sizes: [1.5, 2, 3],
      empty: {},
      skipped: undefined,
      nested: { list: [{ a: 'x' }], flag: true },
    });
    expect(json).toBe(
      [
        '{',
        '  "version": 1,',
        '  "sizes": [1.5, 2, 3],',
        '  "empty": {},',
        '  "nested": {',
        '    "list": [',
        '      {',
        '        "a": "x"',
        '      }',
        '    ],',
        '    "flag": true',
        '  }',
        '}',
        '',
      ].join('\n'),
    );
    expect(JSON.parse(json)).toEqual({
      version: 1,
      sizes: [1.5, 2, 3],
      empty: {},
      nested: { list: [{ a: 'x' }], flag: true },
    });
  });

  it('round-trips the committed manifest byte for byte', () => {
    const text = readFileSync(REPO.manifest, 'utf8');
    expect(formatJson(JSON.parse(text))).toBe(text);
  });
});
