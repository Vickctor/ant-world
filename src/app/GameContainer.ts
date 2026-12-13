import { DebugController } from '@application/controllers/DebugController';
import { LocalSimulationPort } from '@application/LocalSimulationPort';
import { DiscardGapPolicy } from '@application/loop/DiscardGapPolicy';
import { FrameStats } from '@application/loop/FrameStats';
import { GameLoop } from '@application/loop/GameLoop';
import { TimeKeeper } from '@application/loop/TimeKeeper';
import type { FrameScheduler } from '@application/ports/FrameScheduler';
import type { WallClock } from '@application/ports/WallClock';
import { DebugPresenter } from '@application/presenters/DebugPresenter';
import { HudPresenter } from '@application/presenters/HudPresenter';
import { PresenterScheduler } from '@application/presenters/PresenterScheduler';
import type { SimulationPort } from '@application/SimulationPort';
import { SOIL_MATERIALS } from '@content/soil/soilMaterials';
import { EventBus, type Unsubscribe } from '@domain/core/EventBus';
import { RngStreams } from '@domain/core/RngStreams';
import { SeededRng } from '@domain/core/SeededRng';
import { CommandProcessor } from '@domain/sim/CommandProcessor';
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
  readonly seed: number;
  readonly phase: GamePhase;
  readonly debug: boolean;
}

/** Platform services; tests pass fakes, the browser gets the real ones. */
export interface Platform {
  readonly wallClock: WallClock;
  readonly frames: FrameScheduler;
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
  readonly #presenters: PresenterScheduler;
  readonly #stopRefreshing: Unsubscribe;

  constructor(options: GameOptions, platform: Platform = browserPlatform()) {
    this.options = options;

    const events = new EventBus();
    const simulation = new Simulation({
      state: {
        clock: new GameClock(),
        time: new TimeController(options.phase),
        rng: new RngStreams(new SeededRng(options.seed)),
        nest: null,
      },
      scheduler: new SystemScheduler([], BASE_STEP_MS),
      commands: new CommandProcessor({
        ...TIME_COMMAND_HANDLERS,
        ...soilCommandHandlers(new SoilMaterialTable(SOIL_MATERIALS)),
      }),
      events,
    });
    const port = new LocalSimulationPort(simulation, events);
    this.port = port;

    const stats = new FrameStats();
    const gaps = new DiscardGapPolicy();
    this.loop = new GameLoop({
      driver: port,
      timeKeeper: new TimeKeeper(platform.wallClock),
      frames: platform.frames,
      clock: platform.wallClock,
      gaps,
      stats,
      onFatal: (error) => console.error('Hangyavilág: the simulation stopped', error),
      onHandlerError: (error) => console.error('Hangyavilág: an event handler failed', error),
    });

    this.#presenters = new PresenterScheduler();
    this.hud = new HudPresenter(port);
    this.#presenters.add(this.hud);

    if (options.debug) {
      const presenter = new DebugPresenter({
        seed: options.seed,
        port,
        loop: this.loop,
        stats,
        gaps,
      });
      this.#presenters.add(presenter);
      this.debug = { controller: new DebugController(port, this.loop), presenter };
    } else {
      this.debug = null;
    }

    this.#stopRefreshing = this.loop.onFrame(this.#presenters.onFrame);
  }

  start(): void {
    this.loop.start();
  }

  dispose(): void {
    this.loop.stop();
    this.#stopRefreshing();
  }
}

function browserPlatform(): Platform {
  return { wallClock: new BrowserWallClock(), frames: new RafFrameScheduler() };
}
