import type { SaveArchive } from '@application/ports/SaveArchive';
import type { StoragePersistence } from '@application/ports/StoragePersistence';
import { SavesPresenter } from '@application/presenters/SavesPresenter';
import { type RunningGame, SavesController } from '@application/saves/SavesController';
import { HUD_BALANCE } from '@content/balance/hud';

/** The saves page's controller and presenter (M2-04, ADR-0036). */
export interface SavesTools {
  readonly controller: SavesController;
  readonly presenter: SavesPresenter;
}

export interface SavesToolsDeps {
  readonly archive: SaveArchive;
  /** The game being played; null for the restore page. */
  readonly game: RunningGame | null;
  readonly persistence: StoragePersistence | null;
  /** This session's last save (0 before the first). */
  readonly lastSavedAt: () => number;
  /** The game went on from an older copy of the ring. */
  readonly fellBack: boolean;
  /** A change is stored: the page starts again. */
  readonly onReplaced: () => void;
}

/** Builds the saves page, for the running game or for the restore page. */
export function assembleSaves(deps: SavesToolsDeps): SavesTools {
  const controller = new SavesController({
    archive: deps.archive,
    game: deps.game,
    persistence: deps.persistence,
    onReplaced: deps.onReplaced,
    onError: (error) => console.error('Hangyavilág: the saves page failed', error),
  });
  const presenter = new SavesPresenter({
    controller,
    lastSavedAt: deps.lastSavedAt,
    fellBack: deps.fellBack,
    fellBackShowMs: HUD_BALANCE.saveFallbackNotice.showMs,
  });
  return { controller, presenter };
}
