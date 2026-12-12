import { readdirSync, readFileSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { dirname, join, posix, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSync } from 'oxc-parser';
import {
  BANNED_TOKENS_IN_PURE_CODE,
  type ImportEdge,
  type ImportTarget,
  isLayer,
  type Layer,
} from './layers';

const SOURCE_EXTENSIONS = ['.ts', '.tsx'];

export interface ParsedImport {
  specifier: string;
  typeOnly: boolean;
}

/** Lists source files under `dir`, as POSIX paths relative to `root`. */
export function listSourceFiles(root: string, dir: string): string[] {
  const entries = readdirSync(join(root, dir), { recursive: true, encoding: 'utf8' });
  return entries
    .filter((entry) => SOURCE_EXTENSIONS.some((ext) => entry.endsWith(ext)))
    .map((entry) => posix.join(dir, entry.split(sep).join('/')))
    .sort();
}

/** Static imports, re-exports and literal dynamic imports of one module. */
export function parseImports(fileName: string, source: string): ParsedImport[] {
  const result = parseSync(fileName, source);
  if (result.errors.length > 0) {
    throw new Error(`${fileName}: ${result.errors.map((e) => e.message).join('; ')}`);
  }
  const imports: ParsedImport[] = [];

  for (const statement of result.module.staticImports) {
    const typeOnly =
      statement.entries.length > 0 && statement.entries.every((entry) => entry.isType);
    imports.push({ specifier: statement.moduleRequest.value, typeOnly });
  }
  for (const statement of result.module.staticExports) {
    const fromEntries = statement.entries.filter((entry) => entry.moduleRequest !== null);
    const first = fromEntries[0]?.moduleRequest;
    if (first) {
      imports.push({ specifier: first.value, typeOnly: fromEntries.every((e) => e.isType) });
    }
  }
  for (const dynamic of result.module.dynamicImports) {
    const raw = source.slice(dynamic.moduleRequest.start, dynamic.moduleRequest.end).trim();
    const literal = /^(['"`])([^'"`$]+)\1$/.exec(raw);
    if (literal?.[2]) {
      imports.push({ specifier: literal[2], typeOnly: false });
    }
  }
  return imports;
}

/** `src/domain/core/units.ts` -> `domain`; null for files outside a layer folder. */
export function layerOfPath(path: string): Layer | null {
  const match = /^src\/([^/]+)\//.exec(path);
  const candidate = match?.[1];
  return candidate && isLayer(candidate) ? candidate : null;
}

/** Resolves a specifier written in `fromFile` to a layer, a package, a built-in or an outside path. */
export function resolveTarget(fromFile: string, specifier: string): ImportTarget {
  if (specifier.startsWith('.')) {
    const resolved = posix.normalize(posix.join(posix.dirname(fromFile), specifier));
    const layer = layerOfPath(resolved);
    return layer ? { kind: 'layer', layer } : { kind: 'outside', path: resolved };
  }
  const alias = /^@([a-z0-9]+)\//.exec(specifier)?.[1];
  if (alias && isLayer(alias)) {
    return { kind: 'layer', layer: alias };
  }
  const bare = specifier.replace(/^node:/, '');
  if (specifier.startsWith('node:') || builtinModules.includes(bare.split('/')[0] ?? bare)) {
    return { kind: 'builtin', name: specifier };
  }
  return { kind: 'package', name: specifier };
}

/** Builds every import edge of the files under `src/`. */
export function collectEdges(root: string): { files: string[]; edges: ImportEdge[] } {
  const files = listSourceFiles(root, 'src');
  const edges: ImportEdge[] = [];
  for (const file of files) {
    const fromLayer = layerOfPath(file);
    if (!fromLayer) {
      continue;
    }
    const source = readFileSync(join(root, file), 'utf8');
    for (const { specifier, typeOnly } of parseImports(file, source)) {
      edges.push({
        fromFile: file,
        fromLayer,
        specifier,
        target: resolveTarget(file, specifier),
        typeOnly,
      });
    }
  }
  return { files, edges };
}

interface AstNode {
  type: string;
  [key: string]: unknown;
}

function isAstNode(value: unknown): value is AstNode {
  return typeof value === 'object' && value !== null && typeof (value as AstNode).type === 'string';
}

/** True when an identifier in `parent[key]` is a property name rather than a reference. */
function isPropertyName(parent: AstNode | null, key: string): boolean {
  if (!parent || key !== (parent.type === 'MemberExpression' ? 'property' : 'key')) {
    return false;
  }
  if (parent.computed === true) {
    return false;
  }
  if (parent.type === 'Property' && parent.shorthand === true) {
    return false;
  }
  return [
    'MemberExpression',
    'Property',
    'PropertyDefinition',
    'MethodDefinition',
    'TSPropertySignature',
    'TSMethodSignature',
  ].includes(parent.type);
}

/** Every referenced name in a module: identifiers plus `object.property` pairs. */
function referencedNames(fileName: string, source: string): Set<string> {
  const names = new Set<string>();
  const visit = (node: AstNode, parent: AstNode | null, key: string): void => {
    if (node.type === 'Identifier' && !isPropertyName(parent, key)) {
      names.add(String(node.name));
    }
    if (node.type === 'MemberExpression' && node.computed !== true) {
      const { object, property } = node;
      if (isAstNode(object) && object.type === 'Identifier' && isAstNode(property)) {
        names.add(`${String(object.name)}.${String(property.name)}`);
      }
    }
    for (const [childKey, child] of Object.entries(node)) {
      if (Array.isArray(child)) {
        for (const item of child) {
          if (isAstNode(item)) visit(item, node, childKey);
        }
      } else if (isAstNode(child)) {
        visit(child, node, childKey);
      }
    }
  };
  visit(parseSync(fileName, source).program as unknown as AstNode, null, '');
  return names;
}

/** Banned globals referenced in the given source; comments, strings and property names do not count. */
export function findBannedTokens(fileName: string, source: string): string[] {
  const names = referencedNames(fileName, source);
  return BANNED_TOKENS_IN_PURE_CODE.filter((token) => names.has(token));
}

/** Repository root, given the `import.meta.url` of a file in `tests/<folder>/`. */
export function rootOf(metaUrl: string): string {
  return join(dirname(fileURLToPath(metaUrl)), '..', '..');
}
