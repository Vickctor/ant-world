import type { Installer, Updates } from '@application/ports/Releases';
import { SAVE_SCHEMA_VERSION } from '@domain/sim/SaveGame';
import { BrowserInstaller } from '@infrastructure/offline/BrowserInstaller';
import { keepFiles } from '@infrastructure/offline/keepFiles';
import { ReleaseWatch, watchBrowser } from '@infrastructure/offline/ReleaseWatch';
import { BUILD } from './appVersion';

export interface Offline {
  readonly installer: Installer;
  readonly updates: Updates;
  /** Once the game runs: keeps its files, and looks out for a new version. */
  started(): void;
}

/**
 * The installed game and its updates (M11-02, ADR-0185). Made first at the start, because the
 * browser offers the installation before the game is up. The dev server keeps and watches nothing.
 */
export function browserOffline(): Offline {
  const base = import.meta.env.BASE_URL;
  const updates = new ReleaseWatch(
    { build: BUILD, saveSchema: SAVE_SCHEMA_VERSION },
    watchBrowser(base),
  );
  return {
    installer: new BrowserInstaller(window),
    updates,
    started: () => {
      if (!import.meta.env.PROD) return;
      void keepFiles(base);
      updates.start();
    },
  };
}
