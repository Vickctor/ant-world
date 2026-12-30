import { CloudStart } from '@application/cloud/CloudStart';
import { CloudSync } from '@application/cloud/CloudSync';
import { parseCloudCode, toBase64Url } from '@application/cloud/cloudCode';
import { CloudController } from '@application/controllers/CloudController';
import type { ProfileController } from '@application/controllers/ProfileController';
import type { CloudKeys, CloudVault } from '@application/ports/CloudVault';
import type { SaveArchive } from '@application/ports/SaveArchive';
import type { WallClock } from '@application/ports/WallClock';
import { CLOUD } from '@content/cloud';
import type { Unsubscribe } from '@domain/core/EventBus';
import { HttpCloudVault } from '@infrastructure/cloud/HttpCloudVault';
import { LocalCloudAccountStore } from '@infrastructure/cloud/LocalCloudAccountStore';
import { BrowserWallClock } from '@infrastructure/time/BrowserWallClock';
import { browserStorage } from '../browserPlatform';
import type { GameContainer } from '../GameContainer';

const complain = (error: unknown) => console.error('Hangyavilág: the cloud failed', error);

/** The cloud of this page (ADR-0168): signing in, the start, and the running game's saves. */
export interface CloudTools {
  readonly controller: CloudController;
  readonly start: CloudStart;
  /**
   * Sends the game's saves up while the player is signed in; returns how to stop. `onTaken`: the
   * colony goes on on another device, so this game must end.
   */
  play(game: GameContainer, onTaken: () => void): Unsubscribe;
}

export function browserCloud(archive: SaveArchive, profile: ProfileController): CloudTools {
  const clock = new BrowserWallClock();
  const accounts = new LocalCloudAccountStore(browserStorage());
  const openVault = oneVault(clock);
  const controller = new CloudController({
    ...{ accounts, openVault },
    newSecret: () => toBase64Url(crypto.getRandomValues(new Uint8Array(32))),
    newDevice: () => crypto.randomUUID().replaceAll('-', ''),
    pageUrl: `${window.location.origin}${window.location.pathname}`,
    offered: codeOfLink(),
    onJoined: () => window.location.reload(),
    onError: complain,
  });
  const start = new CloudStart({ accounts, openVault, archive, onError: complain });

  const begin = (game: GameContainer, onTaken: () => void): Unsubscribe | null => {
    const account = accounts.load();
    if (!account) return null;
    const sync = new CloudSync({
      ...{ accounts, clock, onTaken },
      vault: openVault(account),
      newestFile: async () => {
        await game.saves?.saveNow();
        return archive.latestFile();
      },
      profile: profile.getSnapshot,
      everyMs: CLOUD.syncEveryMs,
      firstMs: CLOUD.firstSyncMs,
      onError: complain,
    });
    controller.follow(sync);
    return connect(sync, game);
  };

  return {
    controller,
    start,
    play(game, onTaken) {
      let playing = false;
      let stop: Unsubscribe | null = null;
      const settle = () => {
        const { signedIn } = controller.getSnapshot();
        if (signedIn === playing) return;
        playing = signedIn; // First: beginning tells the controller, which asks here again.
        stop?.();
        stop = signedIn ? begin(game, onTaken) : null;
      };
      const unsubscribe = controller.subscribe(settle);
      settle();
      return () => {
        unsubscribe();
        stop?.();
      };
    },
  };
}

/** The game's frames, the player's hands and the page's coming and going, told to the sync. */
function connect(sync: CloudSync, game: GameContainer): Unsubscribe {
  const stopFrames = game.loop.onFrame(sync.onFrame);
  const onVisibility = () =>
    void (document.visibilityState === 'hidden' ? sync.hide() : sync.show());
  const onLeave = () => sync.close();
  window.addEventListener('pointerdown', sync.touch, true);
  window.addEventListener('keydown', sync.touch, true);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', onLeave);
  return () => {
    stopFrames();
    window.removeEventListener('pointerdown', sync.touch, true);
    window.removeEventListener('keydown', sync.touch, true);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', onLeave);
  };
}

/** The same vault for the same keys: it knows the server's clock, and has its keys derived. */
function oneVault(clock: WallClock): (keys: CloudKeys) => CloudVault {
  let known: { readonly id: string; readonly vault: CloudVault } | null = null;
  return ({ server, secret, device }) => {
    const id = [server, secret, device].join(' ');
    if (known?.id !== id) {
      known = { id, vault: new HttpCloudVault({ server, secret, device }, clock) };
    }
    return known.vault;
  };
}

/**
 * The code of the link this page was opened with, taken out of the address bar and the history;
 * empty if there was none. Such a link opened in a tab where the game is already open starts it
 * again.
 */
function codeOfLink(): string {
  window.addEventListener('hashchange', () => {
    if (parseCloudCode(window.location.hash)) window.location.reload();
  });
  const { hash, pathname, search } = window.location;
  if (!parseCloudCode(hash)) return '';
  window.history.replaceState(null, '', `${pathname}${search}`);
  return hash.slice(1);
}
