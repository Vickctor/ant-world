import type { CloudAccount, CloudAccountStore } from '@application/ports/CloudAccountStore';
import {
  CloudError,
  type CloudHead,
  type CloudKeys,
  type CloudProblem,
  type CloudSave,
  type CloudState,
  type CloudVault,
  type UploadOptions,
} from '@application/ports/CloudVault';

/** The server's rules in memory (its own tests hold them): one vault, seen by each device. */
export class FakeCloud {
  readonly saves: (CloudSave & UploadOptions)[] = [];
  head: CloudHead | null = null;
  playing: string | null = null;
  /** Every call fails with this until it is cleared. */
  problem: CloudProblem | null = null;
  /** The next upload arrives, but its answer is lost. */
  loseAnswer = false;
  invite = 'ABCD-EFGH-JKMN-PQRS';
  exists = true;

  readonly vaultOf = ({ device }: Pick<CloudKeys, 'device'>): CloudVault => ({
    open: async (invite) => {
      this.#check();
      if (invite !== this.invite) throw new CloudError('bad-invite');
      return this.#state(device);
    },
    state: async () => {
      this.#check();
      return this.#state(device);
    },
    download: async (revision) => {
      this.#check();
      const save = this.saves[revision - 1];
      if (!save) throw new CloudError('server');
      return save;
    },
    upload: async (save, options) => {
      this.#check();
      this.#lease(device, false);
      if (options.baseRevision !== this.saves.length) throw new CloudError('newer-save');
      this.saves.push({ ...save, ...options });
      this.head = { revision: this.saves.length, savedAt: options.savedAt, device };
      if (this.loseAnswer) {
        this.loseAnswer = false;
        throw new CloudError('offline');
      }
      return this.head;
    },
    lease: async (take) => {
      this.#check();
      this.#lease(device, take);
      return this.#state(device);
    },
    release: async () => {
      this.#check();
      if (this.playing === device) this.playing = null;
    },
    destroy: async () => {
      this.#check();
      this.exists = false;
    },
  });

  #check(): void {
    if (this.problem) throw new CloudError(this.problem);
    if (!this.exists) throw new CloudError('signed-out');
  }

  #lease(device: string, take: boolean): void {
    if (this.playing !== null && this.playing !== device && !take) {
      throw new CloudError('playing-elsewhere');
    }
    this.playing = device;
  }

  #state(device: string): CloudState {
    const playingElsewhere = this.playing !== null && this.playing !== device;
    return { head: this.head, playingElsewhere };
  }
}

export class MemoryAccounts implements CloudAccountStore {
  account: CloudAccount | null;
  refuses = false;

  constructor(account: CloudAccount | null = null) {
    this.account = account;
  }

  load(): CloudAccount | null {
    return this.account;
  }

  save(account: CloudAccount | null): boolean {
    if (this.refuses) return false;
    this.account = account;
    return true;
  }
}

export function signedIn(device: string, over: Partial<CloudAccount> = {}): CloudAccount {
  return {
    ...{ server: 'https://saves.example', secret: 's'.repeat(43), device },
    ...{ revision: 0, offlinePlayedAt: null, keepBase: false },
    ...over,
  };
}
