import { DebugController } from '@application/controllers/DebugController';
import { LocalSimulationPort } from '@application/LocalSimulationPort';
import { DiscardGapPolicy } from '@application/loop/DiscardGapPolicy';
import { FrameStats } from '@application/loop/FrameStats';
import { GameLoop } from '@application/loop/GameLoop';
import { AUTOSAVE_INTERVAL_MS } from '@application/loop/loopTiming';
import { TimeKeeper } from '@application/loop/TimeKeeper';
import type { FrameScheduler } from '@application/ports/FrameScheduler';
import type { SaveProblem, SaveRepository } from '@application/ports/SaveRepository';
import type { WallClock } from '@application/ports/WallClock';
import { DebugPresenter, type StartInfo } from '@application/presenters/DebugPresenter';
import { HudPresenter } from '@application/presenters/HudPresenter';
import { PresenterScheduler } from '@application/presenters/PresenterScheduler';
import { SaveService } from '@application/SaveService';
import type { SimulationPort } from '@application/SimulationPort';
import { SOIL_MATERIALS } from '@content/soil/soilMaterials';
import { EventBus, type Unsubscribe } from '@domain/core/EventBus';
import { RngStreams } from '@domain/core/RngStreams';
import { SeededRng } from '@domain/core/SeededRng';
import { epochMs } from '@domain/core/units';
import { CommandProcessor } from '@domain/sim/CommandProcessor';
import { hydrate } from '@domain/sim/hydrate';
import type { SaveGame } from '@domain/sim/SaveGame';
import type { SimState } from '@domain/sim/SimState';
import { Simulation } from '@domain/sim/Simulation';
import { SystemScheduler } from '@domain/sim/SystemScheduler';
import { BASE_STEP_MS } from '@domain/sim/timing';
import { SoilMaterialTable } from '@domain/soil/SoilMaterial';
import { soilCommandHandlers } from '@domain/soil/soilCommandHandlers';
import { GameClock } from '@domain/time/GameClock';
import type { GamePhase } from '@domain/time/GamePhase';
import { TimeController } from '@domain/time/TimeController';
import { TIME_COMMAND_HANDLERS } from '@domain/time/timeCommandHandlers';
import { BrowserWallClock } from '@infrastructure/time/BrowserWallClock';
import { RafFrameScheduler } from '@infrastructure/time/RafFrameScheduler';

export interface GameOptions {
  /** Seed and phase of a new game; a resumed game takes both from its save. */
  readonly seed: number;
  readonly phase: GamePhase;
  readonly debug: boolean;
  /** The save to continue, or null (the default) for a new game. */
  readonly resume?: ResumedGame | null;
}

/** A save the repository loaded, and how loading went. */
export interface ResumedGame {
  readonly game: SaveGame;
  /** 0: the latest save; 1, 2…: an older copy, because the newer ones failed. */
  readonly copy: number;
  readonly problems: readonly SaveProblem[];
  readonly loadMs: number;
}

/** Platform services; tests pass fakes, the browser gets the real ones. */
export interface Platform {
  readonly wallClock: WallClock;
  readonly frames: FrameScheduler;
  /** Where the game is saved; without one nothing is (tests). */
  readonly saves?: SaveRepository | null;
}

export interface DebugTools {
  readonly controller: DebugController;
  readonly presenter: DebugPresenter;
}

/**
 * Composition root: the only place that creates the game's objects and wires them
 * together. Everything else receives its dependencies through its constructor.
 */
export class GameContainer {
  readonly options: GameOptions;
  readonly port: SimulationPort;
  readonly loop: GameLoop;
  readonly hud: HudPresenter;
  readonly debug: DebugTools | null;
  /** Null where nothing is saved. */
  readonly saves: SaveService | null;
  readonly #presenters: PresenterScheduler;
  readonly #stopRefreshing: Unsubscribe;

  constructor(options: GameOptions, platform: Platform = browserPlatform()) {
    this.options = options;
    const resume = options.resume ?? null;

    const events = new EventBus();
    const scheduler = new SystemScheduler([], BASE_STEP_MS);
    const state = resume ? hydrate(resume.game, scheduler) : newGameState(options);
    const simulation = new Simulation({
      state,
      scheduler,
      commands: new CommandProcessor({
        ...TIME_COMMAND_HANDLERS,
        ...soilCommandHandlers(new SoilMaterialTable(SOIL_MATERIALS)),
      }),
      events,
    });
    const port = new LocalSimulationPort(simulation, events);
    this.port = port;
    const start: StartInfo = {
      source: resume ? 'save' : 'new',
      copy: resume?.copy ?? 0,
      problems: resume?.problems ?? [],
      loadMs: resume?.loadMs ?? 0,
      tick: simulation.clock.tick,
      hash: simulation.stateHash(),
    };

    const timeKeeper = new TimeKeeper(platform.wallClock);
    if (resume) {
      // The first frame measures the absence from the saved wall time (ADR-0018).
      timeKeeper.resumeFrom(epochMs(resume.game.time.wallMs));
    }
    const stats = new FrameStats();
    const gaps = new DiscardGapPolicy();
    this.loop = new GameLoop({
      driver: port,
      timeKeeper,
      frames: platform.frames,
      clock: platform.wallClock,
      gaps,
      stats,
      onFatal: (error) => console.error('Hangyavilág: the simulation stopped', error),
      onHandlerError: (error) => console.error('Hangyavilág: an event handler failed', error),
    });

    const repository = platform.saves ?? null;
    this.saves = repository
      ? new SaveService({
          source: port,
          repository,
          clock: platform.wallClock,
          intervalMs: AUTOSAVE_INTERVAL_MS,
          onError: (error) => console.error('Hangyavilág: saving failed', error),
        })
      : null;

    this.#presenters = new PresenterScheduler();
    this.hud = new HudPresenter(port);
    this.#presenters.add(this.hud);

    if (options.debug) {
      const presenter = new DebugPresenter({
        seed: state.config.seed,
        port,
        loop: this.loop,
        stats,
        gaps,
        time: timeKeeper,
        start,
        saves: this.saves,
      });
      this.#presenters.add(presenter);
      this.debug = { controller: new DebugController(port, this.loop, this.saves), presenter };
    } else {
      this.debug = null;
    }

    const stopRefreshing = this.loop.onFrame(this.#presenters.onFrame);
    const saves = this.saves;
    const stopSaving = saves ? this.loop.onFrame(saves.onFrame) : () => {};
    this.#stopRefreshing = () => {
      stopRefreshing();
      stopSaving();
    };
  }

  start(): void {
    this.loop.start();
  }

  dispose(): void {
    this.loop.stop();
    this.#stopRefreshing();
  }
}

function newGameState(options: GameOptions): SimState {
  return {
    config: { seed: options.seed },
    clock: new GameClock(),
    time: new TimeController(options.phase),
    rng: new RngStreams(new SeededRng(options.seed)),
    nest: null,
  };
}

/** The browser's clocks and frames; `saves` is the repository the boot loaded from. */
export function browserPlatform(saves: SaveRepository | null = null): Platform {
  return { wallClock: new BrowserWallClock(), frames: new RafFrameScheduler(), saves };
}
