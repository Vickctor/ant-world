import { execFile } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { promisify } from 'node:util';
import { expect, test } from '@playwright/test';

interface Found {
  readonly loadSeconds: number;
  readonly forestFps: number;
  readonly nestFps: number;
  readonly report: string;
  readonly kept: unknown;
  readonly errors: readonly string[];
  readonly lateErrors: readonly string[];
}

/** The same round in Safari's engine (M11-04), which Playwright cannot drive: see the script. */
test('the game runs in Safari’s engine', async ({ baseURL }) => {
  test.skip(process.platform !== 'darwin', 'only a Mac has it');
  mkdirSync('perf-results', { recursive: true });
  const { stdout } = await promisify(execFile)('swift', [
    'tools/safari/smoke.swift',
    baseURL ?? '',
    'perf-results',
  ]);
  const found: Found = JSON.parse(stdout);
  process.stdout.write(
    `Safari: loaded in ${found.loadSeconds} s, forest ${found.forestFps} fps, nest ${found.nestFps} fps\n${found.report}\n`,
  );
  expect([...found.errors, ...found.lateErrors]).toEqual([]);
  expect(found.kept).toBeTruthy();
});
