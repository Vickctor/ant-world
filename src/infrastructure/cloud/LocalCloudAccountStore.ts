import type { CloudAccount, CloudAccountStore } from '@application/ports/CloudAccountStore';
import type { KeyValueStorage } from '../settings/LocalSettingsStore';

const KEY = 'hangyavilag.cloud';

/** The sign-in in the browser's local storage (ADR-0169); a damaged one counts as signed out. */
export class LocalCloudAccountStore implements CloudAccountStore {
  readonly #storage: KeyValueStorage | null;

  constructor(storage: KeyValueStorage | null) {
    this.#storage = storage;
  }

  load(): CloudAccount | null {
    try {
      const raw = JSON.parse(this.#storage?.getItem(KEY) ?? 'null') as Record<string, unknown>;
      const { server, secret, device, revision, offlinePlayedAt, keepBase } = raw ?? {};
      if (typeof server !== 'string' || typeof secret !== 'string') return null;
      if (typeof device !== 'string' || typeof revision !== 'number') return null;
      return {
        ...{ server, secret, device, revision },
        offlinePlayedAt: typeof offlinePlayedAt === 'number' ? offlinePlayedAt : null,
        keepBase: keepBase === true,
      };
    } catch {
      return null;
    }
  }

  save(account: CloudAccount | null): boolean {
    try {
      if (!this.#storage) return false;
      this.#storage.setItem(KEY, JSON.stringify(account));
      return true;
    } catch {
      return false;
    }
  }
}
