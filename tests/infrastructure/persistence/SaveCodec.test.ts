import { epochMs } from '@domain/core/units';
import { SAVE_SCHEMA_VERSION } from '@domain/sim/SaveGame';
import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import type { Migration } from '@infrastructure/persistence/migrations/Migration';
import {
  checkMigrationChain,
  MigrationChainError,
  runMigrations,
} from '@infrastructure/persistence/migrations/runMigrations';
import { SAVE_FORMAT, SaveCodec, SaveLoadError } from '@infrastructure/persistence/SaveCodec';
import { describe, expect, it } from 'vitest';
import { sampleSave } from '../../support/saveFixtures';
import { MATERIALS } from '../../support/soilFixtures';

const SAVED_AT = epochMs(1_800_000_000_000);
const codec = new SaveCodec('1.2.3', MATERIALS);

function problemOf(action: () => unknown): string | null {
  try {
    action();
    return null;
  } catch (error) {
    return error instanceof SaveLoadError ? error.problem : 'other';
  }
}

describe('SaveCodec', () => {
  it('wraps the game in a checked envelope and unwraps it', () => {
    const game = sampleSave();
    const { record, bytes } = codec.encode(game, SAVED_AT);
    expect(record).toMatchObject({
      format: SAVE_FORMAT,
      schemaVersion: SAVE_SCHEMA_VERSION,
      appVersion: '1.2.3',
      savedAt: SAVED_AT,
    });
    expect(bytes).toBeGreaterThan(90_000); // the nest slice, raw
    const decoded = codec.decode(structuredClone(record));
    expect(decoded.game).toEqual(game);
    expect(decoded.savedAt).toBe(SAVED_AT);
  });

  it('round-trips through the export file', async () => {
    const game = sampleSave();
    const file = await codec.toFile(game, SAVED_AT);
    expect(file.byteLength).toBeLessThan(20_000);
    expect((await codec.fromFile(file)).game).toEqual(game);
    await expect(codec.fromFile(new Uint8Array(4))).rejects.toMatchObject({
      problem: 'not-a-save',
    });
  });

  it('tells a foreign, a damaged, a newer and a broken save apart', () => {
    const record = codec.encode(sampleSave(), SAVED_AT).record;
    const changed = (edit: (copy: Record<string, unknown>) => void) => () => {
      const copy = structuredClone(record) as unknown as Record<string, unknown>;
      edit(copy);
      return codec.decode(copy);
    };
    expect(problemOf(() => codec.decode('hello'))).toBe('not-a-save');
    expect(problemOf(changed((c) => Object.assign(c, { format: 'other' })))).toBe('not-a-save');
    expect(problemOf(changed((c) => Object.assign(c, { schemaVersion: 99 })))).toBe('newer');
    expect(problemOf(changed((c) => Object.assign(c, { schemaVersion: 0 })))).toBe('invalid');
    expect(
      problemOf(
        changed((c) => {
          const game = c.game as { world: { nest: { materials: Uint8Array } } };
          const materials = game.world.nest.materials;
          materials[100] = ((materials[100] ?? 0) + 1) % MATERIALS.count;
        }),
      ),
    ).toBe('corrupt');
    // A consistent checksum over data that breaks the schema: invalid, not corrupt.
    const broken = { ...record, game: { ...(record.game as object), time: null } };
    const resealed = codec.encode(broken.game as never, SAVED_AT).record;
    expect(problemOf(() => codec.decode(resealed))).toBe('invalid');
  });

  it('migrates an older schema up before checking it', () => {
    // Two pretend versions after this one: the first renames `config` to `settings`, the
    // second renames it back.
    const now = SAVE_SCHEMA_VERSION;
    const toNext: Migration = {
      from: now,
      to: now + 1,
      migrate: (raw) => {
        const { config, ...rest } = raw as { config: unknown };
        return { ...rest, settings: config };
      },
    };
    const toLast: Migration = {
      from: now + 1,
      to: now + 2,
      migrate: (raw) => {
        const { settings, ...rest } = raw as { settings: unknown };
        return { ...rest, config: settings };
      },
    };
    const old = codec.encode(sampleSave(), SAVED_AT).record;
    const chain = [...MIGRATIONS, toNext, toLast];
    const decoded = new SaveCodec('9.0.0', MATERIALS, chain, now + 2).decode(old);
    expect(decoded.schemaVersion).toBe(now);
    expect(decoded.game.config.seed).toBe(42);
    // Without the last step the save cannot be read.
    const broken = new SaveCodec('9', MATERIALS, [...MIGRATIONS, toNext], now + 2);
    expect(problemOf(() => broken.decode(old))).toBe('invalid');
  });
});

describe('migration chain', () => {
  it('is complete for the current schema version', () => {
    expect(() => checkMigrationChain(MIGRATIONS, SAVE_SCHEMA_VERSION)).not.toThrow();
  });

  it('finds holes, doubles, skips and steps past the target', () => {
    const step = (from: number, to: number): Migration => ({ from, to, migrate: (raw) => raw });
    expect(() => checkMigrationChain([step(1, 2)], 3)).toThrow(/No migration from version 2/);
    expect(() => checkMigrationChain([step(1, 2), step(1, 2)], 2)).toThrow(/2 migrations/);
    expect(() => checkMigrationChain([step(1, 3)], 3)).toThrow(/skips/);
    expect(() => checkMigrationChain([step(1, 2), step(2, 3)], 2)).toThrow(/past version 2/);
    expect(() => checkMigrationChain([step(1, 2)], 3)).toThrow(MigrationChainError);
  });

  it('runs the steps in order', () => {
    const append = (from: number): Migration => ({
      from,
      to: from + 1,
      migrate: (raw) => [...(raw as number[]), from],
    });
    expect(runMigrations([], 1, 4, [append(3), append(1), append(2)])).toEqual([1, 2, 3]);
    expect(runMigrations([], 4, 4, [])).toEqual([]);
  });
});
