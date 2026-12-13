import { copyFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { BlenderBinary } from './blender.ts';
import { generateAsset, runRecipe } from './gen.ts';
import type { AssetPaths } from './paths.ts';
import {
  readSourceManifest,
  type SourceAsset,
  type SourcePart,
  sourceHash,
  writeSourceManifest,
} from './sourceManifest.ts';

export interface AdoptReport {
  /** Parts that are hand-owned now. */
  readonly hand: readonly string[];
  /** Parts the script still owns and regenerates. */
  readonly script: readonly string[];
  /** True when this call copied the generated .blend into blend/adopted. */
  readonly copied: boolean;
}

/**
 * `pnpm assets:adopt <id> [--part <part>…]` (docs/ASSETS.md): a generated asset's .blend is
 * copied to blend/adopted and becomes hand-owned, whole or only the named parts; an adopted
 * asset hands over more parts. The pipeline never overwrites an existing adopted file.
 */
export async function adoptAsset(
  paths: AssetPaths,
  blender: BlenderBinary,
  assetId: string,
  parts: readonly string[],
  verbose: boolean,
): Promise<AdoptReport> {
  const entry = readSourceManifest(paths).assets[assetId];
  if (!entry) {
    throw new Error(`${assetId}: nincs generálva; előbb: pnpm assets:gen ${assetId}`);
  }
  if (!entry.outputs.model) {
    throw new Error(`${assetId}: nincs benne modell, nincs mit átvenni`);
  }
  if (entry.mode === 'adopted') {
    const owned = entry.parts ?? {};
    checkPartNames(assetId, parts, Object.keys(owned));
    const next = Object.fromEntries(
      Object.entries(owned).map(([name, part]) => [
        name,
        parts.length === 0 || parts.includes(name) ? { ...part, owner: 'hand' as const } : part,
      ]),
    );
    save(paths, assetId, { ...entry, parts: next });
    return { ...report(next), copied: false };
  }

  if (entry.sourceHash !== sourceHash(paths, assetId)) {
    throw new Error(`${assetId}: elavult; előbb: pnpm assets:gen ${assetId}`);
  }
  const adopted = join(paths.blendAdopted, `${assetId}.blend`);
  if (existsSync(adopted)) {
    throw new Error(
      `${assetId}: már van átvett fájl (assets-src/blend/adopted/${assetId}.blend), de a manifest generáltnak tartja; nem írom felül. Nézd meg, melyik a jó.`,
    );
  }
  const generated = join(paths.blendGenerated, `${assetId}.blend`);
  if (!existsSync(generated)) {
    await generateAsset(paths, blender, assetId, verbose);
  }
  mkdirSync(paths.blendAdopted, { recursive: true });
  copyFileSync(generated, adopted);
  try {
    const result = await runRecipe(
      paths,
      blender,
      assetId,
      { mode: 'adopt', open: adopted },
      verbose,
    );
    checkPartNames(assetId, parts, Object.keys(result.parts));
    const owned: Record<string, SourcePart> = Object.fromEntries(
      Object.entries(result.parts).map(([name, fingerprint]) => [
        name,
        { owner: parts.length === 0 || parts.includes(name) ? 'hand' : 'script', fingerprint },
      ]),
    );
    save(paths, assetId, { ...entry, mode: 'adopted', parts: owned });
    return { ...report(owned), copied: true };
  } catch (error) {
    rmSync(adopted, { force: true });
    throw error;
  }
}

function checkPartNames(
  assetId: string,
  wanted: readonly string[],
  known: readonly string[],
): void {
  const unknown = wanted.filter((name) => !known.includes(name));
  if (unknown.length > 0) {
    throw new Error(
      `${assetId}: nincs ilyen rész: ${unknown.join(', ')}. A részei: ${known.join(', ')}`,
    );
  }
}

function report(parts: Readonly<Record<string, SourcePart>>): Omit<AdoptReport, 'copied'> {
  const names = Object.keys(parts);
  return {
    hand: names.filter((name) => parts[name]?.owner === 'hand'),
    script: names.filter((name) => parts[name]?.owner === 'script'),
  };
}

function save(paths: AssetPaths, assetId: string, entry: SourceAsset): void {
  const latest = readSourceManifest(paths);
  writeSourceManifest(paths, { ...latest, assets: { ...latest.assets, [assetId]: entry } });
}
