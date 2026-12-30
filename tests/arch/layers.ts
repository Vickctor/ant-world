/**
 * The layer rules of docs/ARCHITECTURE.md as data, plus a pure checker.
 * The architecture test feeds it the real import graph; its own unit tests feed it fixtures.
 */

export const LAYERS = [
  'domain',
  'meshing',
  'content',
  'application',
  'infrastructure',
  'view3d',
  'ui',
  'app',
] as const;

export type Layer = (typeof LAYERS)[number];

/** Layers a layer may import values from (always including itself). */
const ALLOWED_LAYERS: Record<Layer, readonly Layer[]> = {
  domain: ['domain', 'content'],
  meshing: ['meshing'],
  content: ['content'],
  application: ['application', 'domain', 'content'],
  infrastructure: ['infrastructure', 'application', 'domain', 'meshing', 'content'],
  view3d: ['view3d', 'application'],
  ui: ['ui', 'application'],
  app: [...LAYERS],
};

/** Extra layers a layer may import *types* from (`import type`). */
const TYPE_ONLY_LAYERS: Partial<Record<Layer, readonly Layer[]>> = {
  view3d: ['domain'],
  ui: ['domain'],
};

/** Layers that must not depend on any external package. */
const PURE_LAYERS: readonly Layer[] = ['domain', 'meshing', 'content', 'application'];

/**
 * External packages that are confined to specific layers (exact package name). An empty list
 * marks a build or test tool (tools/, tests/): no layer of src/ may import it.
 */
const CONFINED_PACKAGES: Readonly<Record<string, readonly Layer[]>> = {
  three: ['view3d'],
  react: ['ui', 'app'],
  'react-dom': ['ui', 'app'],
  zustand: ['ui', 'app'],
  idb: ['infrastructure'],
  uqr: ['ui'],
  '@fontsource/alegreya': ['ui'],
  '@fontsource/alegreya-sans': ['ui'],
  '@gltf-transform/core': [],
  '@gltf-transform/extensions': [],
  '@gltf-transform/functions': [],
  meshoptimizer: [],
  'fake-indexeddb': [],
};

/** Identifiers that must not appear in the pure, deterministic layers. */
export const BANNED_TOKENS_IN_PURE_CODE = [
  'Math.random',
  'Date',
  'performance',
  'setTimeout',
  'setInterval',
  'requestAnimationFrame',
  'window',
  'document',
  'globalThis',
  'navigator',
  'localStorage',
  'indexedDB',
  'fetch',
  'crypto',
] as const;

export const DETERMINISTIC_LAYERS: readonly Layer[] = ['domain', 'meshing', 'content'];

export type ImportTarget =
  | { kind: 'layer'; layer: Layer }
  | { kind: 'package'; name: string }
  | { kind: 'builtin'; name: string }
  | { kind: 'outside'; path: string };

export interface ImportEdge {
  fromFile: string;
  fromLayer: Layer;
  specifier: string;
  target: ImportTarget;
  typeOnly: boolean;
}

export function isLayer(value: string): value is Layer {
  return (LAYERS as readonly string[]).includes(value);
}

/** Package name of a bare specifier: `three/webgpu` -> `three`, `@scope/pkg/x` -> `@scope/pkg`. */
export function packageName(specifier: string): string {
  const parts = specifier.split('/');
  return specifier.startsWith('@') ? parts.slice(0, 2).join('/') : (parts[0] ?? specifier);
}

/** Returns a human-readable violation, or null when the edge is allowed. */
export function checkEdge(edge: ImportEdge): string | null {
  const { fromLayer, target, typeOnly } = edge;
  const where = `${edge.fromFile}: '${edge.specifier}'`;

  switch (target.kind) {
    case 'outside':
      return `${where} reaches outside src/ (${target.path})`;
    case 'builtin':
      return `${where} uses a Node built-in; src/ runs in the browser`;
    case 'package': {
      if (PURE_LAYERS.includes(fromLayer)) {
        return `${where}: the ${fromLayer} layer must not depend on external packages`;
      }
      const confinedTo = CONFINED_PACKAGES[packageName(target.name)];
      if (confinedTo?.length === 0) {
        return `${where}: package '${packageName(target.name)}' is a build tool (tools/); src/ must not import it`;
      }
      if (confinedTo && !confinedTo.includes(fromLayer)) {
        return `${where}: package '${packageName(target.name)}' is allowed only in ${confinedTo.join(', ')}`;
      }
      return null;
    }
    case 'layer': {
      if (ALLOWED_LAYERS[fromLayer].includes(target.layer)) {
        return null;
      }
      if (typeOnly && TYPE_ONLY_LAYERS[fromLayer]?.includes(target.layer)) {
        return null;
      }
      const hint = TYPE_ONLY_LAYERS[fromLayer]?.includes(target.layer)
        ? ' (only `import type` is allowed here)'
        : '';
      return `${where}: ${fromLayer} must not import from ${target.layer}${hint}`;
    }
  }
}
