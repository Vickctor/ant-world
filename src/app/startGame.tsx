import { DIRECTIVES_BALANCE } from '@content/balance/directives';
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
import { browserPlatform } from './browserPlatform';
import { DebugPanel } from './debug/DebugPanel';
import { GameContainer, type ResumedGame } from './GameContainer';
import { parseLaunchOptions, randomSeed } from './launchOptions';
import type { GameView } from './scene/GameView';

/** Asked a few times a second by the 3D view: one object, so the frame path allocates nothing. */
const FOOD_QUERY = { type: 'Food' } as const;
const APHIDS_QUERY = { type: 'Aphids' } as const;
const MARKS_QUERY = { type: 'Marks' } as const;
const WEATHER_QUERY = { type: 'Weather' } as const;
const MOISTURE_QUERY = { type: 'Moisture' } as const;
const WASTE_QUERY = { type: 'Waste' } as const;
const BROOD_QUERY = { type: 'Brood' } as const;
const DAY_QUERY = { type: 'Day' } as const;

/** One colony per browser profile: every tab asks for this lock (ADR-0018). */
const TAB_LOCK = 'hangyavilag-colony';
/** The game loop waits at most this long for the 3D view's first frame. */
const VIEW_WARM_UP_LIMIT_MS = 8_000;

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Starts the game: waits for this tab's turn, loads the save, then runs and saves the colony.
 * A save that cannot be loaded stops the start, so it is never overwritten.
 */
// biome-ignore lint/complexity/noExcessiveLinesPerFunction: legacy (M2-02b, ADR-0033): split it when you next change it
export async function startGame(root: HTMLElement): Promise<void> {
  const launch = parseLaunchOptions(window.location.search);
  // The 3D view (three.js) is its own chunk: it downloads while the tab waits for its lock and
  // the save loads.
  const scene3d = launch.scene
    ? Promise.all([import('./scene/GameView'), import('./scene/GameCanvas')])
    : null;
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
      // The starting colony is an established one (ADR-0020); the founding comes in M4, and
      // its ×200 tempo would empty the stores in hours (ADR-0022).
      phase: launch.phase ?? 'established',
      ...(launch.ants !== null && { workers: launch.ants }),
      resume,
    },
    browserPlatform(repository),
  );
  let view: GameView | null = null;
  let scene: ReactNode = null;
  if (scene3d) {
    const [{ GameView }, { GameCanvas }] = await scene3d;
    view = new GameView({
      ground: game.world.ground,
      nest: game.world.nest,
      ants: game.snapshots,
      antBlend: game.snapshotBlend,
      food: () => game.port.query(FOOD_QUERY),
      aphids: () => game.port.query(APHIDS_QUERY),
      marks: () => game.port.query(MARKS_QUERY),
      weather: () => game.port.query(WEATHER_QUERY),
      moisture: () => game.port.query(MOISTURE_QUERY),
      waste: () => game.port.query(WASTE_QUERY),
      brood: () => game.port.query(BROOD_QUERY),
      day: () => game.port.query(DAY_QUERY),
      quality: game.settings.applied,
      directives: game.directives,
      markRadiusMm: DIRECTIVES_BALANCE.marks.defaultRadiusMm,
      selection: game.selection,
      views: game.views,
      onViewChange: () => game.viewPresenter.refresh(),
      backend: launch.backend,
    });
    const onFrame = (listener: (monotonicMs: number) => void) => game.loop.onFrame(listener);
    scene = <GameCanvas view={view} onFrame={onFrame} />;
  }
  show(
    <>
      <App
        hud={game.hud}
        view={view ? { presenter: game.viewPresenter, controller: game.views } : undefined}
        antCard={view ? { presenter: game.antCard, selection: game.selection } : undefined}
        directives={
          view ? { presenter: game.directivesPresenter, controller: game.directives } : undefined
        }
        settings={{
          settings: game.settingsPresenter,
          controller: game.settings,
          onReload: () => window.location.reload(),
        }}
        scene={scene}
      />
      {game.debug && (
        <DebugPanel
          controller={game.debug.controller}
          view={game.debug.presenter}
          onNewColony={(workers) => window.location.assign(newColonyUrl(workers))}
        />
      )}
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
  // The 3D view warms up first (shaders), so its long first frame is not taken for an
  // absence; a view that takes too long, or fails, does not hold the colony up.
  if (view) {
    await Promise.race([view.ready, delay(VIEW_WARM_UP_LIMIT_MS)]);
  }
  game.start();

  import.meta.hot?.dispose(async () => {
    document.removeEventListener('visibilitychange', saveWhenHidden);
    window.removeEventListener('beforeunload', saveOnLeave);
    window.removeEventListener('pagehide', saveOnLeave);
    game.dispose();
    view?.dispose();
    await game.saves?.saveNow();
    game.saves?.stop();
    await repository.close();
    lease.release();
    ui.unmount();
  });
}

/**
 * The debug panel's new game with `workers` (M1-11): the same seed and backend, in the
 * colony phase. The saved game becomes an older copy (`launchOptions.ts`).
 */
function newColonyUrl(workers: number): string {
  const params = new URLSearchParams(window.location.search);
  params.set('phase', 'established');
  params.set('ants', String(workers));
  return `${window.location.pathname}?${params.toString()}`;
}
