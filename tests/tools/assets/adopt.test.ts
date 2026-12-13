import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RecipeResult, RecipeRun } from '../../../tools/assets/gen.ts';
import { type AssetPaths, assetPaths } from '../../../tools/assets/paths.ts';
import { readSourceManifest } from '../../../tools/assets/sourceManifest.ts';

/** What the fake Blender returns: the ant's parts and the runs it was asked for. */
const blender = vi.hoisted(() => ({
  parts: {} as Record<string, string>,
  runs: [] as { mode: string; owners?: unknown }[],
  fail: null as string | null,
}));

vi.mock('../../../tools/assets/gen.ts', async (original) => {
  const actual = await original<typeof import('../../../tools/assets/gen.ts')>();
  return {
    ...actual,
    runRecipe: async (
      paths: AssetPaths,
      _binary: unknown,
      assetId: string,
      run: RecipeRun,
    ): Promise<RecipeResult> => {
      blender.runs.push({ mode: run.mode, owners: run.owners });
      if (blender.fail) throw new Error(blender.fail);
      const entry = readSourceManifest(paths).assets[assetId];
      return {
        asset: assetId,
        outputs: {
          model: join(paths.raw, `${assetId}.glb`),
          preview: join(paths.previews, `${assetId}.png`),
        },
        items: entry?.items ?? {},
        parts: blender.parts,
      };
    },
  };
});

const { adoptAsset } = await import('../../../tools/assets/adopt.ts');
const { exportAdopted } = await import('../../../tools/assets/exportAdopted.ts');

const REPO = assetPaths();
const FAKE_BLENDER = { path: 'blender', version: '5.3' } as never;
const PARTS = {
  'mesh.ant_worker_LOD0': 'aaa',
  'mesh.ant_worker_LOD1': 'bbb',
  rig: 'ccc',
  'action.walk': 'ddd',
  materials: 'eee',
};

function copyAssetSources(): AssetPaths {
  const root = mkdtempSync(join(tmpdir(), 'hv-adopt-'));
  const paths = assetPaths(root);
  const skipCaches = (source: string): boolean => !source.includes('__pycache__');
  cpSync(REPO.recipes, paths.recipes, { recursive: true, filter: skipCaches });
  cpSync(REPO.pipeline, paths.pipeline, { recursive: true, filter: skipCaches });
  cpSync(REPO.versionFile, paths.versionFile);
  cpSync(REPO.manifest, paths.manifest);
  mkdirSync(paths.blendGenerated, { recursive: true });
  writeFileSync(join(paths.blendGenerated, 'ant_worker.blend'), 'generated');
  return paths;
}

function owners(paths: AssetPaths): Record<string, string> {
  const parts = readSourceManifest(paths).assets.ant_worker?.parts ?? {};
  return Object.fromEntries(Object.entries(parts).map(([name, part]) => [name, part.owner]));
}

