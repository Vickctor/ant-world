import type { EpochMs } from '@domain/core/units';
import type { SaveGame } from '@domain/sim/SaveGame';

/**
 * Why a stored save could not be used:
 * - `not-a-save`: not this game's save at all;
 * - `newer`: written by a newer version of the game; never loaded, never overwritten;
 * - `corrupt`: the checksum does not match (a damaged write, a damaged disk);
 * - `invalid`: it does not fit the schema or the model's invariants (after migration);
 * - `unreadable`: the storage itself failed (no IndexedDB, quota, a broken database).
 */
export type SaveProblem = 'not-a-save' | 'newer' | 'corrupt' | 'invalid' | 'unreadable';

export type LoadResult =
  | { readonly kind: 'empty' }
  | {
      readonly kind: 'loaded';
      readonly game: SaveGame;
      /** The machine's wall time when it was written. */
      readonly savedAt: EpochMs;
      /** 0: the latest save; 1, 2…: an older copy, because the newer ones failed. */
      readonly copy: number;
      /** What was wrong with the newer copies, if any. */
      readonly problems: readonly SaveProblem[];
    }
  | { readonly kind: 'failed'; readonly problems: readonly SaveProblem[] };

export interface SaveWriteReport {
  /** Size of the stored data, about as many bytes as IndexedDB keeps. */
  readonly bytes: number;
}

/**
 * Where the game is kept between sessions (ADR-0018). The browser's IndexedDB now; a cloud
 * store later is another implementation of the same port.
 */
export interface SaveRepository {
  /** The newest copy that passes every check, or why none does. */
  load(): Promise<LoadResult>;
  /** Writes a new latest save; the oldest copy is dropped in the same transaction. */
  save(game: SaveGame, savedAt: EpochMs): Promise<SaveWriteReport>;
}
