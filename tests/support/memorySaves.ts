import type {
  LoadResult,
  SaveRepository,
  SaveWriteReport,
} from '@application/ports/SaveRepository';
import type { EpochMs } from '@domain/core/units';
import type { SaveGame } from '@domain/sim/SaveGame';

/** A save repository that keeps every save in memory, starting empty. */
export class MemoryRepository implements SaveRepository {
  readonly saved: { game: SaveGame; savedAt: EpochMs }[] = [];

  load(): Promise<LoadResult> {
    return Promise.resolve({ kind: 'empty' });
  }

  save(game: SaveGame, savedAt: EpochMs): Promise<SaveWriteReport> {
    this.saved.push({ game, savedAt });
    return Promise.resolve({ bytes: 1 });
  }
}
