import type { PlayerProfile } from './ProfileStore';

/** The newest save in the cloud; times are on this machine's clock. */
export interface CloudHead {
  readonly revision: number;
  readonly savedAt: number;
  /** The device that sent it. */
  readonly device: string;
}

export interface CloudState {
  /** Null: nothing was sent yet. */
  readonly head: CloudHead | null;
  readonly playingElsewhere: boolean;
}

/** What goes up, sealed: the save as a file, and who plays. */
export interface CloudSave {
  readonly file: Uint8Array;
  readonly profile: PlayerProfile;
}

export interface UploadOptions {
  /** The revision this save goes on from. */
  readonly baseRevision: number;
  readonly savedAt: number;
  /** The save this one replaces lost a conflict: the cloud keeps it for a while. */
  readonly keepBase: boolean;
}

/**
 * Why the cloud did not do what was asked:
 * - `offline`: not reached; `server`: reached, but it failed;
 * - `bad-invite`: used, expired or mistyped; `signed-out`: it does not know this secret;
 * - `newer-save`: another save came since `baseRevision`; `playing-elsewhere`: another device plays;
 * - `too-often`: asked again too soon; `unreadable`: what came down cannot be opened.
 */
export type CloudProblem =
  | 'offline'
  | 'server'
  | 'bad-invite'
  | 'signed-out'
  | 'newer-save'
  | 'playing-elsewhere'
  | 'too-often'
  | 'unreadable';

export class CloudError extends Error {
  readonly problem: CloudProblem;

  constructor(problem: CloudProblem, cause?: unknown) {
    super(`Cloud: ${problem}`, { cause });
    this.name = 'CloudError';
    this.problem = problem;
  }
}

/** One player's saves in the cloud (port). Every call may fail with a `CloudError`. */
export interface CloudVault {
  /** Opens the vault with an invite; asked again it gives the same one. */
  open(invite: string): Promise<CloudState>;
  state(): Promise<CloudState>;
  download(revision: number): Promise<CloudSave>;
  upload(save: CloudSave, options: UploadOptions): Promise<CloudHead>;
  /** This device plays now; with `take` even if another one does. */
  lease(take: boolean): Promise<CloudState>;
  /** This device plays no more; sent even while the page closes. */
  release(): Promise<void>;
  /** Deletes everything the cloud keeps of the player. */
  destroy(): Promise<void>;
}

/** What finds and opens a vault. */
export interface CloudKeys {
  readonly server: string;
  /** Opens the saves and signs in; never leaves the player's own devices. */
  readonly secret: string;
  readonly device: string;
}

export type OpenVault = (keys: CloudKeys) => CloudVault;
