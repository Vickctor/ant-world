import type { EpochMs } from '@domain/core/units';
import type { SaveGame } from '@domain/sim/SaveGame';
import type { TimedSave } from './ports/SaveArchive';
import type { SaveRepository } from './ports/SaveRepository';
import type { WallClock } from './ports/WallClock';

/** The model side of saving: a copy at a tick boundary. */
export interface SaveSource {
  /** Steps taken so far; a save is only written when it has moved. */
  readonly tick: number;
  /** `pendingMs`: the loop's time credited but not stepped yet (M2-02b). */
  save(pendingMs: number): SaveGame;
  stateHash(): number;
}

/** What the debug panel shows about the last write. */
export interface SaveStats {
  /** Successful writes this session. */
  readonly count: number;
  readonly failures: number;
  /** Tick and state hash of the last written save (-1 and 0 before the first). */
  readonly tick: number;
  readonly hash: number;
  /** The machine's wall time of the last write (0 before the first). */
  readonly savedAt: number;
  /** Copying the model at the tick boundary, on the main thread. */
  readonly snapshotMs: number;
  /** Checksum, hand-over to IndexedDB and the commit. */
  readonly writeMs: number;
  readonly bytes: number;
}

export interface SaveServiceDeps {
  readonly source: SaveSource;
  /** The loop's time credited but not stepped yet, saved with the game (M2-02b); 0 without. */
  readonly pendingMs?: () => number;
  readonly repository: SaveRepository;
  readonly clock: WallClock;
  /** Autosave period while the game runs (monotonic time). */
  readonly intervalMs: number;
  /**
   * How long after the player's last command the game is saved (M2-04); without it commands
   * wait for the period.
   */
  readonly commandDelayMs?: number;
  /**
   * A catch-up runs (M2-05): nothing is written until it is done, so a save never holds an
   * absence half caught up. A game closed meanwhile catches the whole absence up next time.
   */
  readonly busy?: () => boolean;
  readonly onError: (error: unknown) => void;
}

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

/**
 * Writes the game: every `intervalMs` while it changes, `commandDelayMs` after the player's
 * last command (M2-04), and at once when asked (the tab goes into the background or is
 * closed). The copy is taken synchronously, between steps; the write is asynchronous. Writes
 * never overlap: a save asked for during a write follows it, with the newest copy. A state
 * that is already written is not written again.
 */
export class SaveService {
  readonly #deps: SaveServiceDeps;
  readonly #stats: Mutable<SaveStats> = {
    count: 0,
    failures: 0,
    tick: -1,
    hash: 0,
    savedAt: 0,
    snapshotMs: 0,
    writeMs: 0,
    bytes: 0,
  };
  #lastAttemptMs = Number.NaN;
  /** When a command asked to be saved (monotonic time); NaN when none waits. */
  #commandDueMs = Number.NaN;
  #writing: Promise<void> | null = null;
  #queued = false;
  #stopped = false;

  constructor(deps: SaveServiceDeps) {
    this.#deps = deps;
  }

  get stats(): SaveStats {
    return this.#stats;
  }

  /** False once this tab writes no more (it lost its turn, or the game is being replaced). */
  get running(): boolean {
    return !this.#stopped;
  }

  /**
   * The player sent a command (M2-04): it is saved `commandDelayMs` later, or later still if
   * another follows.
   */
  commandSent(): void {
    const delay = this.#deps.commandDelayMs;
    if (delay !== undefined) {
      this.#commandDueMs = this.#deps.clock.monotonicMs() + delay;
    }
  }

  /** A copy of the game as it is now, for a file or for keeping (M2-04). */
  current(): TimedSave {
    const { source, clock } = this.#deps;
    return { game: source.save(this.#deps.pendingMs?.() ?? 0), savedAt: clock.nowEpochMs() };
  }

  /** A frame listener: saves when the period is over and the game has moved on. */
  readonly onFrame = (monotonicMs: number): void => {
    if (this.#deps.busy?.()) return;
    if (Number.isNaN(this.#lastAttemptMs)) {
      this.#lastAttemptMs = monotonicMs;
      return;
    }
    if (monotonicMs >= this.#commandDueMs) {
      this.#commandDueMs = Number.NaN;
      this.#lastAttemptMs = monotonicMs;
      void this.saveNow();
      return;
    }
    if (monotonicMs - this.#lastAttemptMs < this.#deps.intervalMs) {
      return;
    }
    this.#lastAttemptMs = monotonicMs;
    if (this.#deps.source.tick !== this.#stats.tick) {
      void this.saveNow();
    }
  };

  /** Saves the current state now; resolves when it (and any write before it) is stored. */
  saveNow(): Promise<void> {
    if (this.#stopped || this.#deps.busy?.()) {
      return Promise.resolve();
    }
    if (this.#writing !== null) {
      this.#queued = true;
      return this.#writing;
    }
    this.#writing = this.#writeLoop().finally(() => {
      this.#writing = null;
    });
    return this.#writing;
  }

  /** No more writes from this tab (it lost its turn, is shutting down or being replaced). */
  stop(): void {
    this.#stopped = true;
  }

  /** Writes again after `stop`: the change it was stopped for did not go through (M2-04). */
  resume(): void {
    this.#stopped = false;
  }

  async #writeLoop(): Promise<void> {
    do {
      this.#queued = false;
      await this.#writeOnce();
    } while (this.#queued && !this.#stopped);
  }

  async #writeOnce(): Promise<void> {
    const { source, repository, clock, onError } = this.#deps;
    if (source.tick === this.#stats.tick) {
      return; // Nothing has happened since the last write (paused, or hidden and saved).
    }
    const started = clock.monotonicMs();
    const game = source.save(this.#deps.pendingMs?.() ?? 0);
    const tick = source.tick;
    const hash = source.stateHash();
    const copied = clock.monotonicMs();
    const savedAt: EpochMs = clock.nowEpochMs();
    try {
      const report = await repository.save(game, savedAt);
      const stats = this.#stats;
      stats.count += 1;
      stats.tick = tick;
      stats.hash = hash;
      stats.savedAt = savedAt;
      stats.snapshotMs = copied - started;
      stats.writeMs = clock.monotonicMs() - copied;
      stats.bytes = report.bytes;
    } catch (error) {
      this.#stats.failures += 1;
      onError(error);
    }
  }
}
