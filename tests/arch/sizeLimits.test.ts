import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { listSourceFiles, rootOf } from './importGraph';
import { LONG_FILES, SIZE_SUPPRESSIONS } from './sizeBaseline';

/** The size limits (ADR-0033): a file's lines; a function's lines and cognitive complexity. */
const MAX_FILE_LINES = 400;
const MAX_FUNCTION_LINES = 50;
const MAX_COMPLEXITY = 15;
/** Data, not code: the UI's texts and the game's content may be as long as they need. */
const DATA_FOLDERS = ['src/ui/i18n/', 'src/content/'];
const SUPPRESSION = /biome-ignore[^\n]*lint\/complexity\/noExcessive/g;

const root = rootOf(import.meta.url);
const files = [...listSourceFiles(root, 'src'), ...listSourceFiles(root, 'tools')];
const sources = new Map(files.map((file) => [file, readFileSync(join(root, file), 'utf8')]));

function lineCount(source: string): number {
  const lines = source.split('\n').length;
  return source.endsWith('\n') ? lines - 1 : lines;
}

/** What is wrong with one file's length, or null. */
function lengthProblem(file: string, lines: number): string | null {
  const legacy = LONG_FILES[file];
  if (legacy === undefined) {
    return lines > MAX_FILE_LINES
      ? `${file}: ${lines} lines, over ${MAX_FILE_LINES}: split it`
      : null;
  }
  if (lines > legacy) return `${file}: grew to ${lines} lines (legacy at ${legacy}): split it`;
  if (lines <= MAX_FILE_LINES) return `${file}: ${lines} lines now: strike it from LONG_FILES`;
  return null;
}

describe('size limits (ADR-0033)', () => {
  it(`keeps every source file within ${MAX_FILE_LINES} lines; the legacy ones only shrink`, () => {
    const problems: string[] = [];
    for (const [file, source] of sources) {
      if (DATA_FOLDERS.some((folder) => file.startsWith(folder))) continue;
      const problem = lengthProblem(file, lineCount(source));
      if (problem) problems.push(problem);
    }
    for (const file of Object.keys(LONG_FILES)) {
      if (!sources.has(file)) problems.push(`${file}: gone: strike it from LONG_FILES`);
    }
    expect(problems).toEqual([]);
  });

  it('suppresses the function size rules only where they were broken before', () => {
    const counts: Record<string, number> = {};
    for (const [file, source] of sources) {
      const count = source.match(SUPPRESSION)?.length ?? 0;
      if (count > 0) counts[file] = count;
    }
    // A new suppression fails here: split the function instead. A removed one: lower the count.
    expect(counts).toEqual(SIZE_SUPPRESSIONS);
  });

  it('keeps the function size rules on in Biome, for all but the tests', () => {
    const config = JSON.parse(readFileSync(join(root, 'biome.json'), 'utf8')) as BiomeConfig;
    const rules = config.linter.rules.complexity;
    expect(rules.noExcessiveLinesPerFunction).toEqual({
      level: 'error',
      options: { maxLines: MAX_FUNCTION_LINES },
    });
    expect(rules.noExcessiveCognitiveComplexity).toEqual({
      level: 'error',
      options: { maxAllowedComplexity: MAX_COMPLEXITY },
    });
    const offFor = config.overrides
      .filter((o) => o.linter?.rules.complexity?.noExcessiveLinesPerFunction === 'off')
      .flatMap((o) => o.includes);
    expect(offFor).toEqual(['tests/**']);
  });
});

interface BiomeConfig {
  readonly linter: { readonly rules: { readonly complexity: Record<string, unknown> } };
  readonly overrides: readonly {
    readonly includes: readonly string[];
    readonly linter?: { readonly rules: { readonly complexity?: Record<string, unknown> } };
  }[];
}
