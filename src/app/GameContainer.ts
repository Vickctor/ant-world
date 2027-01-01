import type { CatchUpGapPolicy } from '@application/catchup/CatchUpGapPolicy';
import type { ColonyController } from '@application/controllers/ColonyController';
import type { SelectionController } from '@application/controllers/SelectionController';
import type { SettingsController } from '@application/controllers/SettingsController';
import { SightingController } from '@application/controllers/SightingController';
import { ViewController } from '@application/controllers/ViewController';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { FrameStats } from '@application/loop/FrameStats';
import { GameLoop } from '@application/loop/GameLoop';
import { AUTOSAVE_INTERVAL_MS, COMMAND_SAVE_DELAY_MS } from '@application/loop/loopTiming';
import { TimeKeeper } from '@application/loop/TimeKeeper';
import type { AntCardPresenter } from '@application/presenters/AntCardPresenter';
import type { CatchUpPresenter } from '@application/presenters/CatchUpPresenter';
import type { StartInfo } from '@application/presenters/DebugPresenter';
import type { DeparturesPresenter } from '@application/presenters/DeparturesPresenter';
import type { DirectivesPresenter } from '@application/presenters/DirectivesPresenter';
import type { HudPresenter } from '@application/presenters/HudPresenter';
import type { PresenterScheduler } from '@application/presenters/PresenterScheduler';
import type { SettingsPresenter } from '@application/presenters/SettingsPresenter';
import type { SpeedPresenter } from '@application/presenters/SpeedPresenter';
import type { UpgradesPresenter } from '@application/presenters/UpgradesPresenter';
import type { ViewPresenter } from '@application/presenters/ViewPresenter';
import { SaveService } from '@application/SaveService';
import type { SimulationPort } from '@application/SimulationPort';
import { SnapshotBuffer } from '@application/SnapshotBuffer';
import { LABOR_BALANCE } from '@content/balance/labor';
import { MORTALITY_BALANCE } from '@content/balance/mortality';
import { FOREST } from '@content/blueprints/forest';
import type { Unsubscribe } from '@domain/core/EventBus';
import { epochMs } from '@domain/core/units';
import { PrivationPace } from '@domain/rules/PrivationPace';
import { BASE_STEP_MS } from '@domain/sim/timing';
import { AllSites } from '@domain/works/Earthworks';
import { GardenGround } from '@domain/world/GardenGround';
import { SurfaceRaise } from '@domain/world/SurfaceRaise';
import { type AntModeParts, assembleAntMode } from './assembleAntMode';
import { assembleAudio } from './assembleAudio';
import { assembleCatchUp } from './assembleCatchUp';
import { assembleGuide, type GuideParts } from './assembleGuide';
import { assembleMinimap, type MinimapParts } from './assembleMinimap';
import { assembleDebug, assemblePresenters, type Presenters } from './assemblePresenters';
import { assembleSaves, type SavesTools } from './assembleSaves';
import { assembleSimulation } from './assembleSimulation';
import { assembleSpeed } from './assembleSpeed';
import { browserPlatform } from './browserPlatform';
import { createColonyLabor } from './colonyLabor';
import type { ColonyWork } from './colonyWork';
import type { DebugTools, GameOptions, GameWorld, Platform, ResumedGame } from './gameOptions';
import type { PreyParts } from './preyParts';
import { type RestoredWorld, restoreWorld } from './restoreWorld';

export type { DebugTools, GameOptions, GameWorld, Platform, ResumedGame };

/**
 * Composition root: the only place that creates the game's objects and wires them
 * together. Everything else receives its dependencies through its constructor. The parts are
 * put together by `restoreWorld`, `assembleSimulation` and `assemblePresenters` (M2-02b).
 */
