import type { CloudAccount, CloudAccountStore } from '../ports/CloudAccountStore';
import { CloudError, type CloudHead, type OpenVault } from '../ports/CloudVault';
import type { PlayerProfile } from '../ports/ProfileStore';
import type { SaveArchive, TimedSave } from '../ports/SaveArchive';
import { isAhead } from './CloudSync';

/** Which colony the start goes on with, once the cloud was asked (ADR-0168). */
export type StartOffer =
  | {
      /** The one on this device. */
      readonly kind: 'local';
      readonly elsewhere: boolean;
      /** Why the cloud could not be asked or read; null when it was. */
      readonly problem: 'offline' | 'signed-out' | 'unreadable' | null;
      /** The cloud's save that lost against this one. */
      readonly over: CloudHead | null;
    }
  | {
      /** The one in the cloud: it went on on another device. */
      readonly kind: 'cloud';
      readonly elsewhere: boolean;
      readonly save: TimedSave;
      readonly head: CloudHead;
      readonly profile: PlayerProfile;
      /** The colony here has something of its own, so it is put aside, not just left. */
      readonly keepLocal: boolean;
    }
  /** A newer version of the game wrote the one in the cloud: the page must load again. */
  | { readonly kind: 'update' };

/** An offer the player can go on with. */
export type ColonyOffer = Exclude<StartOffer, { readonly kind: 'update' }>;

export interface CloudStartDeps {
  readonly openVault: OpenVault;
  readonly accounts: CloudAccountStore;
  readonly archive: Pick<SaveArchive, 'readFile' | 'replace'>;
  readonly onError: (error: unknown) => void;
}

/**
 * Settles at the start whether the colony here or the one in the cloud goes on. The cloud's does
 * whenever another device played since, except where this one was played without a network, and
 * later: then the later one goes on (the owner's rule), and the other is kept. A device that has
 * just signed in always takes the cloud's, so a fresh colony never replaces an old one.
 */
export class CloudStart {
  readonly #deps: CloudStartDeps;

  constructor(deps: CloudStartDeps) {
    this.#deps = deps;
  }

  /** Asks the cloud; changes nothing. */
  async check(local: TimedSave | null): Promise<StartOffer> {
    const account = this.#deps.accounts.load();
    if (!account) return offerLocal();
    try {
      const { head, playingElsewhere: elsewhere } = await this.#deps.openVault(account).state();
      if (!head || (local && !isAhead(head, account))) {
        return offerLocal({ elsewhere });
      }
      const playedAt = account.revision > 0 ? account.offlinePlayedAt : null;
      if (local && playedAt !== null && playedAt > head.savedAt) {
        return offerLocal({ elsewhere, over: head });
      }
      return await this.#fromCloud(head, elsewhere, account, local !== null);
    } catch (error) {
      return offerLocal({ problem: this.#problemOf(error) });
    }
  }

  /**
   * The player goes on with the offered colony: this device plays from now on. False if another
   * one began to play since the offer, which the player has to see first.
   */
  async accept(offer: ColonyOffer, local: TimedSave | null): Promise<boolean> {
    const { accounts, archive } = this.#deps;
    const account = accounts.load();
    const unasked = offer.kind === 'local' && offer.problem !== null;
    if (account && !unasked && !(await this.#lease(account, offer.elsewhere))) return false;
    if (offer.kind === 'cloud') {
      const current = offer.keepLocal ? local : null;
      await archive.replace({ cause: 'cloud', current, next: offer.save });
    }
    if (!account) return true;
    if (offer.kind === 'cloud') {
      const { revision } = offer.head;
      accounts.save({ ...account, revision, offlinePlayedAt: null, keepBase: false });
    } else if (offer.over) {
      accounts.save({ ...account, revision: offer.over.revision, keepBase: true });
    }
    return true;
  }

  async #fromCloud(
    head: CloudHead,
    elsewhere: boolean,
    account: CloudAccount,
    hasLocal: boolean,
  ): Promise<StartOffer> {
    const { file, profile } = await this.#deps.openVault(account).download(head.revision);
    const read = await this.#deps.archive.readFile(file);
    if (read.kind === 'failed') {
      if (read.problem === 'newer') return { kind: 'update' };
      throw new CloudError('unreadable');
    }
    const own = account.revision === 0 || account.offlinePlayedAt !== null;
    const keepLocal = hasLocal && own;
    return { kind: 'cloud', elsewhere, save: read.save, head, profile, keepLocal };
  }

  async #lease(account: CloudAccount, take: boolean): Promise<boolean> {
    try {
      await this.#deps.openVault(account).lease(take);
      return true;
    } catch (error) {
      if (error instanceof CloudError && error.problem === 'playing-elsewhere') return false;
      // The network went away since: the colony goes on, and the cloud settles it later.
      return true;
    }
  }

  #problemOf(error: unknown): 'offline' | 'signed-out' | 'unreadable' {
    const problem = error instanceof CloudError ? error.problem : null;
    if (problem === 'signed-out' || problem === 'unreadable') return problem;
    if (problem === null) this.#deps.onError(error);
    return 'offline';
  }
}

export function offerLocal(
  over: Partial<Extract<StartOffer, { kind: 'local' }>> = {},
): Extract<StartOffer, { kind: 'local' }> {
  return { kind: 'local', elsewhere: false, problem: null, over: null, ...over };
}
