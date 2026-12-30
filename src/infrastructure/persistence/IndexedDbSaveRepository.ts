import type {
  FileResult,
  ReplaceCause,
  Replacement,
  SaveArchive,
  SaveCopy,
  SaveCopyKind,
  SavedFile,
  TimedSave,
} from '@application/ports/SaveArchive';
import type {
  LoadResult,
  SaveProblem,
  SaveRepository,
  SaveWriteReport,
} from '@application/ports/SaveRepository';
import { type EpochMs, epochMs } from '@domain/core/units';
import type { SaveGame } from '@domain/sim/SaveGame';
import { localDay } from './dailyCopies';
import { type SaveCodec, SaveLoadError } from './SaveCodec';
import { type CopyRef, copyId, parseCopyId, SaveDatabase, type StoredChange } from './SaveDatabase';
import { encodeSaveFile } from './saveFile';

/** The latest save and two older copies (docs/ARCHITECTURE.md "Mentés"). */
export const SAVE_COPIES = 3;
/** The first save of each of the last five days (M2-04, ADR-0036). */
export const DAILY_COPIES = 5;

export interface IndexedDbSaveRepositoryOptions {
  /** Database name; the game uses the default, the save measurement its own. */
  readonly name?: string;
  readonly copies?: number;
  readonly days?: number;
  /** The calendar day a save belongs to; the machine's local day by default. */
  readonly dayOf?: (savedAt: EpochMs) => string;
  /** Told about every copy that failed to load, with the details for the console. */
  readonly onProblem?: (error: unknown) => void;
}

const CAUSES: readonly ReplaceCause[] = ['new-colony', 'import', 'restore', 'cloud'];

/** The game's saves in the browser's IndexedDB (ADR-0018, ADR-0036). */
export class IndexedDbSaveRepository implements SaveRepository, SaveArchive {
  readonly #codec: SaveCodec;
  readonly #db: SaveDatabase;
  readonly #dayOf: (savedAt: EpochMs) => string;
  readonly #onProblem: (error: unknown) => void;

  constructor(codec: SaveCodec, options: IndexedDbSaveRepositoryOptions = {}) {
    this.#codec = codec;
    this.#db = new SaveDatabase(
      options.name ?? 'hangyavilag',
      options.copies ?? SAVE_COPIES,
      options.days ?? DAILY_COPIES,
    );
    this.#dayOf = options.dayOf ?? localDay;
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
        const problem = problemOf(error);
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
    await this.#db.write(record, this.#dayOf(savedAt));
    return { bytes };
  }

  async list(): Promise<readonly SaveCopy[]> {
    const { ring, daily, previous } = await this.#db.readCopies();
    return [
      ...ring.map((slot, i) =>
        this.#copy({ store: 'ring', seq: slot.seq }, i === 0 ? 'latest' : 'recent', slot.save),
      ),
      ...daily.map((slot) => this.#copy({ store: 'daily', day: slot.day }, 'daily', slot.save)),
      ...(previous
        ? [this.#copy({ store: 'previous' }, 'previous', previous.save, causeOf(previous.cause))]
        : []),
    ];
  }

  replace(replacement: Replacement): Promise<void> {
    const { cause, current, next } = replacement;
    const change: StoredChange = {
      previous: current
        ? { cause, save: this.#codec.encode(current.game, current.savedAt).record }
        : null,
      next:
        next === null
          ? null
          : 'copy' in next
            ? { ref: refOf(next.copy) }
            : { record: this.#record(next) },
    };
    return this.#db.replace(change);
  }

  exportFile(save: TimedSave): Promise<Uint8Array> {
    return this.#codec.toFile(save.game, save.savedAt);
  }

  async latestFile(): Promise<SavedFile | null> {
    const record = await this.#db.readLatest();
    const savedAt = envelopeTime(record);
    return savedAt === null ? null : { file: await encodeSaveFile(record), savedAt };
  }

  async readFile(bytes: Uint8Array): Promise<FileResult> {
    try {
      const decoded = await this.#codec.fromFile(bytes);
      return { kind: 'read', save: { game: decoded.game, savedAt: decoded.savedAt } };
    } catch (error) {
      this.#onProblem(error);
      return { kind: 'failed', problem: problemOf(error) };
    }
  }

  async rawFile(id: string): Promise<Uint8Array | null> {
    const ref = parseCopyId(id);
    if (!ref) return null;
    const { ring, daily, previous } = await this.#db.readCopies();
    const record =
      ref.store === 'previous'
        ? previous?.save
        : ref.store === 'daily'
          ? daily.find((slot) => slot.day === ref.day)?.save
          : ring.find((slot) => slot.seq === ref.seq)?.save;
    if (record === undefined) return null;
    try {
      return await encodeSaveFile(record);
    } catch (error) {
      this.#onProblem(error);
      return null;
    }
  }

  close(): Promise<void> {
    return this.#db.close();
  }

  #record(save: TimedSave): unknown {
    return this.#codec.encode(save.game, save.savedAt).record;
  }

  #copy(
    ref: CopyRef,
    kind: SaveCopyKind,
    record: unknown,
    cause: ReplaceCause | null = null,
  ): SaveCopy {
    const id = copyId(ref);
    try {
      const decoded = this.#codec.decode(record);
      return { id, kind, savedAt: decoded.savedAt, game: decoded.game, problem: null, cause };
    } catch (error) {
      return {
        id,
        kind,
        savedAt: envelopeTime(record),
        game: null,
        problem: problemOf(error),
        cause,
      };
    }
  }
}

function problemOf(error: unknown): SaveProblem {
  return error instanceof SaveLoadError ? error.problem : 'invalid';
}

function refOf(id: string): CopyRef {
  const ref = parseCopyId(id);
  if (!ref) throw new Error(`Not a stored copy: ${id}`);
  return ref;
}

function causeOf(value: string): ReplaceCause | null {
  return (CAUSES as readonly string[]).includes(value) ? (value as ReplaceCause) : null;
}

/** The save time on a record's envelope, where there is one to read. */
function envelopeTime(record: unknown): EpochMs | null {
  const savedAt =
    typeof record === 'object' && record !== null
      ? (record as { savedAt?: unknown }).savedAt
      : null;
  return typeof savedAt === 'number' && Number.isFinite(savedAt) ? epochMs(savedAt) : null;
}
