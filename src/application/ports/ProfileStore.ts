/** The pictures a player may be known by: the game's own portraits, so no photo is kept. */
export const PROFILE_PICTURES = ['ant', 'queen', 'caterpillar', 'spider'] as const;
export type ProfilePicture = (typeof PROFILE_PICTURES)[number];

export const PROFILE_NAME_MAX_LENGTH = 20;

/** Who plays on this device (MF-02a): not the colony's, so it outlives every colony. */
export interface PlayerProfile {
  /** Empty: the player gave none. */
  readonly name: string;
  readonly picture: ProfilePicture;
}

export const DEFAULT_PROFILE: PlayerProfile = { name: '', picture: 'ant' };

/** Where the player's profile is kept (port; the browser keeps it in its local storage). */
export interface ProfileStore {
  /** The saved profile, or the default for what is missing or unreadable. */
  load(): PlayerProfile;
  save(profile: PlayerProfile): void;
}
