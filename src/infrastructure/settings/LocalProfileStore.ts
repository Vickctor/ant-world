import {
  DEFAULT_PROFILE,
  type PlayerProfile,
  PROFILE_NAME_MAX_LENGTH,
  PROFILE_PICTURES,
  type ProfileStore,
} from '@application/ports/ProfileStore';
import type { KeyValueStorage } from './LocalSettingsStore';

const KEY = 'hangyavilag.profile';

/**
 * The player's profile in the browser's local storage (MF-02a). What is missing or unreadable
 * falls back to the default; where the storage refuses to write, the profile lasts until the
 * page is left (the controller holds it).
 */
export class LocalProfileStore implements ProfileStore {
  readonly #storage: KeyValueStorage | null;

  constructor(storage: KeyValueStorage | null) {
    this.#storage = storage;
  }

  load(): PlayerProfile {
    let raw: Partial<Record<keyof PlayerProfile, unknown>> | null = null;
    try {
      raw = JSON.parse(this.#storage?.getItem(KEY) ?? 'null');
    } catch {
      raw = null;
    }
    const name = raw?.name;
    return {
      name: typeof name === 'string' ? name.slice(0, PROFILE_NAME_MAX_LENGTH) : '',
      picture:
        PROFILE_PICTURES.find((picture) => picture === raw?.picture) ?? DEFAULT_PROFILE.picture,
    };
  }

  save(profile: PlayerProfile): void {
    try {
      this.#storage?.setItem(KEY, JSON.stringify(profile));
    } catch {
      // Private mode or a full storage: not kept for the next start.
    }
  }
}
