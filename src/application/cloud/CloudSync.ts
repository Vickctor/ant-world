import type { Unsubscribe } from '@domain/core/EventBus';
import type { CloudAccount, CloudAccountStore } from '../ports/CloudAccountStore';
import { CloudError, type CloudHead, type CloudState, type CloudVault } from '../ports/CloudVault';
import type { PlayerProfile } from '../ports/ProfileStore';
import type { SavedFile } from '../ports/SaveArchive';
import type { WallClock } from '../ports/WallClock';

/** `off`: not signed in; `taken`: the colony goes on on another device. */
export type SyncStatus = 'off' | 'waiting' | 'saved' | 'offline' | 'signed-out' | 'taken';

export interface CloudSyncDeps {
  readonly vault: CloudVault;
  readonly accounts: CloudAccountStore;
  /** Saves the running game, then gives its newest stored copy. */
  readonly newestFile: () => Promise<SavedFile | null>;
  readonly profile: () => PlayerProfile;
  readonly clock: WallClock;
  readonly everyMs: number;
  readonly firstMs: number;
  /** The colony goes on elsewhere: this game must stop, and write no more. */
  readonly onTaken: () => void;
  readonly onError: (error: unknown) => void;
}

/**
 * Sends the running colony up now and then (ADR-0169). The game saves on this device as before;
 * this only copies those saves, one at a time, and never holds the game up. The cloud takes a save
 * only from the device that plays, and only on top of the save that device knew; anything else
 * means the colony went on elsewhere, and this game stops rather than run beside it.
 */
export class CloudSync {
  readonly #deps: CloudSyncDeps;
  readonly #listeners = new Set<() => void>();
  #jobs: Promise<void> = Promise.resolve();
  #pending = false;
  #dueMs = Number.NaN;
  #status: SyncStatus = 'waiting';
  /** The save that is up there already, by its time. */
  #uploadedAt: number | null = null;
  /** The player did something since the last save that went up. */
  #touched = false;
  #hidden = false;
  #stopped = false;

  constructor(deps: CloudSyncDeps) {
    this.#deps = deps;
  }

  get status(): SyncStatus {
    return this.#status;
  }

  /** When the save in the cloud was made; null before the first of this session. */
  get uploadedAt(): number | null {
    return this.#uploadedAt;
  }

  subscribe(listener: () => void): Unsubscribe {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  /** A frame listener: sends the colony up when its time comes. */
  readonly onFrame = (monotonicMs: number): void => {
    if (Number.isNaN(this.#dueMs)) this.#dueMs = monotonicMs + this.#deps.firstMs;
    if (monotonicMs < this.#dueMs) return;
    this.#dueMs = monotonicMs + this.#deps.everyMs;
    void this.sync();
  };

  /** The player clicked or pressed a key: what is played now is worth keeping. */
  readonly touch = (): void => {
    this.#touched = true;
  };

  /** Sends the colony up as it is now. */
  sync(): Promise<void> {
    if (this.#pending) return this.#jobs;
    this.#pending = true;
    return this.#run(async () => {
      this.#pending = false;
      await this.#send();
    });
  }

  /** The page went into the background: the colony goes up, and another device may play. */
  hide(): Promise<void> {
    this.#hidden = true;
    void this.sync();
    return this.#run(async () => {
      if (this.#hidden) await this.#deps.vault.release();
    });
  }

  /** The page is seen again: goes on only if the colony did not go on elsewhere. */
  show(): Promise<void> {
    this.#hidden = false;
    return this.#run(async () => {
      this.#check(await this.#deps.vault.lease(false));
    });
  }

  /** The page closes; nothing more can be sent but this. */
  close(): void {
    if (!this.#stopped) void this.#deps.vault.release().catch(() => undefined);
  }

  /** Signing out, or the end of the game: nothing more goes up. */
  stop(): void {
    this.#stopped = true;
    this.#tell('off');
  }

  #run(job: () => Promise<void>): Promise<void> {
    this.#jobs = this.#jobs.then(async () => {
      if (this.#stopped) return;
      try {
        await job();
      } catch (error) {
        await this.#failed(error);
      }
    });
    return this.#jobs;
  }

  async #send(): Promise<void> {
    const { accounts, vault, newestFile, profile } = this.#deps;
    const saved = await newestFile();
    const account = accounts.load();
    if (!saved || !account || this.#stopped) return;
    if (saved.savedAt === this.#uploadedAt) {
      this.#check(await vault.lease(false));
      return;
    }
    const touched = this.#touched;
    this.#touched = false;
    try {
      const head = await vault.upload(
        { file: saved.file, profile: profile() },
        { baseRevision: account.revision, savedAt: saved.savedAt, keepBase: account.keepBase },
      );
      this.#uploadedAt = saved.savedAt;
      this.#keep(account, { revision: head.revision, offlinePlayedAt: null, keepBase: false });
      this.#tell('saved');
    } catch (error) {
      this.#touched ||= touched;
      if (this.#touched && unreached(error))
        this.#keep(account, { offlinePlayedAt: saved.savedAt });
      throw error;
    }
  }

  async #failed(error: unknown): Promise<void> {
    const problem = error instanceof CloudError ? error.problem : null;
    if (problem === 'too-often') return;
    if (problem === 'playing-elsewhere') return this.#taken();
    if (problem === 'signed-out') return this.#tell('signed-out');
    if (problem === 'newer-save') return this.#behind();
    if (problem === null) this.#deps.onError(error);
    this.#tell('offline');
  }

  /** Another save is on top: ours, whose answer was lost on the way, or another device's. */
  async #behind(): Promise<void> {
    try {
      this.#check(await this.#deps.vault.state());
    } catch {
      this.#tell('offline');
    }
  }

  #check({ head, playingElsewhere }: CloudState): void {
    const account = this.#deps.accounts.load();
    if (!account) return;
    if (playingElsewhere || isAhead(head, account)) {
      this.#taken();
      return;
    }
    if (head && head.revision > account.revision) this.#keep(account, { revision: head.revision });
    this.#tell('saved');
  }

  #taken(): void {
    // The cloud gave this device the turn if it was free: the other one keeps it.
    void this.#deps.vault.release().catch(() => undefined);
    this.#stopped = true;
    this.#tell('taken');
    this.#deps.onTaken();
  }

  #keep(account: CloudAccount, change: Partial<CloudAccount>): void {
    // Signed out meanwhile: it must not come back.
    if (this.#deps.accounts.load()) this.#deps.accounts.save({ ...account, ...change });
  }

  #tell(status: SyncStatus): void {
    this.#status = status;
    for (const listener of this.#listeners) listener();
  }
}

/** Whether another device sent something this one has not seen. */
export function isAhead(head: CloudHead | null, account: CloudAccount): boolean {
  return head !== null && head.revision !== account.revision && head.device !== account.device;
}

function unreached(error: unknown): boolean {
  return error instanceof CloudError && (error.problem === 'offline' || error.problem === 'server');
}
