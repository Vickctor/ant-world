import type { SaveProblem } from '@application/ports/SaveRepository';
import { type EpochMs, epochMs } from '@domain/core/units';
import { parseSaveGame } from '@domain/sim/parseSaveGame';
import { SAVE_SCHEMA_VERSION, type SaveGame } from '@domain/sim/SaveGame';
import type { SoilMaterialTable } from '@domain/soil/SoilMaterial';
import { MIGRATIONS } from './migrations';
import type { Migration } from './migrations/Migration';
import { runMigrations } from './migrations/runMigrations';
import { checksumOf } from './saveChecksum';
import { decodeSaveFile, encodeSaveFile, SaveFileError } from './saveFile';

export const SAVE_FORMAT = 'hangyavilag-save';

/** A save as it is stored: the envelope around the game data. */
export interface StoredSave {
  readonly format: typeof SAVE_FORMAT;
  /** The schema of `game`; older ones are migrated when loading. */
  readonly schemaVersion: number;
  /** The build that wrote it, for bug reports. */
  readonly appVersion: string;
  /** The machine's wall time at writing. */
  readonly savedAt: number;
  /** `checksumOf(game)`: a damaged write never passes for a good save. */
  readonly checksum: number;
  readonly game: unknown;
}

export interface EncodedSave {
  readonly record: StoredSave;
  /** About how many bytes the game data takes when stored. */
  readonly bytes: number;
}

export interface DecodedSave {
  readonly game: SaveGame;
  readonly savedAt: EpochMs;
  readonly appVersion: string;
  /** The version it was written with, before migration. */
  readonly schemaVersion: number;
}

/** A save that cannot be loaded, with the reason the player is told. */
export class SaveLoadError extends Error {
  readonly problem: SaveProblem;

  constructor(problem: SaveProblem, message: string, cause?: unknown) {
    super(message, { cause });
    this.name = 'SaveLoadError';
    this.problem = problem;
  }
}

/**
 * Wraps the model's save in the stored envelope and back. Loading goes envelope → checksum →
 * migration chain → schema and invariants (ADR-0018); any failure is a `SaveLoadError`.
 */
export class SaveCodec {
  readonly #appVersion: string;
  readonly #materials: SoilMaterialTable;
  readonly #migrations: readonly Migration[];
  readonly #schemaVersion: number;

  constructor(
    appVersion: string,
    materials: SoilMaterialTable,
    migrations: readonly Migration[] = MIGRATIONS,
    schemaVersion = SAVE_SCHEMA_VERSION,
  ) {
    this.#appVersion = appVersion;
    this.#materials = materials;
    this.#migrations = migrations;
    this.#schemaVersion = schemaVersion;
  }

  encode(game: SaveGame, savedAt: EpochMs): EncodedSave {
    const { checksum, bytes } = checksumOf(game);
    return {
      record: {
        format: SAVE_FORMAT,
        schemaVersion: this.#schemaVersion,
        appVersion: this.#appVersion,
        savedAt,
        checksum,
        game,
      },
      bytes,
    };
  }

  decode(raw: unknown): DecodedSave {
    if (typeof raw !== 'object' || raw === null || (raw as StoredSave).format !== SAVE_FORMAT) {
      throw new SaveLoadError('not-a-save', 'Not a Hangyavilág save');
    }
    const stored = raw as Record<keyof StoredSave, unknown>;
    const version = stored.schemaVersion;
    if (!Number.isInteger(version) || (version as number) < 1) {
      throw new SaveLoadError('invalid', `Invalid schema version ${String(version)}`);
    }
    if ((version as number) > this.#schemaVersion) {
      throw new SaveLoadError(
        'newer',
        `Schema ${String(version)} is newer than this build's ${this.#schemaVersion}`,
      );
    }
    const savedAt = stored.savedAt;
    if (typeof savedAt !== 'number' || !Number.isFinite(savedAt)) {
      throw new SaveLoadError('invalid', 'Invalid save time');
    }
    let checksum: number;
    try {
      checksum = checksumOf(stored.game).checksum;
    } catch (error) {
      throw new SaveLoadError('corrupt', 'The game data is not plain data', error);
    }
    if (checksum !== stored.checksum) {
      throw new SaveLoadError('corrupt', 'The checksum does not match');
    }
    let game: SaveGame;
    try {
      const migrated = runMigrations(
        stored.game,
        version as number,
        this.#schemaVersion,
        this.#migrations,
      );
      game = parseSaveGame(migrated, this.#materials);
    } catch (error) {
      throw new SaveLoadError('invalid', `Schema ${String(version)} does not load`, error);
    }
    return {
      game,
      savedAt: epochMs(savedAt),
      appVersion: typeof stored.appVersion === 'string' ? stored.appVersion : '',
      schemaVersion: version as number,
    };
  }

  /** The save as an export file (gzip-compressed, typed arrays raw). */
  async toFile(game: SaveGame, savedAt: EpochMs): Promise<Uint8Array> {
    return encodeSaveFile(this.encode(game, savedAt).record);
  }

  async fromFile(file: Uint8Array): Promise<DecodedSave> {
    let raw: unknown;
    try {
      raw = await decodeSaveFile(file);
    } catch (error) {
      const problem = error instanceof SaveFileError ? error.problem : 'corrupt';
      throw new SaveLoadError(problem, 'The file cannot be read', error);
    }
    return this.decode(raw);
  }
}