export class GameContainer {
  readonly options: GameOptions;
  readonly port: SimulationPort;
  readonly loop: GameLoop;
  readonly hud: HudPresenter;
  readonly world: GameWorld;
  /**
   * The colony at work: its ants, jobs and the graphs they walk on (M1-06). Ants a save from
   * before that does not know start resting in the chambers (ADR-0024).
   */
  readonly work: ColonyWork;
  /** The living insects' poses for the 3D view (MS-08), the one clicked and its card. */
  readonly prey: Presenters['prey'] & Pick<PreyParts, 'snapshots'>;
  readonly foes: Presenters['foes'];
  /** The minimap over the 20 m forest and the camera it sends (M7-02d). */
  readonly minimap: MinimapParts;
  /** The bird that came by (MV-01): its mark at the edge and its sounds. */
  readonly sighting: SightingController;
  /** Pause and the speeds on the HUD (MS-01). */
  readonly speed: SpeedPresenter;
  /** The ants' poses for the 3D view: the last two snapshots. */
  readonly snapshots: SnapshotBuffer;
  /** The HUD's garden ↔ nest switch; the 3D view attaches its scene to it. */
  readonly views = new ViewController();
  readonly viewPresenter: ViewPresenter;
  /** The settings panel (M1-12): the ants' following of the day, the device's quality. */
  readonly settings: SettingsController;
  readonly settingsPresenter: SettingsPresenter;
  /** The picked ant and its card (M1-03). */
  readonly selection: SelectionController;
  readonly antCard: AntCardPresenter;
  /** The player in the picked ant (M9-02). */
  readonly antMode: AntModeParts;
  /** The card of the nest chamber the player clicked (M3-02c). */
  readonly chamber: Presenters['chamber'];
  /** The cards of a dandelion (M4-02b), a piece of food and a forest thing (M5-02e). */
  readonly ground: Presenters['ground'];
  /** The player's directives: the work split and the garden's marks (M1-08). */
  readonly directives: ColonyController;
  readonly directivesPresenter: DirectivesPresenter;
  /** The dig tool and the marks dug (M3-01). */
  readonly digging: Presenters['digging'];
  /** The player's squads (MS-05b). */
  readonly squads: Presenters['squads'];
  /** The guard posts (MS-10). */
  readonly guards: Presenters['guards'];
  /** The rampart and the depots (M8-03). */
  readonly works: Presenters['works'];
  /** The player's pheromone trails (MS-06). */
  readonly trails: Presenters['trails'];
  /** The upgrades panel (M2-08). */
  readonly upgrades: UpgradesPresenter;
  /** The news of the ants the player knew (M2-03). */
  readonly departures: DeparturesPresenter;
  /** The journal's pages: the latest absence's summary, a colony's closing page (M2-06). */
  readonly journal: Presenters['journal'];
  /** The guided introduction (M11-01). */
  readonly guide: GuideParts;
  readonly debug: DebugTools | null;
  /** The catch-up of an absence (M2-05): the loop's gap policy, and its journal. */
  readonly catchUp: ReturnType<typeof assembleCatchUp>;
  /** Its progress, shown while it takes a while. */
  readonly catchUpPresenter: CatchUpPresenter;
  /** Null where nothing is saved. */
  readonly saves: SaveService | null;
  /** The saves page (M2-04); null where there is no archive of copies. */
  readonly savesPage: SavesTools | null;
  readonly #presenters: PresenterScheduler;
  readonly #stopRefreshing: Unsubscribe;

  /** The game is saved as soon as an absence is caught up. */
  readonly #saveNow = (): void => void this.saves?.saveNow();

