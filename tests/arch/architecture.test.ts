import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { collectEdges, findBannedTokens, layerOfPath, rootOf } from './importGraph';
import { checkEdge, DETERMINISTIC_LAYERS, LAYERS } from './layers';

const root = rootOf(import.meta.url);
const { files, edges } = collectEdges(root);

describe('architecture', () => {
  it('scans the source tree', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it('keeps every source file inside a layer folder', () => {
    expect(files.filter((file) => layerOfPath(file) === null)).toEqual([]);
  });

  it('respects the layer dependency rules (docs/ARCHITECTURE.md)', () => {
    const violations = edges.map(checkEdge).filter((v): v is string => v !== null);
    expect(violations).toEqual([]);
  });

  it('keeps the pure layers deterministic and browser-free', () => {
    const violations = files
      .filter((file) => {
        const layer = layerOfPath(file);
        return layer !== null && DETERMINISTIC_LAYERS.includes(layer);
      })
      .flatMap((file) => {
        const tokens = findBannedTokens(file, readFileSync(join(root, file), 'utf8'));
        return tokens.map((token) => `${file}: uses ${token}`);
      });
    expect(violations).toEqual([]);
  });

  it('has a tsconfig path alias for every layer, and none for anything else', () => {
    const config = JSON.parse(readFileSync(join(root, 'tsconfig.base.json'), 'utf8')) as {
      compilerOptions: { paths: Record<string, string[]> };
    };
    const expected = Object.fromEntries(LAYERS.map((l) => [`@${l}/*`, [`./src/${l}/*`]]));
    expect(config.compilerOptions.paths).toEqual(expected);
  });
});
