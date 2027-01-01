import type { Installer, InstallViewModel } from '@application/ports/Releases';

/** Chromium's offer to install the page; the other browsers do not have it. */
interface InstallPrompt extends Event {
  prompt(): Promise<unknown>;
}

/** The browser's window, as far as the installer needs it; tests pass a small one. */
export type InstallWindow = Pick<Window, 'addEventListener' | 'matchMedia'> & {
  readonly navigator: Pick<Navigator, 'userAgent'> & {
    /** Safari on an iPad: the page runs from the home screen. */
    readonly standalone?: boolean;
  };
};

/**
 * Putting the game on the device (M11-02). It has to exist before the page is up: Chromium makes
 * its offer once, early, and only the player's click may take it.
 */
export class BrowserInstaller implements Installer {
  readonly #window: InstallWindow;
  readonly #listeners = new Set<() => void>();
  #offer: InstallPrompt | null = null;
  #snapshot: InstallViewModel;

  constructor(source: InstallWindow) {
    this.#window = source;
    this.#snapshot = { way: this.#way() };
    source.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      this.#offer = event as InstallPrompt;
      this.#tell();
    });
    source.addEventListener('appinstalled', () => {
      this.#offer = null;
      this.#tell();
    });
  }

  async install(): Promise<void> {
    const offer = this.#offer;
    // An offer can be taken once; the browser makes another if the player says no.
    this.#offer = null;
    this.#tell();
    await offer?.prompt();
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  readonly getSnapshot = (): InstallViewModel => this.#snapshot;

  #way(): InstallViewModel['way'] {
    const { navigator } = this.#window;
    const installed =
      navigator.standalone === true ||
      this.#window.matchMedia('(display-mode: standalone)').matches;
    if (installed) return 'none';
    if (this.#offer) return 'offer';
    const safari = /Version\/[\d.]+.*Safari\//.test(navigator.userAgent);
    return safari ? 'byHand' : 'none';
  }

  #tell(): void {
    const way = this.#way();
    if (way === this.#snapshot.way) return;
    this.#snapshot = { way };
    for (const listener of this.#listeners) listener();
  }
}