  constructor(options: GameOptions, platform: Platform = browserPlatform()) {
    this.options = options;
    const world = restoreWorld(options, {
      calendar: platform.calendar,
      nowMs: platform.wallClock.nowEpochMs(),
    });
    const { resume } = world;
    this.world = gameWorld(world);
    this.snapshots = new SnapshotBuffer(world.capacity);
    this.work = colonyWork(world, this.snapshots, resume);
    const { simulation, port, prey } = assembleSimulation({
      ...{ world, work: this.work, snapshots: this.snapshots },
      calendar: platform.calendar,
      saved: resume?.game ?? null,
    });
    this.port = port;
    const start = startInfo(resume, simulation.clock.tick, simulation.stateHash());
    this.catchUp = assembleCatchUp({
      ...{ simulation, port, difficulty: world.difficulty, work: this.work },
      clock: platform.wallClock,
      onDone: this.#saveNow,
    });
    const timing = gameLoop(port, platform, resume, this.catchUp.gaps);
    this.loop = timing.loop;
    this.saves = saveService(port, timing, platform);
    const presenters = assemblePresenters(port, this.views, platform, this.catchUp.gaps);
    this.speed = assembleSpeed(port, this.loop, presenters);
    this.antMode = assembleAntMode(port, presenters, this.speed);
    this.guide = assembleGuide(port, presenters, this.loop);
    this.savesPage = savesPage(this.saves, platform, resume, presenters.scheduler);
    this.catchUpPresenter = presenters.catchUp;
    this.#presenters = presenters.scheduler;
    [this.hud, this.viewPresenter] = [presenters.hud, presenters.viewPresenter];
    [this.selection, this.antCard] = [presenters.selection, presenters.antCard];
    [this.chamber, this.ground] = [presenters.chamber, presenters.ground];
    this.prey = { ...presenters.prey, snapshots: prey.snapshots };
    [this.foes, this.works] = [presenters.foes, presenters.works];
    this.minimap = assembleMinimap(this, prey.snapshots, presenters.scheduler);
    this.directives = presenters.directives;
    this.directivesPresenter = presenters.directivesPresenter;
    this.digging = presenters.digging;
    this.squads = presenters.squads;
    [this.trails, this.guards] = [presenters.trails, presenters.guards];
    this.upgrades = presenters.upgrades;
    [this.settings, this.settingsPresenter] = [presenters.settings, presenters.settingsPresenter];
    [this.departures, this.journal] = [presenters.departures, presenters.journal];
    this.sighting = new SightingController(this.minimap.camera);
    assembleAudio(port, platform, presenters, this, world.state.config.seed);
    this.debug = options.debug
      ? assembleDebug(
          { ...timing, seed: world.state.config.seed, port, start, saves: this.saves },
          { time: timing.time, gaps: timing.gaps, journal: this.catchUp.journal },
          ...([presenters.scheduler, presenters.selection] as const),
        )
      : null;
    this.#stopRefreshing = this.#refresh(port);
  }

  /** How far between the last two snapshots to draw the ants now (docs/ARCHITECTURE.md "Pillanatkép"). */
  readonly snapshotBlend = (): number => this.snapshots.blendNow(this.loop.alpha, BASE_STEP_MS);

  start(): void {
    this.loop.start();
  }

  dispose(): void {
    this.loop.stop();
    this.#stopRefreshing();
    this.#presenters.dispose();
  }

  /**
   * Refreshes the presenters and saves after every frame, and after the player's commands
   * (M2-04); returns how to stop.
   */
  #refresh(port: LocalSimulationPort): Unsubscribe {
    const stopRefreshing = this.loop.onFrame(this.#presenters.onFrame);
    const saves = this.saves;
    const stopSaving = saves ? this.loop.onFrame(saves.onFrame) : () => {};
    const stopCommands = saves ? port.onSend(() => saves.commandSent()) : () => {};
    return () => {
      stopRefreshing();
      stopSaving();
      stopCommands();
    };
  }
}

/** The world as the game shows it; the 3D view gets its own copy of the ground (M3-01b). */
function gameWorld(world: RestoredWorld): GameWorld {
  const raise = SurfaceRaise.flat(world.mound.side, LABOR_BALANCE.dig.mound.recentPellets);
  return {
    ground: world.ground,
    sceneGround: new GardenGround(FOREST, raise, world.ground),
    nest: world.nest,
    zones: world.zones,
  };
}

