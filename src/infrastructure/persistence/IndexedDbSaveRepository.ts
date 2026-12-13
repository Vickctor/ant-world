import type {
  LoadResult,
  SaveProblem,
  SaveRepository,
  SaveWriteReport,
} from '@application/ports/SaveRepository';
import type { EpochMs } from '@domain/core/units';
import type { SaveGame } from '@domain/sim/SaveGame';
import { type SaveCodec, SaveLoadError } from './SaveCodec';
import { SaveDatabase } from './SaveDatabase';

/** The latest save and two older copies (docs/ARCHITECTURE.md "Mentés"). */
export const SAVE_COPIES = 3;

export interface IndexedDbSaveRepositoryOptions {
  /** Database name; the game uses the default, the save measurement its own. */
  readonly name?: string;
  readonly copies?: number;
  /** Told about every copy that failed to load, with the details for the console. */
  readonly onProblem?: (error: unknown) => void;
}

/** The game's saves in the browser's IndexedDB (ADR-0018). */
export class IndexedDbSaveRepository implements SaveRepository {
  readonly #codec: SaveCodec;
  readonly #db: SaveDatabase;
  readonly #onProblem: (error: unknown) => void;

  constructor(codec: SaveCodec, options: IndexedDbSaveRepositoryOptions = {}) {
    this.#codec = codec;
    this.#db = new SaveDatabase(options.name ?? 'hangyavilag', options.copies ?? SAVE_COPIES);
    this.#onProblem = options.onProblem ?? (() => {});
  }

  async load(): Promise<LoadResult> {
    let slots: Awaited<ReturnType<SaveDatabase['readAll']>>;
    try {
      slots = await this.#db.readAll();
    } catch (error) {
      this.#onProblem(error);
      return { kind: 'failed', problems: ['unreadable'] };
    }
    if (slots.length === 0) {
      return { kind: 'empty' };
    }
    const problems: SaveProblem[] = [];
    for (let copy = 0; copy < slots.length; copy++) {
      try {
        const decoded = this.#codec.decode(slots[copy]?.save);
        return { kind: 'loaded', game: decoded.game, savedAt: decoded.savedAt, copy, problems };
      } catch (error) {
        this.#onProblem(error);
        const problem = error instanceof SaveLoadError ? error.problem : 'invalid';
        problems.push(problem);
        if (problem === 'newer') {
          // Played on with a newer build: an older copy must not replace that progress.
          return { kind: 'failed', problems };
        }
      }
    }
    return { kind: 'failed', problems };
  }

  async save(game: SaveGame, savedAt: EpochMs): Promise<SaveWriteReport> {
    const { record, bytes } = this.#codec.encode(game, savedAt);
    await this.#db.write(record);
    return { bytes };
  }

  close(): Promise<void> {
    return this.#db.close();
  }
}
