import { settleQuality } from '@application/deviceTier';
import type { NewGameChoice } from '@application/newGame';
import type { SettingsStore } from '@application/ports/SettingsStore';
import { SOIL_MATERIALS } from '@content/soil/soilMaterials';
import { SoilMaterialTable } from '@domain/soil/SoilMaterial';
import { BrowserMachine } from '@infrastructure/feedback/BrowserMachine';
import { GraphicsProbe } from '@infrastructure/graphics/GraphicsProbe';
import { WebLocksTabLock } from '@infrastructure/locks/WebLocksTabLock';
import { IndexedDbSaveRepository } from '@infrastructure/persistence/IndexedDbSaveRepository';
import { SaveCodec } from '@infrastructure/persistence/SaveCodec';
import { LoadingScreen, type LoadingStage } from '@ui/screens/LoadingScreen';
import type { ProfileMenuProps } from '@ui/screens/profile/ProfileMenu';
import { StartNotice } from '@ui/screens/StartNotice';
import { TakenNotice } from '@ui/screens/start/TakenNotice';
import { type ReactNode, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { APP_VERSION } from './appVersion';
import { browserOffline, type Offline } from './browserOffline';
import { browserPlatform, browserProfile, browserSettings } from './browserPlatform';
import { chooseGame, type Loaded } from './chooseGame';
import { browserCloud } from './cloud/browserCloud';
import { feedbackFacts } from './feedbackFacts';
import { GameContainer } from './GameContainer';
import { GameScreen } from './GameScreen';
import type { GameOptions } from './gameOptions';
import { parseLaunchOptions } from './launchOptions';
import { nameOffers } from './nameOffers';
import { leaveNewGameRequest } from './newGameRequest';
import type { GameView } from './scene/GameView';
import { startScreens } from './startScreens';
import { reloadStraightOn } from './straightOn';

/** One colony per browser profile: every tab asks for this lock (ADR-0018). */
const TAB_LOCK = 'hangyavilag-colony';
/**
 * The colony waits at most this long for the 3D view's first frame, behind the loading screen: a
 * weak machine compiles the shaders for long, and would stutter through them otherwise (ADR-0150).
 */
const VIEW_WARM_UP_LIMIT_MS = 60_000;

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

type Show = (node: ReactNode) => void;

/**
 * Starts the game: waits for this tab's turn, loads the save, asks on the start page whether to
 * go on with it or with the cloud's (MF-02a, ADR-0169), or about a new colony where there is none
 * (M2-03), then runs and saves the colony. A save that cannot be loaded stops
 * the start, so it is never overwritten.
 */
export async function startGame(root: HTMLElement): Promise<void> {
  const machine = new BrowserMachine(window);
  const offline = browserOffline();
  const launch = parseLaunchOptions(window.location.search);
  // The 3D view (three.js) is its own chunk: it downloads, with its textures, while the tab waits for its lock, the
  // save loads and the player names the colony.
  const scene3d = launch.scene ? loadScene3d() : null;
  const ui = createRoot(root);
  const show: Show = (node) => ui.render(<StrictMode>{node}</StrictMode>);
  const lease = await tabTurn(show);

  const { repository, loaded } = await loadSave();
  const profile = browserProfile();
  // The debug URL's colonies never go up.
  const cloud = launch.debug ? null : browserCloud(repository, profile);
  const screens = startScreens({ show, archive: repository, profile, cloud });
  const options = await chooseGame(launch, loaded, screens);
  if (!options) return;

  const settings = browserSettings();
  if (scene3d) measureGraphics(settings, machine);
  const game = createGame(options, repository, settings);
  if (scene3d) show(<LoadingScreen stage="code" />);
  const { view, scene } = await sceneOf(game, scene3d, launch);
  const menu = { profile, cloud: cloud?.controller };
  const screen = gameScreen(game, view, scene, machine, offline, menu);
  const stopSaving = saveOnLeaving(game);
  // The 3D view warms up first (shaders), so its long first frame is not taken for an
  // absence; a view that takes too long, or fails, does not hold the colony up.
  if (view) await loadView(view, (stage) => show(under(screen, stage)));
  show(under(screen, null));
  game.start();
  const stopSending = cloud?.play(game, () => {
    // The other device's turn (ADR-0169): this copy must not run on beside it, nor be saved.
    game.saves?.stop();
    game.loop.stop();
    show(under(screen, null, true));
  });
  // Asked after a new colony, and at every start until the browser gives it (M2-04).
  void game.savesPage?.controller.checkPersistence(true);
  offline.started();

  import.meta.hot?.dispose(async () => {
    stopSaving();
    stopSending?.();
    game.dispose();
    view?.dispose();
    await game.saves?.saveNow();
    game.saves?.stop();
    await repository.close();
    lease.release();
    ui.unmount();
  });
}

type Scene3d = Awaited<ReturnType<typeof loadScene3d>>;

/** The 3D view of the game and its canvas; neither where the HUD stands alone. */
async function sceneOf(
  game: GameContainer,
  scene3d: Promise<Scene3d> | null,
  launch: ReturnType<typeof parseLaunchOptions>,
): Promise<{ view: GameView | null; scene: ReactNode }> {
  if (!scene3d) return { view: null, scene: null };
  const { gameView, GameCanvas, surfaces } = await scene3d;
  const view = gameView(game, surfaces, launch.backend, launch.repeat);
  const scene = <GameCanvas view={view} onFrame={(listener) => game.loop.onFrame(listener)} />;
  return { view, scene };
}

function gameScreen(
  game: GameContainer,
  view: GameView | null,
  scene: ReactNode,
  machine: BrowserMachine,
  offline: Offline,
  profile: Pick<ProfileMenuProps, 'profile' | 'cloud'>,
): ReactNode {
  return (
    <GameScreen
      game={game}
      scene={scene}
      frameCost={view?.picture.cost}
      antEye={view ? () => view.scene?.eye ?? null : undefined}
      names={nameOffers()}
      onNewGame={(choice) => void startOver(game, choice)}
      onDebugColony={(workers) => void debugColony(game, workers)}
      onReload={reloadStraightOn}
      profile={{ ...profile, onToStart: () => window.location.reload() }}
      installer={offline.installer}
      update={{ updates: offline.updates, onUpdate: () => void update(game) }}
      softwareDrawing={machine.software && !game.debug}
      feedback={feedbackFacts(game, machine, view)}
    />
  );
}

/** Saves the colony, then loads the new version, which goes straight on with it (M11-02). */
async function update(game: GameContainer): Promise<void> {
  await game.saves?.saveNow();
  reloadStraightOn();
}

/**
 * The game's screen, under the loading screen while there is a `stage`, or under the notice that
 * another device took the colony over; the same tree always.
 */
function under(screen: ReactNode, stage: LoadingStage | null, taken = false): ReactNode {
  return (
    <>
      {screen}
      {stage && <LoadingScreen stage={stage} />}
      {taken && <TakenNotice onHere={() => window.location.reload()} />}
    </>
  );
}

/** Builds the scene and compiles its shaders behind the loading screen. */
async function loadView(view: GameView, tell: (stage: LoadingStage) => void): Promise<void> {
  let waiting = true;
  tell('scene');
  void view.built.then(() => waiting && tell('shaders'));
  await Promise.race([view.ready, delay(VIEW_WARM_UP_LIMIT_MS)]);
  waiting = false;
}

/** Picks the picture's quality for this machine on its first start, and notes its graphics. */
function measureGraphics(settings: SettingsStore, machine: BrowserMachine): void {
  const probe = new GraphicsProbe();
  settleQuality(settings, probe.measure);
  machine.graphics = probe.name;
  machine.software = probe.software;
  probe.dispose();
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

function createGame(
  options: GameOptions,
  repository: IndexedDbSaveRepository,
  settings: SettingsStore,
): GameContainer {
  const game = new GameContainer(options, browserPlatform(repository, settings));
  // A new colony never knew the garden: only older ones are told of the forest (M7-02c3).
  // Nor the game, maybe: the guide greets its player (M11-01).
  if (!options.resume && !options.debug) {
    game.settings.readForestNews();
    game.guide.controller.greet();
  }
  return game;
}

/** Waits for this tab's turn (ADR-0018), telling the player when another tab has the colony. */
async function tabTurn(show: Show) {
  show(<LoadingScreen stage="colony" />);
  let waited = false;
  const lease = await new WebLocksTabLock(TAB_LOCK).acquire(() => {
    waited = true;
    show(<StartNotice />);
  });
  if (waited) {
    show(<LoadingScreen stage="colony" />);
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
