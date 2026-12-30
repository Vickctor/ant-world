import type { Unsubscribe } from '@domain/core/EventBus';
import type { CloudSync, SyncStatus } from '../cloud/CloudSync';
import { cloudCodeText, parseCloudCode } from '../cloud/cloudCode';
import type { CloudAccountStore } from '../ports/CloudAccountStore';
import { CloudError, type CloudProblem, type OpenVault } from '../ports/CloudVault';
import type { ViewModelSource } from '../presenters/ViewModelSource';

export interface CloudView {
  readonly signedIn: boolean;
  /** The code of the link the page was opened with, waiting for the player's yes; else empty. */
  readonly offered: string;
  readonly busy: boolean;
  /** `no-code`: what was typed is none; `not-kept`: the browser keeps nothing. */
  readonly problem: CloudProblem | 'no-code' | 'not-kept' | null;
  /** The running game's; `off` where none runs. */
  readonly status: SyncStatus;
  readonly uploadedAt: number | null;
}

export interface CloudControllerDeps {
  readonly accounts: CloudAccountStore;
  readonly openVault: OpenVault;
  readonly newSecret: () => string;
  readonly newDevice: () => string;
  /** The game's address; a device link is this with the code after it. */
  readonly pageUrl: string;
  readonly offered: string;
  /** Signed in to a colony that another device began: the page starts again, to fetch it. */
  readonly onJoined: () => void;
  readonly onError: (error: unknown) => void;
}

/**
 * Signing in and out of the cloud (ADR-0168), for the profile panel and the start page. An invite
 * opens a new vault with a secret made here; a device code opens the one the secret belongs to.
 */
export class CloudController implements ViewModelSource<CloudView> {
  readonly #deps: CloudControllerDeps;
  readonly #listeners = new Set<() => void>();
  #view: CloudView;
  #sync: CloudSync | null = null;
  #stopFollowing: Unsubscribe | null = null;
  /** Kept between two tries, so an invite whose answer was lost on the way is not wasted. */
  #newSecret: string | null = null;

  constructor(deps: CloudControllerDeps) {
    this.#deps = deps;
    const signedIn = deps.accounts.load() !== null;
    this.#view = {
      signedIn,
      offered: signedIn ? '' : deps.offered,
      busy: false,
      problem: null,
      status: 'off',
      uploadedAt: null,
    };
  }

  readonly getSnapshot = (): CloudView => this.#view;

  readonly subscribe = (listener: () => void): Unsubscribe => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  /** Shows how the running game's saves go up. */
  follow(sync: CloudSync): void {
    this.#stopFollowing?.();
    this.#sync = sync;
    const tell = () => this.#set({ status: sync.status, uploadedAt: sync.uploadedAt });
    this.#stopFollowing = sync.subscribe(tell);
    tell();
  }

  async signIn(typed: string): Promise<void> {
    if (this.#view.busy || this.#view.signedIn) return;
    const code = parseCloudCode(typed);
    if (!code) {
      this.#set({ problem: 'no-code' });
      return;
    }
    this.#set({ busy: true, problem: null });
    const { accounts, openVault, newDevice, onJoined } = this.#deps;
    const invited = code.kind === 'invite';
    const keys = {
      server: code.server,
      secret: invited ? this.#secret() : code.value,
      device: newDevice(),
    };
    // Kept before the invite is used up: a secret that cannot be kept would lose the vault.
    if (!accounts.save({ ...keys, revision: 0, offlinePlayedAt: null, keepBase: false })) {
      this.#set({ busy: false, problem: 'not-kept' });
      return;
    }
    try {
      const vault = openVault(keys);
      if (invited) await vault.open(code.value);
      else await vault.state();
    } catch (error) {
      accounts.save(null);
      this.#set({ busy: false, problem: this.#problemOf(error) });
      return;
    }
    this.#newSecret = null;
    if (invited) this.#set({ busy: false, signedIn: true, offered: '' });
    else onJoined();
  }

  /** This device forgets the secret; the colony stays here, and so does the copy in the cloud. */
  signOut(): void {
    const account = this.#deps.accounts.load();
    this.#leave();
    if (!account) return;
    void this.#deps
      .openVault(account)
      .release()
      .catch(() => undefined);
  }

  /** Deletes the cloud's copies, for every device; the colony stays on each of them. */
  async deleteCopies(): Promise<void> {
    const account = this.#deps.accounts.load();
    if (!account || this.#view.busy) return;
    this.#set({ busy: true, problem: null });
    try {
      await this.#deps.openVault(account).destroy();
      this.#leave();
    } catch (error) {
      this.#set({ busy: false, problem: this.#problemOf(error) });
    }
  }

  /** The link that signs another device in; whoever has it can open the colony. */
  deviceLink(): string {
    const account = this.#deps.accounts.load();
    if (!account) return '';
    const { server, secret: value } = account;
    return `${this.#deps.pageUrl}#${cloudCodeText({ kind: 'device', server, value })}`;
  }

  #secret(): string {
    this.#newSecret ??= this.#deps.newSecret();
    return this.#newSecret;
  }

  #leave(): void {
    this.#sync?.stop();
    this.#stopFollowing?.();
    [this.#sync, this.#stopFollowing] = [null, null];
    this.#deps.accounts.save(null);
    this.#set({ signedIn: false, busy: false, problem: null, status: 'off', uploadedAt: null });
  }

  #problemOf(error: unknown): CloudProblem {
    if (error instanceof CloudError) return error.problem;
    this.#deps.onError(error);
    return 'server';
  }

  #set(change: Partial<CloudView>): void {
    this.#view = { ...this.#view, ...change };
    for (const listener of this.#listeners) listener();
  }
}
