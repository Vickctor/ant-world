import type { Unsubscribe } from '@domain/core/EventBus';
import {
  type PlayerProfile,
  PROFILE_NAME_MAX_LENGTH,
  type ProfilePicture,
  type ProfileStore,
} from '../ports/ProfileStore';
import type { ViewModelSource } from '../presenters/ViewModelSource';

/** The player's profile (MF-02a), for the start page and the top bar; kept at every change. */
export class ProfileController implements ViewModelSource<PlayerProfile> {
  readonly #store: ProfileStore;
  readonly #listeners = new Set<() => void>();
  #profile: PlayerProfile;

  constructor(store: ProfileStore) {
    this.#store = store;
    this.#profile = store.load();
  }

  readonly getSnapshot = (): PlayerProfile => this.#profile;

  readonly subscribe = (listener: () => void): Unsubscribe => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  setName(name: string): void {
    this.#change({ ...this.#profile, name: name.trim().slice(0, PROFILE_NAME_MAX_LENGTH) });
  }

  setPicture(picture: ProfilePicture): void {
    this.#change({ ...this.#profile, picture });
  }

  /** The profile another device sent with the colony (ADR-0169); a name is not lost for none. */
  adopt({ name, picture }: PlayerProfile): void {
    this.#change({ name: name || this.#profile.name, picture });
  }

  #change(next: PlayerProfile): void {
    if (next.name === this.#profile.name && next.picture === this.#profile.picture) return;
    this.#profile = next;
    this.#store.save(next);
    for (const listener of this.#listeners) listener();
  }
}
