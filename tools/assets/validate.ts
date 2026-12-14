import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import type { AssetPaths } from './paths.ts';
import type { SourceAsset, SourceCreatureItem, SourcePropItem } from './sourceManifest.ts';
import { validateCreatureDocument } from './validateCreature.ts';
import { validateImage } from './validateImage.ts';
import { validatePropDocument } from './validateProp.ts';

/** Problems with one asset's committed output, as readable lines; empty when all is well. */
export async function validateAsset(
  paths: AssetPaths,
  assetId: string,
  asset: SourceAsset,
): Promise<string[]> {
  const problems = missingOutputs(paths, assetId, asset);
  if (problems.length > 0) {
    return problems;
  }
  const props = Object.entries(asset.items).filter(
    (entry): entry is [string, SourcePropItem] => entry[1].kind === 'prop',
  );
  if (props.length > 0) {
    const model = asset.outputs.model;
    if (!model) {
      return [`${assetId}: kellékei vannak, de nincs model kimenete`];
    }
    const document = await new NodeIO().read(join(paths.src, model));
    problems.push(...validatePropDocument(document, assetId, props));
  }
  problems.push(...(await validateCreatures(paths, asset)));
  problems.push(...validateTextures(paths, asset));
  return problems;
}

/** The outputs the manifest lists but the disk lacks; nothing else is checked while any is. */
function missingOutputs(paths: AssetPaths, assetId: string, asset: SourceAsset): string[] {
  const problems: string[] = [];
  for (const [role, file] of Object.entries(asset.outputs)) {
    if (!existsSync(join(paths.src, file))) {
      problems.push(`${assetId}: hiányzik a kimenet (${role}): assets-src/${file}`);
    }
  }
  return problems;
}

async function validateCreatures(paths: AssetPaths, asset: SourceAsset): Promise<string[]> {
  const problems: string[] = [];
  const creatures = Object.entries(asset.items).filter(
    (entry): entry is [string, SourceCreatureItem] => entry[1].kind === 'creature',
  );
  for (const [itemId, item] of creatures) {
    const model = asset.outputs.model;
    if (!model) {
      problems.push(`${itemId}: nincs model kimenete`);
      continue;
    }
    const document = await new NodeIO().read(join(paths.src, model));
    problems.push(...validateCreatureDocument(document, itemId, item));
  }
  return problems;
}

function validateTextures(paths: AssetPaths, asset: SourceAsset): string[] {
  const problems: string[] = [];
  for (const [itemId, item] of Object.entries(asset.items)) {
    if (item.kind === 'texture') {
      const file = asset.outputs[`texture:${itemId}`];
      problems.push(
        ...(file ? validateImage(join(paths.src, file), itemId) : [`${itemId}: nincs képkimenet`]),
      );
    }
  }
  return problems;
}
