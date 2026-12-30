import type { CloudKeys } from './CloudVault';

/** This device's sign-in, and how far it is with the cloud (ADR-0169). */
export interface CloudAccount extends CloudKeys {
  /** The cloud's revision that the colony here goes on from; 0 before the first. */
  readonly revision: number;
  /** The last save the player played for that could not go up; null when all did. */
  readonly offlinePlayedAt: number | null;
  /** The next upload replaces a save that lost a conflict. */
  readonly keepBase: boolean;
}

/** Where the sign-in is kept (port; the browser keeps it in its local storage). */
export interface CloudAccountStore {
  load(): CloudAccount | null;
  /** Null signs out. False if it could not be kept. */
  save(account: CloudAccount | null): boolean;
}
