import type { Unsubscribe } from '@domain/core/EventBus';
import type { EpochMs } from '@domain/core/units';
import type {
  ReplaceCause,
  Replacement,
  SaveArchive,
  SaveCopy,
  TimedSave,
} from '../ports/SaveArchive';
import type { SaveProblem } from '../ports/SaveRepository';
import type { StoragePersistence } from '../ports/StoragePersistence';

/** The game being played, as far as the saves page touches it (the `SaveService`). */
export interface RunningGame {
  /** Saves now; resolves when it is stored. */
  saveNow(): Promise<void>;
  /** No more writes until `resume`. */
  stop(): void;
  resume(): void;
  current(): TimedSave;
}

export type SavesActivity = 'idle' | 'loading' | 'working';
/** What went wrong last, for the page to say; null while nothing did. */
export type SavesFailure = 'list' | 'export' | 'replace' | null;
/** Whether the browser may clear the saves by itself; unknown until asked. */
export type PersistenceState = 'unknown' | 'persistent' | 'best-effort';

export interface SavesState {
  /** Every stored copy; null until they are listed. */
  readonly copies: readonly SaveCopy[] | null;
  readonly activity: SavesActivity;
  readonly failure: SavesFailure;
  /** A file read for import, waiting for the player's yes. */
  readonly pendingImport: TimedSave | null;
  /** Why the last file could not be read. */
  readonly importProblem: SaveProblem | null;
  readonly persistence: PersistenceState;
}

/** A save as a file, with what the page names it after. */
export interface ExportedSave {
  readonly bytes: Uint8Array;
  readonly colonyName: string;
  readonly savedAt: EpochMs;
}

export interface SavesControllerDeps {
  readonly archive: SaveArchive;
  /** The game being played; null on the restore page, where none could start. */
  readonly game: RunningGame | null;
  readonly persistence: StoragePersistence | null;
  /** A change is stored: the page starts again, with the new latest save. */
  readonly onReplaced: () => void;
  readonly onError: (error: unknown) => void;
}

const INITIAL: SavesState = {
  copies: null,
  activity: 'idle',
  failure: null,
  pendingImport: null,
  importProblem: null,
  persistence: 'unknown',
};

/**
 * The saves page's actions (M2-04, ADR-0036): the copies, export and import, restoring a copy,
 * and the persistent storage. Every change of the game that is played first keeps the running
 * one as the previous copy, so it can be undone once; while it is stored, the game writes
 * nothing, so an autosave cannot come between.
 */
export class SavesController {
  readonly #deps: SavesControllerDeps;
  readonly #listeners = new Set<() => void>();
  #state: SavesState = INITIAL;

  constructor(deps: SavesControllerDeps) {
    this.#deps = deps;
  }

  get state(): SavesState {
    return this.#state;
  }

  /** Whether a colony is being played (the in-game page) or not (the restore page). */
  get running(): boolean {
    return this.#deps.game !== null;
  }

  subscribe(listener: () => void): Unsubscribe {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  /** Lists the stored copies again (the page opens). */
  async open(): Promise<void> {
    this.#set({ activity: 'loading', failure: null, pendingImport: null, importProblem: null });
    try {
      const copies = await this.#deps.archive.list();
      this.#set({ copies, activity: 'idle' });
    } catch (error) {
      this.#deps.onError(error);
      this.#set({ activity: 'idle', failure: 'list' });
    }
  }

  /** The running game as a file; null where none runs, or the file could not be made. */
  async exportFile(): Promise<ExportedSave | null> {
    const game = this.#deps.game;
    if (!game) return null;
    try {
      const save = game.current();
      const bytes = await this.#deps.archive.exportFile(save);
      return { bytes, colonyName: save.game.config.colonyName, savedAt: save.savedAt };
    } catch (error) {
      this.#deps.onError(error);
      this.#set({ failure: 'export' });
      return null;
    }
  }

  /** Reads a file for import; it waits for `confirmImport`. */
  async readFile(bytes: Uint8Array): Promise<void> {
    this.#set({ activity: 'working', pendingImport: null, importProblem: null, failure: null });
    const result = await this.#deps.archive.readFile(bytes);
    this.#set(
      result.kind === 'read'
        ? { activity: 'idle', pendingImport: result.save }
        : { activity: 'idle', importProblem: result.problem },
    );
  }

  cancelImport(): void {
    this.#set({ pendingImport: null, importProblem: null });
  }

  /** Plays the file read last, from its own time on. */
  async confirmImport(): Promise<void> {
    const save = this.#state.pendingImport;
    if (save && (await this.#replace('import', save))) this.#deps.onReplaced();
  }

  /** Plays a stored copy, from its own time on. */
  async restore(id: string): Promise<void> {
    if (await this.#replace('restore', { copy: id })) this.#deps.onReplaced();
  }

  /**
   * A new colony is about to start (M2-03): the running one becomes the previous copy, and
   * nothing more is written. False if it could not be kept; the new colony still starts.
   */
  keepForNewColony(): Promise<boolean> {
    return this.#replace('new-colony', null);
  }

  /** A stored copy as it is, for a bug report. */
  rawFile(id: string): Promise<Uint8Array | null> {
    return this.#deps.archive.rawFile(id).catch((error: unknown) => {
      this.#deps.onError(error);
      return null;
    });
  }

  /**
   * Learns whether the saves are kept for good, and with `ask` asks the browser for it where
   * they are not (after a new colony, and at every start until it is given).
   */
  async checkPersistence(ask: boolean): Promise<void> {
    const persistence = this.#deps.persistence;
    if (!persistence) return;
    let kept = await persistence.persisted();
    if (!kept && ask) kept = await persistence.persist();
    this.#set({ persistence: kept ? 'persistent' : 'best-effort' });
  }

  async #replace(cause: ReplaceCause, next: Replacement['next']): Promise<boolean> {
    const game = this.#deps.game;
    this.#set({ activity: 'working', failure: null });
    try {
      let current: TimedSave | null = null;
      if (game) {
        await game.saveNow();
        game.stop();
        current = game.current();
      }
      await this.#deps.archive.replace({ cause, current, next });
      // Still working: the page starts again now.
      this.#set({ pendingImport: null });
      return true;
    } catch (error) {
      game?.resume();
      this.#deps.onError(error);
      this.#set({ activity: 'idle', failure: 'replace' });
      return false;
    }
  }

  #set(change: Partial<SavesState>): void {
    this.#state = { ...this.#state, ...change };
    for (const listener of this.#listeners) listener();
  }
}
