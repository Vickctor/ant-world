import { SOIL_MATERIALS } from '@content/soil/soilMaterials';
import { SoilMaterialTable } from '@domain/soil/SoilMaterial';
import { WebLocksTabLock } from '@infrastructure/locks/WebLocksTabLock';
import { IndexedDbSaveRepository } from '@infrastructure/persistence/IndexedDbSaveRepository';
import { SaveCodec } from '@infrastructure/persistence/SaveCodec';
import { App } from '@ui/App';
import { StartNotice } from '@ui/screens/StartNotice';
import { type ReactNode, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { APP_VERSION } from './appVersion';
import { DebugPanel } from './debug/DebugPanel';
import { browserPlatform, GameContainer, type ResumedGame } from './GameContainer';
import { parseLaunchOptions, randomSeed } from './launchOptions';

/** One colony per browser profile: every tab asks for this lock (ADR-0018). */
const TAB_LOCK = 'hangyavilag-colony';

/**
 * Starts the game: waits for this tab's turn, loads the save, then runs and saves the colony.
 * A save that cannot be loaded stops the start, so it is never overwritten.
 */
export async function startGame(root: HTMLElement): Promise<void> {
  const launch = parseLaunchOptions(window.location.search);
  const ui = createRoot(root);
  const show = (node: ReactNode) => ui.render(<StrictMode>{node}</StrictMode>);

  show(<StartNotice kind="loading" />);
  let waited = false;
  const lease = await new WebLocksTabLock(TAB_LOCK).acquire(() => {
    waited = true;
    show(<StartNotice kind="other-tab" />);
  });
  if (waited) {
    show(<StartNotice kind="loading" />);
  }

  const repository = new IndexedDbSaveRepository(
    new SaveCodec(APP_VERSION, new SoilMaterialTable(SOIL_MATERIALS)),
    { onProblem: (error) => console.warn('Hangyavilág: a saved copy did not load', error) },
  );
  const loadStarted = performance.now();
  const loaded = await repository.load();
  const loadMs = performance.now() - loadStarted;
  // A new game asked for in the URL starts even over a save that does not load: the debug
  // way out. Otherwise a failed save stops the start, so it is never overwritten.
  if (loaded.kind === 'failed' && !launch.newGame) {
    show(<StartNotice kind="save-failed" problems={loaded.problems} />);
    return;
  }
  const resume: ResumedGame | null =
    loaded.kind === 'loaded' && !launch.newGame
      ? { game: loaded.game, copy: loaded.copy, problems: loaded.problems, loadMs }
      : null;

  const game = new GameContainer(
    {
      debug: launch.debug,
      seed: launch.seed ?? randomSeed(),
      phase: launch.phase ?? 'founding',
      resume,
    },
    browserPlatform(repository),
  );
  show(
    <>
      <App hud={game.hud} />
      {game.debug && <DebugPanel controller={game.debug.controller} view={game.debug.presenter} />}
    </>,
  );

  // Hidden: the tab was switched away from or minimised, and may never be seen again.
  const saveWhenHidden = () => {
    if (document.visibilityState === 'hidden') {
      void game.saves?.saveNow();
    }
  };
  // Leaving: closing or reloading. Chromium drops IndexedDB writes begun later in the unload
  // (`pagehide`, the last `visibilitychange`); the requests issued here, in this task and its
  // microtasks, are kept. `pagehide` stays for browsers that skip `beforeunload`.
  const saveOnLeave = () => void game.saves?.saveNow();
  document.addEventListener('visibilitychange', saveWhenHidden);
  window.addEventListener('beforeunload', saveOnLeave);
  window.addEventListener('pagehide', saveOnLeave);
  game.start();

  import.meta.hot?.dispose(async () => {
    document.removeEventListener('visibilitychange', saveWhenHidden);
    window.removeEventListener('beforeunload', saveOnLeave);
    window.removeEventListener('pagehide', saveOnLeave);
    game.dispose();
    await game.saves?.saveNow();
    game.saves?.stop();
    await repository.close();
    lease.release();
    ui.unmount();
  });
}