function colonyWork(
  world: RestoredWorld,
  snapshots: SnapshotBuffer,
  resume: ResumedGame | null,
): ColonyWork {
  return createColonyLabor({
    ground: world.ground,
    blueprint: world.blueprint,
    nest: world.nest,
    colony: world.colony,
    zones: world.zones,
    nestZones: world.nestZones,
    rooms: world.rooms,
    food: world.food,
    aphids: world.aphids,
    species: world.species,
    needs: world.needs,
    seed: world.state.config.seed,
    rng: world.state.rng.stream('npc'),
    saved: resume?.game.world.labor ?? null,
    snapshots,
    shares: world.shares,
    ...{ marks: world.marks, grounds: world.grounds },
    digging: world.digging,
    materials: world.materials,
    works: new AllSites([world.trails, world.works]),
    depots: { works: world.works, clock: world.state.clock },
    doors: world.works.doors,
    capacity: world.capacity,
    pacer: new PrivationPace(MORTALITY_BALANCE, world.difficulty),
    weather: world.weather,
    tasting: world.progress,
  });
}

/** How the game began, for the debug panel. */
function startInfo(resume: ResumedGame | null, tick: number, hash: number): StartInfo {
  return {
    source: resume ? 'save' : 'new',
    copy: resume?.copy ?? 0,
    problems: resume?.problems ?? [],
    loadMs: resume?.loadMs ?? 0,
    tick,
    hash,
  };
}

/** The frame loop, with its clock, gap policy and frame statistics. */
function gameLoop(
  port: LocalSimulationPort,
  platform: Platform,
  resume: ResumedGame | null,
  gaps: CatchUpGapPolicy,
) {
  const time = new TimeKeeper(platform.wallClock);
  const stats = new FrameStats();
  const loop = new GameLoop({
    driver: port,
    timeKeeper: time,
    frames: platform.frames,
    clock: platform.wallClock,
    gaps,
    stats,
    onFatal: (error) => console.error('Hangyavilág: the simulation stopped', error),
    onHandlerError: (error) => console.error('Hangyavilág: an event handler failed', error),
  });
  if (resume) {
    // The first frame measures the absence from the saved wall time (ADR-0018), and the loop
    // goes on with the time it had not stepped yet (M2-02b).
    time.resumeFrom(epochMs(resume.game.time.wallMs));
    loop.resume(resume.game.time.pendingMs);
  }
  return { loop, time, stats, gaps };
}

function saveService(
  port: LocalSimulationPort,
  timing: { readonly loop: GameLoop; readonly gaps: CatchUpGapPolicy },
  platform: Platform,
): SaveService | null {
  const repository = platform.saves ?? null;
  if (!repository) return null;
  const { loop, gaps } = timing;
  return new SaveService({
    source: port,
    pendingMs: () => loop.pendingMs,
    busy: () => gaps.busy,
    repository,
    clock: platform.wallClock,
    intervalMs: AUTOSAVE_INTERVAL_MS,
    commandDelayMs: COMMAND_SAVE_DELAY_MS,
    onError: (error) => console.error('Hangyavilág: saving failed', error),
  });
}

/** The saves page of the running game (M2-04), where there is an archive of copies. */
function savesPage(
  saves: SaveService | null,
  platform: Platform,
  resume: ResumedGame | null,
  scheduler: PresenterScheduler,
): SavesTools | null {
  const archive = platform.archive ?? null;
  if (!saves || !archive) return null;
  const tools = assembleSaves({
    archive,
    game: saves,
    persistence: platform.persistence ?? null,
    lastSavedAt: () => saves.stats.savedAt,
    fellBack: (resume?.copy ?? 0) > 0,
    onReplaced: platform.reload ?? (() => {}),
  });
  scheduler.add(tools.presenter);
  return tools;
}
