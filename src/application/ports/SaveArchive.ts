import type { EpochMs } from '@domain/core/units';
import type { SaveGame } from '@domain/sim/SaveGame';
import type { SaveProblem } from './SaveRepository';

/**
 * Which stored copy (M2-04, ADR-0036):
 * - `latest`, `recent`: the ring of the last saves, newest first;
 * - `daily`: the first save of a day, kept for some days;
 * - `previous`: the state before the last change (a new colony, an import, a restore, a colony from the cloud).
 */
export type SaveCopyKind = 'latest' | 'recent' | 'daily' | 'previous';

/** What replaced the running game; the previous copy remembers it. */
export type ReplaceCause = 'new-colony' | 'import' | 'restore' | 'cloud';

/** A game with the machine's wall time it was saved at. */
export interface TimedSave {
  readonly game: SaveGame;
  readonly savedAt: EpochMs;
}

/** A stored save as a file, ready to be sent (ADR-0168). */
export interface SavedFile {
  readonly file: Uint8Array;
  readonly savedAt: number;
}

export interface SaveCopy {
  /** Names the copy for `replace` and `rawFile`; opaque to everyone but the archive. */
  readonly id: string;
  readonly kind: SaveCopyKind;
  /** Null where even the envelope cannot be read. */
  readonly savedAt: EpochMs | null;
  /** The game, if the copy loads; null with `problem`. */
  readonly game: SaveGame | null;
  readonly problem: SaveProblem | null;
  /** For the previous copy: what came in its place. */
  readonly cause: ReplaceCause | null;
}

/** One change of the game that is played: everything in one transaction, or nothing. */
export interface Replacement {
  readonly cause: ReplaceCause;
  /** The running game, kept as the previous copy; null where none runs (the restore page). */
  readonly current: TimedSave | null;
  /**
   * What becomes the latest save: a stored copy, a game read from a file, or nothing (a new
   * colony starts on the next load, and its saves push the old ring out).
   */
  readonly next: { readonly copy: string } | TimedSave | null;
}

export type FileResult =
  | { readonly kind: 'read'; readonly save: TimedSave }
  | { readonly kind: 'failed'; readonly problem: SaveProblem };

/**
 * The copies beside the latest save, and the save as a file (M2-04, ADR-0036). The same
 * store as the `SaveRepository`; a port of its own, because only the saves page needs it.
 */
export interface SaveArchive {
  /** Every stored copy, the ring first (newest first), then the daily ones, then the previous. */
  list(): Promise<readonly SaveCopy[]>;
  replace(replacement: Replacement): Promise<void>;
  /** The save as a file to keep (gzip, ADR-0018). */
  exportFile(save: TimedSave): Promise<Uint8Array>;
  /** The latest stored save as a file, unread; null where there is none. */
  latestFile(): Promise<SavedFile | null>;
  /** Reads, checks and migrates a file; nothing is stored. */
  readFile(bytes: Uint8Array): Promise<FileResult>;
  /** A stored copy as a file exactly as it is, even a broken one (for a bug report). */
  rawFile(id: string): Promise<Uint8Array | null>;
}
