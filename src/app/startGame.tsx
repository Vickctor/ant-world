import type { NewGameChoice } from '@application/newGame';
import { SOIL_MATERIALS } from '@content/soil/soilMaterials';
import { SoilMaterialTable } from '@domain/soil/SoilMaterial';
import { WebLocksTabLock } from '@infrastructure/locks/WebLocksTabLock';
import { IndexedDbSaveRepository } from '@infrastructure/persistence/IndexedDbSaveRepository';
import { SaveCodec } from '@infrastructure/persistence/SaveCodec';
import { StartNotice } from '@ui/screens/StartNotice';
import { type ReactNode, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { APP_VERSION } from './appVersion';
import { browserPlatform } from './browserPlatform';
import { chooseGame, type Loaded } from './chooseGame';
import { GameContainer } from './GameContainer';
import { GameScreen } from './GameScreen';
import type { GameOptions } from './gameOptions';
import { parseLaunchOptions } from './launchOptions';
import { nameOffers } from './nameOffers';
import { leaveNewGameRequest } from './newGameRequest';
import type { GameView } from './scene/GameView';
import { startScreens } from './startScreens';

/** One colony per browser profile: every tab asks for this lock (ADR-0018). */
const TAB_LOCK = 'hangyavilag-colony';
/** The game loop waits at most this long for the 3D view's first frame. */
const VIEW_WARM_UP_LIMIT_MS = 8_000;

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

type Show = (node: ReactNode) => void;

/**
 * Starts the game: waits for this tab's turn, loads the save, asks about a new colony where
 * there is none (M2-03), then runs and saves the colony. A save that cannot be loaded stops
 * the start, so it is never overwritten.
 */
export async function startGame(root: HTMLElement): Promise<void> {
  const launch = parseLaunchOptions(window.location.search);
  // The 3D view (three.js) is its own chunk: it downloads, with its textures, while the tab waits for its lock, the
  // save loads and the player names the colony.
  const scene3d = launch.scene ? loadScene3d() : null;
  const ui = createRoot(root);
  const show: Show = (node) => ui.render(<StrictMode>{node}</StrictMode>);
  const lease = await tabTurn(show);

  const { repository, loaded } = await loadSave();
  const options = await chooseGame(launch, loaded, startScreens(show, repository));
  if (!options) return;

  const game = createGame(options, repository);
  let view: GameView | null = null;
  let scene: ReactNode = null;
  if (scene3d) {
    const { gameView, GameCanvas, surfaces } = await scene3d;
    view = gameView(game, surfaces, launch.backend, launch.repeat);
    scene = <GameCanvas view={view} onFrame={(listener) => game.loop.onFrame(listener)} />;
  }
  show(
    <GameScreen
      game={game}
      scene={scene}
      frameCost={view?.picture.cost}
      antEye={view ? () => view.scene?.eye ?? null : undefined}
      names={nameOffers()}
      onNewGame={(choice) => void startOver(game, choice)}
      onDebugColony={(workers) => void debugColony(game, workers)}
      onReload={() => window.location.reload()}
    />,
  );
  const stopSaving = saveOnLeaving(game);
  // The 3D view warms up first (shaders), so its long first frame is not taken for an
  // absence; a view that takes too long, or fails, does not hold the colony up.
  if (view) {
    await Promise.race([view.ready, delay(VIEW_WARM_UP_LIMIT_MS)]);
  }
  game.start();
  // Asked after a new colony, and at every start until the browser gives it (M2-04).
  void game.savesPage?.controller.checkPersistence(true);

  import.meta.hot?.dispose(async () => {
    stopSaving();
    game.dispose();
    view?.dispose();
    await game.saves?.saveNow();
    game.saves?.stop();
    await repository.close();
    lease.release();
    ui.unmount();
  });
}

/** The 3D view's code, and what its scene is built from as soon as the code is there. */
async function loadScene3d() {
  const [{ gameView, loadSurfaces }, { GameCanvas }] = await Promise.all([
    import('./gameView'),
    import('./scene/GameCanvas'),
  ]);
  const surfaces = loadSurfaces();
  // A failure is the view's to tell, once it is there to wait for them.
  surfaces.catch(() => undefined);
  return { gameView, GameCanvas, surfaces };
}

function createGame(options: GameOptions, repository: IndexedDbSaveRepository): GameContainer {
  const game = new GameContainer(options, browserPlatform(repository));
  // A new colony never knew the garden: only older ones are told of the forest (M7-02c3).
  if (!options.resume && !options.debug) game.settings.readForestNews();
  return game;
}

/** Waits for this tab's turn (ADR-0018), telling the player when another tab has the colony. */
async function tabTurn(show: Show) {
  show(<StartNotice kind="loading" />);
  let waited = false;
  const lease = await new WebLocksTabLock(TAB_LOCK).acquire(() => {
    waited = true;
    show(<StartNotice kind="other-tab" />);
  });
  if (waited) {
    show(<StartNotice kind="loading" />);
  }
  return lease;
}

/** Opens the save repository and loads the newest good copy, timing it for the debug panel. */
async function loadSave(): Promise<{ repository: IndexedDbSaveRepository; loaded: Loaded }> {
  const repository = new IndexedDbSaveRepository(
    new SaveCodec(APP_VERSION, new SoilMaterialTable(SOIL_MATERIALS)),
    { onProblem: (error) => console.warn('Hangyavilág: a saved copy did not load', error) },
  );
  const loadStarted = performance.now();
  const result = await repository.load();
  return { repository, loaded: { result, loadMs: performance.now() - loadStarted } };
}

/** Saves when the page is hidden or left; returns how to stop. */
function saveOnLeaving(game: GameContainer): () => void {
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
  return () => {
    document.removeEventListener('visibilitychange', saveWhenHidden);
    window.removeEventListener('beforeunload', saveOnLeave);
    window.removeEventListener('pagehide', saveOnLeave);
  };
}

/**
 * A new colony over the running one (M2-03): the old one is saved a last time and kept as the
 * previous copy (M2-04), and writes no more; the page then starts again with the choice.
 * Without the debug URL's own new-game options, which would start that game instead.
 */
async function startOver(game: GameContainer, choice: NewGameChoice): Promise<void> {
  if (!leaveNewGameRequest(choice)) return;
  await keepRunningGame(game);
  const params = new URLSearchParams(window.location.search);
  for (const key of ['seed', 'phase', 'ants', 'difficulty']) params.delete(key);
  const query = params.toString().replace(/=(?=&|$)/g, '');
  window.location.assign(`${window.location.pathname}${query ? `?${query}` : ''}`);
}

/**
 * The debug panel's new game with `workers` (M1-11): the same seed and backend, in the
 * colony phase. The running game is kept as the previous copy first (M2-04).
 */
async function debugColony(game: GameContainer, workers: number): Promise<void> {
  await keepRunningGame(game);
  const params = new URLSearchParams(window.location.search);
  params.set('phase', 'established');
  params.set('ants', String(workers));
  window.location.assign(`${window.location.pathname}?${params.toString()}`);
}

/** Keeps the running game as the previous copy, or at least saves it (no archive). */
async function keepRunningGame(game: GameContainer): Promise<void> {
  if (game.savesPage) await game.savesPage.controller.keepForNewColony();
  else await game.saves?.saveNow();
}
