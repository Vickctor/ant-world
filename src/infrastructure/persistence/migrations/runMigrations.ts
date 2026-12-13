import type { Migration } from './Migration';

/** The chain from `from` up to `to` has a hole or a step that skips versions. */
export class MigrationChainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MigrationChainError';
  }
}

/**
 * Checks that `migrations` lead, one version at a time, from version 1 up to `target`.
 * A test runs it on the real list, so a forgotten migration fails before a release.
 */
export function checkMigrationChain(migrations: readonly Migration[], target: number): void {
  for (let version = 1; version < target; version++) {
    stepFrom(migrations, version);
  }
  for (const migration of migrations) {
    if (migration.to > target) {
      throw new MigrationChainError(
        `Migration ${migration.from} → ${migration.to} goes past version ${target}`,
      );
    }
  }
}

/** Runs every step from `from` up to `to` on raw game data. */
export function runMigrations(
  raw: unknown,
  from: number,
  to: number,
  migrations: readonly Migration[],
): unknown {
  let data = raw;
  for (let version = from; version < to; version++) {
    data = stepFrom(migrations, version).migrate(data);
  }
  return data;
}

function stepFrom(migrations: readonly Migration[], version: number): Migration {
  const matches = migrations.filter((migration) => migration.from === version);
  const step = matches[0];
  if (matches.length !== 1 || step === undefined) {
    throw new MigrationChainError(
      matches.length === 0
        ? `No migration from version ${version}`
        : `${matches.length} migrations from version ${version}`,
    );
  }
  if (step.to !== version + 1) {
    throw new MigrationChainError(`Migration ${step.from} → ${step.to} skips a version`);
  }
  return step;
}
