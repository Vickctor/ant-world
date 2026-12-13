import { describe, expect, it } from 'vitest';
import { findBannedTokens, parseImports, resolveTarget } from './importGraph';
import { checkEdge, type ImportEdge, type Layer, packageName } from './layers';

/** Builds an edge the way the architecture test does, from a file path and a specifier. */
function edge(fromFile: string, specifier: string, typeOnly = false): ImportEdge {
  const fromLayer = /^src\/([^/]+)\//.exec(fromFile)?.[1] as Layer;
  return { fromFile, fromLayer, specifier, target: resolveTarget(fromFile, specifier), typeOnly };
}

describe('checkEdge', () => {
  it.each([
    ['src/domain/colony/Colony.ts', 'three'],
    ['src/domain/colony/Colony.ts', 'three/webgpu'],
    ['src/domain/colony/Colony.ts', 'react'],
    ['src/domain/colony/Colony.ts', 'node:fs'],
    ['src/domain/colony/Colony.ts', '@ui/App'],
    ['src/domain/colony/Colony.ts', '../../application/GameLoop'],
    ['src/domain/colony/Colony.ts', '../../../tests/helpers'],
    ['src/meshing/surfaceNets.ts', '@domain/core/units'],
    ['src/application/GameLoop.ts', '@infrastructure/time/BrowserWallClock'],
    ['src/application/GameLoop.ts', 'zustand'],
    ['src/ui/App.tsx', '@view3d/SceneRoot'],
    ['src/ui/App.tsx', 'three'],
    ['src/view3d/SceneRoot.ts', '@ui/App'],
    ['src/view3d/SceneRoot.ts', 'react'],
    ['src/view3d/SceneRoot.ts', '@domain/sim/Simulation'],
    ['src/infrastructure/audio/WebAudioService.ts', '@ui/App'],
    ['src/view3d/assets/GltfAssetLoader.ts', '@gltf-transform/core'],
    ['src/app/main.tsx', 'meshoptimizer'],
  ])('rejects %s -> %s', (from, specifier) => {
    expect(checkEdge(edge(from, specifier))).not.toBeNull();
  });

  it.each([
    ['src/domain/colony/Colony.ts', '../core/units'],
    ['src/domain/colony/Colony.ts', '@domain/core/units'],
    ['src/domain/colony/Colony.ts', '@content/species/lasius-niger'],
    ['src/application/GameLoop.ts', '@domain/sim/Simulation'],
    ['src/infrastructure/persistence/IndexedDbSaveRepository.ts', 'idb'],
    ['src/infrastructure/workers/meshing.worker.ts', '@meshing/surfaceNets'],
    ['src/infrastructure/time/BrowserWallClock.ts', '@application/ports/WallClock'],
    ['src/view3d/gfx/three.ts', 'three/webgpu'],
    ['src/view3d/AntCrowdView.ts', '@application/SimulationPort'],
    ['src/ui/App.tsx', 'react'],
    ['src/ui/App.tsx', '@application/presenters/HudPresenter'],
    ['src/app/GameContainer.ts', '@infrastructure/persistence/IndexedDbSaveRepository'],
    ['src/app/main.tsx', 'react-dom/client'],
  ])('allows %s -> %s', (from, specifier) => {
    expect(checkEdge(edge(from, specifier))).toBeNull();
  });

  it('allows view layers to import domain types, but not domain values', () => {
    expect(checkEdge(edge('src/ui/AntCard.tsx', '@domain/sim/RenderSnapshot', true))).toBeNull();
    expect(
      checkEdge(edge('src/view3d/AntCrowdView.ts', '@domain/sim/RenderSnapshot', true)),
    ).toBeNull();
    expect(checkEdge(edge('src/ui/AntCard.tsx', '@domain/sim/RenderSnapshot', false))).toMatch(
      /only `import type`/,
    );
  });

  it('names build-tool packages as such', () => {
    expect(checkEdge(edge('src/app/main.tsx', '@gltf-transform/functions'))).toMatch(/build tool/);
  });

  it('does not let type-only imports bypass other boundaries', () => {
    expect(checkEdge(edge('src/domain/colony/Colony.ts', '@ui/App', true))).not.toBeNull();
  });
});

describe('packageName', () => {
  it('handles plain, deep and scoped specifiers', () => {
    expect(packageName('three')).toBe('three');
    expect(packageName('three/tsl')).toBe('three');
    expect(packageName('@gltf-transform/core')).toBe('@gltf-transform/core');
    expect(packageName('@scope/pkg/deep/path')).toBe('@scope/pkg');
  });
});

describe('parseImports', () => {
  const source = `
    import { a } from './a';
    import type { B } from './b';
    import { type C, type D } from './cd';
    import { type E, f } from './ef';
    import './side-effect';
    export { g } from './g';
    export type { H } from './h';
    const lazy = () => import('./lazy');
    // import { commented } from 'three';
  `;
  const parsed = Object.fromEntries(
    parseImports('fixture.ts', source).map((i) => [i.specifier, i.typeOnly]),
  );

  it('finds static imports, re-exports and literal dynamic imports', () => {
    expect(Object.keys(parsed).sort()).toEqual(
      ['./a', './b', './cd', './ef', './g', './h', './lazy', './side-effect'].sort(),
    );
  });

  it('marks a declaration type-only only when every binding is a type', () => {
    expect(parsed).toMatchObject({
      './a': false,
      './b': true,
      './cd': true,
      './ef': false,
      './side-effect': false,
      './g': false,
      './h': true,
      './lazy': false,
    });
  });
});

describe('findBannedTokens', () => {
  it('finds nondeterministic and browser APIs', () => {
    const code = 'const t = Date.now(); const r = Math.random(); setTimeout(() => {}, 1);';
    expect(findBannedTokens('fixture.ts', code)).toEqual(['Math.random', 'Date', 'setTimeout']);
  });

  it('ignores comments, strings, longer identifiers and property names', () => {
    const code = [
      '// Date.now() and Math.random() are banned here',
      '/* window */',
      "const label = 'Date';",
      'const updateDate = 1; const dateOfBirth = 2; const docs = { document: 3 };',
      'const x = docs.document; const DateRange = 4;',
      'class Clock { performance = 1; fetch(): void {} }',
      'interface Env { window: number }',
    ].join('\n');
    expect(findBannedTokens('fixture.ts', code)).toEqual([]);
  });

  it('still finds references in shorthand properties and type positions', () => {
    expect(findBannedTokens('fixture.ts', 'const env = { window };')).toEqual(['window']);
    expect(findBannedTokens('fixture.ts', 'let started: Date | null = null;')).toEqual(['Date']);
  });
});