describe('assets:adopt and assets:export', () => {
  let paths: AssetPaths;

  beforeEach(() => {
    paths = copyAssetSources();
    blender.parts = { ...PARTS };
    blender.runs = [];
    blender.fail = null;
  });

  afterEach(() => {
    rmSync(paths.root, { recursive: true, force: true });
  });

  it('copies the generated .blend and hands over the whole asset', async () => {
    const report = await adoptAsset(paths, FAKE_BLENDER, 'ant_worker', [], false);
    expect(report.copied).toBe(true);
    expect(report.script).toEqual([]);
    expect(existsSync(join(paths.blendAdopted, 'ant_worker.blend'))).toBe(true);
    const entry = readSourceManifest(paths).assets.ant_worker;
    expect(entry?.mode).toBe('adopted');
    expect(entry?.parts?.rig).toEqual({ owner: 'hand', fingerprint: 'ccc' });
    expect(blender.runs.map((run) => run.mode)).toEqual(['adopt']);
  });

  it('hands over single parts; the script keeps the rest', async () => {
    await adoptAsset(paths, FAKE_BLENDER, 'ant_worker', ['action.walk'], false);
    expect(owners(paths)).toEqual({
      'mesh.ant_worker_LOD0': 'script',
      'mesh.ant_worker_LOD1': 'script',
      rig: 'script',
      'action.walk': 'hand',
      materials: 'script',
    });
    const more = await adoptAsset(paths, FAKE_BLENDER, 'ant_worker', ['rig'], false);
    expect(more.copied).toBe(false);
    expect(more.hand).toEqual(['rig', 'action.walk']);
    expect(blender.runs).toHaveLength(1);
  });

  it('refuses an unknown part and leaves no adopted file behind', async () => {
    await expect(adoptAsset(paths, FAKE_BLENDER, 'ant_worker', ['tail'], false)).rejects.toThrow(
      'nincs ilyen rész: tail',
    );
    expect(existsSync(join(paths.blendAdopted, 'ant_worker.blend'))).toBe(false);
    expect(readSourceManifest(paths).assets.ant_worker?.mode).toBe('generated');
  });

  it('never overwrites an adopted file, and refuses stale or model-less assets', async () => {
    mkdirSync(paths.blendAdopted, { recursive: true });
    writeFileSync(join(paths.blendAdopted, 'ant_worker.blend'), 'hand work');
    await expect(adoptAsset(paths, FAKE_BLENDER, 'ant_worker', [], false)).rejects.toThrow(
      'már van átvett fájl',
    );
    await expect(adoptAsset(paths, FAKE_BLENDER, 'palette', [], false)).rejects.toThrow(
      'nincs benne modell',
    );
    writeFileSync(join(paths.recipes, 'props.py'), '# changed\n', { flag: 'a' });
    await expect(adoptAsset(paths, FAKE_BLENDER, 'props', [], false)).rejects.toThrow('elavult');
  });

  it('exports only adopted assets, with each part’s owner and fingerprint', async () => {
    await expect(exportAdopted(paths, FAKE_BLENDER, 'ant_worker', false, false)).rejects.toThrow(
      'nem átvett asset',
    );
    await adoptAsset(paths, FAKE_BLENDER, 'ant_worker', ['mesh.ant_worker_LOD0'], false);
    blender.parts = { ...PARTS, 'mesh.ant_worker_LOD0': 'edited' };
    const report = await exportAdopted(paths, FAKE_BLENDER, 'ant_worker', false, false);
    expect(report).toEqual({ backup: null, regenerated: [] });
    const run = blender.runs.at(-1);
    expect(run?.mode).toBe('export');
    expect(run?.owners).toMatchObject({ rig: { owner: 'script', fingerprint: 'ccc' } });
    expect(readSourceManifest(paths).assets.ant_worker?.parts?.['mesh.ant_worker_LOD0']).toEqual({
      owner: 'hand',
      fingerprint: 'edited',
    });
  });

  it('regenerates the script’s parts after a timestamped backup', async () => {
    await adoptAsset(paths, FAKE_BLENDER, 'ant_worker', ['action.walk'], false);
    blender.parts = { ...PARTS, 'action.idle': 'new clip' };
    const now = new Date('2026-12-13T10:20:30.456Z');
    const report = await exportAdopted(paths, FAKE_BLENDER, 'ant_worker', true, false, now);
    expect(report.regenerated).toEqual([
      'mesh.ant_worker_LOD0',
      'mesh.ant_worker_LOD1',
      'rig',
      'materials',
    ]);
    expect(readdirSync(paths.blendBackup)).toEqual(['ant_worker-20261213T102030.blend']);
    expect(blender.runs.at(-1)?.mode).toBe('regen');
    // A part the recipe added since the adoption belongs to the script.
    expect(owners(paths)['action.idle']).toBe('script');
  });

  it('has nothing to regenerate when every part is hand-owned', async () => {
    await adoptAsset(paths, FAKE_BLENDER, 'ant_worker', [], false);
    await expect(exportAdopted(paths, FAKE_BLENDER, 'ant_worker', true, false)).rejects.toThrow(
      'minden része kézi',
    );
  });
});
