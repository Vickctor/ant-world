import { ColonyController } from '@application/controllers/ColonyController';
import { DebugController } from '@application/controllers/DebugController';
import { SelectionController } from '@application/controllers/SelectionController';
import { SettingsController } from '@application/controllers/SettingsController';
import { ViewController } from '@application/controllers/ViewController';
import { LocalSimulationPort } from '@application/LocalSimulationPort';
import { DiscardGapPolicy } from '@application/loop/DiscardGapPolicy';
import { FrameStats } from '@application/loop/FrameStats';
import { GameLoop } from '@application/loop/GameLoop';
import { AUTOSAVE_INTERVAL_MS } from '@application/loop/loopTiming';
import { TimeKeeper } from '@application/loop/TimeKeeper';
import type { FrameScheduler } from '@application/ports/FrameScheduler';
import type { SaveProblem, SaveRepository } from '@application/ports/SaveRepository';
import type { SettingsStore } from '@application/ports/SettingsStore';
import type { WallClock } from '@application/ports/WallClock';
import { AntCardPresenter } from '@application/presenters/AntCardPresenter';
import { DebugPresenter, type StartInfo } from '@application/presenters/DebugPresenter';
import { DirectivesPresenter } from '@application/presenters/DirectivesPresenter';
import { HudPresenter } from '@application/presenters/HudPresenter';
import { PresenterScheduler } from '@application/presenters/PresenterScheduler';
import { SettingsPresenter } from '@application/presenters/SettingsPresenter';
import { ViewPresenter } from '@application/presenters/ViewPresenter';
import { SaveService } from '@application/SaveService';
import type { SimulationPort } from '@application/SimulationPort';
import { SnapshotBuffer } from '@application/SnapshotBuffer';
import { APHID_BALANCE } from '@content/balance/aphids';
import { BROOD_BALANCE } from '@content/balance/brood';
import { COLONY_LIMITS, STARTING_COLONY } from '@content/balance/colony';
import { DAY_BALANCE } from '@content/balance/day';
import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import { FOOD_BALANCE } from '@content/balance/food';
import { NEEDS_BALANCE } from '@content/balance/needs';
import { WASTE_BALANCE } from '@content/balance/waste';
import { MOISTURE_BALANCE, WATER_BALANCE, WEATHER_BALANCE } from '@content/balance/weather';
import { GARDEN_PATCH } from '@content/blueprints/gardenPatch';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { ANT_NAMES_HU } from '@content/names/antNames';
import { SOIL_MATERIALS } from '@content/soil/soilMaterials';
import { LASIUS_NIGER } from '@content/species/lasiusNiger';
import { ClimateSystem } from '@domain/climate/ClimateSystem';
import { MoistureRules, moistureLayout } from '@domain/climate/MoistureRules';
import { Weather } from '@domain/climate/Weather';
import { WeatherChain } from '@domain/climate/WeatherChain';
import { WEATHER_COMMAND_HANDLERS } from '@domain/climate/weatherCommandHandlers';
import type { Colony } from '@domain/colony/Colony';
import { COLONY_COMMAND_HANDLERS } from '@domain/colony/colonyCommandHandlers';
import { ColonyHatchery } from '@domain/colony/Hatchery';
import { NameGenerator } from '@domain/colony/NameGenerator';
import { NeedsEvaluator } from '@domain/colony/NeedsEvaluator';
import { startingColony, stockReserve } from '@domain/colony/startingColony';
import { EventBus, type Unsubscribe } from '@domain/core/EventBus';
import { RngStreams } from '@domain/core/RngStreams';
import { SeededRng } from '@domain/core/SeededRng';
import { epochMs } from '@domain/core/units';
import { WorkShares } from '@domain/labor/WorkShares';
import { WORK_SHARE_COMMAND_HANDLERS } from '@domain/labor/workShareCommandHandlers';
import { BroodDevelopment } from '@domain/rules/BroodDevelopment';
import { BroodSiting } from '@domain/rules/BroodSiting';
import { Hydration } from '@domain/rules/Hydration';
import { Metabolism } from '@domain/rules/Metabolism';
import { QueenLaying } from '@domain/rules/QueenLaying';
import { RuleSystem } from '@domain/rules/RuleSystem';
import { Spoilage } from '@domain/rules/Spoilage';
import { CommandProcessor } from '@domain/sim/CommandProcessor';
import { hydrate } from '@domain/sim/hydrate';
import type { SaveGame } from '@domain/sim/SaveGame';
import type { SimState } from '@domain/sim/SimState';
import { Simulation } from '@domain/sim/Simulation';
import { SystemScheduler } from '@domain/sim/SystemScheduler';
import { BASE_STEP_MS } from '@domain/sim/timing';
import { buildNestGrid } from '@domain/soil/NestBlueprint';
import { SoilMaterialTable } from '@domain/soil/SoilMaterial';
import { soilCommandHandlers } from '@domain/soil/soilCommandHandlers';
import type { VoxelGrid } from '@domain/soil/VoxelGrid';
import { SpeciesProfile } from '@domain/species/SpeciesProfile';
import { type Calendar, FixedOffsetCalendar } from '@domain/time/Calendar';
import { DayCycle } from '@domain/time/DayCycle';
import { DaySystem } from '@domain/time/DaySystem';
import { DAY_COMMAND_HANDLERS } from '@domain/time/dayCommandHandlers';
import { GameClock } from '@domain/time/GameClock';
import type { GamePhase } from '@domain/time/GamePhase';
import { TimeController } from '@domain/time/TimeController';
import { TIME_COMMAND_HANDLERS } from '@domain/time/timeCommandHandlers';
import { AphidColonies } from '@domain/world/AphidColony';
import { AphidSystem } from '@domain/world/AphidSystem';
import { FoodSpawner } from '@domain/world/FoodSpawner';
import { FoodSystem } from '@domain/world/FoodSystem';
import { foodCommandHandlers } from '@domain/world/foodCommandHandlers';
import { GardenGround } from '@domain/world/GardenGround';
import { MarkRegistry } from '@domain/world/MarkRegistry';
import { markCommandHandlers } from '@domain/world/markCommandHandlers';
import { SurfaceFood } from '@domain/world/SurfaceFood';
import { nestZones, type Zone, zoneFor } from '@domain/world/Zone';
import {
  type KeyValueStorage,
  LocalSettingsStore,
} from '@infrastructure/settings/LocalSettingsStore';
import { BrowserCalendar } from '@infrastructure/time/BrowserCalendar';
import { BrowserWallClock } from '@infrastructure/time/BrowserWallClock';
import { RafFrameScheduler } from '@infrastructure/time/RafFrameScheduler';
import { type ColonyWork, createColonyLabor } from './colonyLabor';

export interface GameOptions {
  /** Seed and phase of a new game; a resumed game takes both from its save. */
  readonly seed: number;
  readonly phase: GamePhase;
  readonly debug: boolean;
  /** A new game's workers (debug, M1-11); the starting colony's by default. */
  readonly workers?: number;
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
  /** The player's time zone (M1-12); without one UTC (tests). */
  readonly calendar?: Calendar;
  /** Where the device's settings are kept (M1-12); without one the defaults, unsaved (tests). */
  readonly settings?: SettingsStore | null;
}

/** The places of the game: the garden patch and the nest slice under it. */
export interface GameWorld {
  readonly ground: GardenGround;
  readonly nest: VoxelGrid;
  /** The nest's chambers with a purpose. */
  readonly zones: readonly Zone[];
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
  readonly world: GameWorld;
  /** The colony at work: its ants, jobs and the graphs they walk on (M1-06). */
  readonly work: ColonyWork;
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
  /** The player's directives: the work split and the garden's marks (M1-08). */
  readonly directives: ColonyController;
  readonly directivesPresenter: DirectivesPresenter;
  readonly debug: DebugTools | null;
  /** Null where nothing is saved. */
  readonly saves: SaveService | null;
  readonly #presenters: PresenterScheduler;
  readonly #stopRefreshing: Unsubscribe;

  constructor(options: GameOptions, platform: Platform = browserPlatform()) {
    this.options = options;
    const resume = options.resume ?? null;

    const events = new EventBus();
    const materials = new SoilMaterialTable(SOIL_MATERIALS);
    const species = new SpeciesProfile(LASIUS_NIGER);
    const loaded = resume ? hydrate(resume.game) : newGameState(options);
    const zones = nestZones(NEST_SLICE);
    // A game saved before M1-01 has no nest yet, before M1-02 no colony: it gets the starting
    // ones (ADR-0019, ADR-0020).
    const nest = loaded.nest ?? buildNestGrid(NEST_SLICE, materials);
    const colony =
      loaded.colony ??
      newColony(loaded, zones, species, options.workers ?? STARTING_COLONY.workers);
    // …and before M1-04 no stores: the colony gets the starting reserve (ADR-0022).
    if (resume?.game.world.colony?.stores === null) {
      stockReserve(colony, species, STARTING_COLONY.reserveBioDays);
    }
    // …and before M1-05 no garden food: an empty garden, drawing from the slot it is in.
    const food = loaded.food ?? new SurfaceFood();
    // …and before M1-07 no aphids: every plant gets a new colony (ADR-0025).
    const aphids = loaded.aphids ?? AphidColonies.fresh(GARDEN_PATCH.plants.length, APHID_BALANCE);
    // …and before M1-08 no directives: the even split, no marks (ADR-0026).
    const shares = loaded.shares ?? new WorkShares(DIRECTIVES_BALANCE.defaultShares);
    const marks = loaded.marks ?? new MarkRegistry(null);
    const ground = new GardenGround(GARDEN_PATCH);
    this.world = { ground, nest, zones };
    const chain = new WeatherChain(loaded.config.seed, WEATHER_BALANCE);
    const moistureRules = new MoistureRules(
      MOISTURE_BALANCE,
      moistureLayout(
        {
          halfMm: ground.halfMm,
          lawn: (x, z) => ground.lawn(x, z),
          obstacles: ground.obstacles,
          leaves: GARDEN_PATCH.leaves,
          leafRadiusMm: FOOD_BALANCE.placement.leafRadiusMm,
          entrance: GARDEN_PATCH.entrance,
        },
        NEST_SLICE,
        zones,
        MOISTURE_BALANCE,
      ),
    );
    // …and before M1-09 no weather, no moisture and no water: the weather and the soil start
    // afresh, and the colony gets the starting reserve of water (ADR-0027).
    const weather = loaded.weather ?? new Weather(null, WEATHER_BALANCE.historySlots);
    const moisture =
      loaded.moisture && moistureRules.fits(loaded.moisture)
        ? loaded.moisture
        : moistureRules.fresh();
    // …and before M1-12 no day: the ants follow the time of day (ADR-0030).
    const day = loaded.day ?? new DayCycle(null, DAY_BALANCE);
    if (resume?.game.world.colony?.stores?.water === null) {
      stockReserve(colony, species, STARTING_COLONY.reserveBioDays, ['water']);
    }
    const needs = new NeedsEvaluator(species, NEEDS_BALANCE);
    // Room for the colony to grow as workers hatch (M2-01): its ants' arrays are this big.
    const capacity = Math.max(COLONY_LIMITS.maxAnts, colony.population.size);

    this.snapshots = new SnapshotBuffer(capacity);
    // …and before M1-06 no work: the ants start resting in the chambers (ADR-0024).
    this.work = createColonyLabor({
      ground: this.world.ground,
      blueprint: NEST_SLICE,
      nest,
      colony,
      zones,
      food,
      aphids,
      species,
      needs,
      seed: loaded.config.seed,
      rng: loaded.rng.stream('npc'),
      saved: resume?.game.world.labor ?? null,
      snapshots: this.snapshots,
      shares,
      marks,
      capacity,
    });
    const state: SimState = {
      ...loaded,
      nest,
      colony,
      food,
      aphids,
      labor: this.work.labor,
      shares,
      marks,
      weather,
      moisture,
      day,
    };
    const laying = new QueenLaying(BROOD_BALANCE, COLONY_LIMITS, needs);
    const development = new BroodDevelopment(
      BROOD_BALANCE,
      new ColonyHatchery(new NameGenerator(ANT_NAMES_HU, loaded.rng.stream('names')), capacity),
    );
    const economy = new RuleSystem(
      [
        new Metabolism(['sugar', 'protein']),
        new Hydration({
          ...WATER_BALANCE,
          chambers: MOISTURE_BALANCE.chambers,
          fullBioDays: NEEDS_BALANCE.fullBioDays,
        }),
        // After the colony has eaten: what is left above a full meter spoils (M1-10).
        new Spoilage({ ...WASTE_BALANCE.spoilage, fullBioDays: NEEDS_BALANCE.fullBioDays }),
        // The young (M2-01): the queen lays, then the brood grows on what is left. Where each
        // stage belongs is chosen first (M2-02); the nurses carry the young there.
        new BroodSiting(
          BROOD_BALANCE.siting,
          zones.filter((zone) => zone.purpose === 'brood').map((zone) => zone.id),
        ),
        laying,
        development,
      ],
      species,
      moistureRules,
    );
    const spawner = new FoodSpawner(state.config.seed, ground, FOOD_BALANCE, WATER_BALANCE);
    const garden = new FoodSystem(spawner, FOOD_BALANCE, {
      ...WATER_BALANCE,
      weatherSlotMs: WEATHER_BALANCE.slotMs,
      afterRainHours: WATER_BALANCE.afterRain.hours,
    });
    const herds = new AphidSystem(APHID_BALANCE, this.work.tending);
    const climate = new ClimateSystem(chain, WEATHER_BALANCE, moistureRules, MOISTURE_BALANCE);
    const daylight = new DaySystem(
      platform.calendar ?? new FixedOffsetCalendar(),
      DAY_BALANCE,
      species,
      NEEDS_BALANCE.fullBioDays,
    );
    daylight.settle(state);
    // The weather and the time of day first: the work, the rules and the food read them.
    const scheduler = new SystemScheduler(
      [climate, daylight, ...this.work.systems, economy, garden, herds],
      BASE_STEP_MS,
    );
    // A system the save does not know yet starts at the save's clock, not at zero.
    if (resume) scheduler.restoreTimings(resume.game.systems, state.clock);
    const simulation = new Simulation({
      state,
      scheduler,
      commands: new CommandProcessor({
        ...TIME_COMMAND_HANDLERS,
        ...soilCommandHandlers(materials),
        ...COLONY_COMMAND_HANDLERS,
        ...foodCommandHandlers(spawner, FOOD_BALANCE.slotMs),
        ...WEATHER_COMMAND_HANDLERS,
        ...DAY_COMMAND_HANDLERS,
        ...WORK_SHARE_COMMAND_HANDLERS,
        ...markCommandHandlers(DIRECTIVES_BALANCE.marks, {
          halfMm: GARDEN_PATCH.sizeMm / 2,
          entrance: GARDEN_PATCH.entrance,
        }),
      }),
      events,
    });
    const port = new LocalSimulationPort(simulation, events, {
      snapshots: this.snapshots,
      activities: this.work.activities,
      needs,
      labor: this.work.labor,
      aphidSeats: this.work.aphidSeats,
      brood: {
        laying,
        development,
        maxAnts: COLONY_LIMITS.maxAnts,
        chambers: zones
          .filter((zone) => zone.purpose === 'brood')
          .map((zone) => ({
            zone: zone.id,
            depthMm: (NEST_SLICE.depthVoxels - 1 - zone.y) * NEST_SLICE.voxelMm,
          }))
          .sort((a, b) => a.depthMm - b.depthMm),
      },
      weather: { chain, forecastHours: WEATHER_BALANCE.forecastHours },
      moisture: {
        rules: moistureRules,
        surfaceCellMm: MOISTURE_BALANCE.surface.cellMm,
        nestCellVoxels: MOISTURE_BALANCE.nest.cellVoxels,
      },
    });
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
    this.viewPresenter = new ViewPresenter(this.views);
    this.#presenters.add(this.viewPresenter);
    this.selection = new SelectionController(port);
    this.antCard = new AntCardPresenter(port, this.selection);
    this.#presenters.add(this.antCard);
    this.directives = new ColonyController(port, DIRECTIVES_BALANCE.marks.defaultRadiusMm);
    this.directivesPresenter = new DirectivesPresenter(
      port,
      this.directives,
      DIRECTIVES_BALANCE.marks.maxMarks,
    );
    this.#presenters.add(this.directivesPresenter);
    this.settings = new SettingsController(port, platform.settings ?? null);
    this.settingsPresenter = new SettingsPresenter(port, this.settings);
    this.#presenters.add(this.settingsPresenter);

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
      this.debug = {
        controller: new DebugController(
          port,
          this.loop,
          this.saves,
          DAY_BALANCE.debug.morningAfterSunriseMin,
        ),
        presenter,
      };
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

  /** How far between the last two snapshots to draw the ants now (docs/ARCHITECTURE.md "Pillanatkép"). */
  readonly snapshotBlend = (): number => this.snapshots.blendNow(this.loop.alpha, BASE_STEP_MS);

  start(): void {
    this.loop.start();
  }

  dispose(): void {
    this.loop.stop();
    this.#stopRefreshing();
    this.directivesPresenter.dispose();
  }
}

function newGameState(options: GameOptions): SimState {
  return {
    config: { seed: options.seed },
    clock: new GameClock(),
    time: new TimeController(options.phase),
    rng: new RngStreams(new SeededRng(options.seed)),
    nest: null,
    colony: null,
    food: null,
    aphids: null,
    labor: null,
    shares: null,
    marks: null,
    weather: null,
    moisture: null,
    day: null,
  };
}

/** The starting colony (M1-02): its queen in the brood chamber, named from the game's streams. */
function newColony(
  state: SimState,
  zones: readonly Zone[],
  species: SpeciesProfile,
  workers: number,
): Colony {
  const brood = zoneFor(zones, 'brood');
  if (!brood) throw new Error('The starting nest has no brood chamber');
  return startingColony(
    { ...STARTING_COLONY, workers },
    brood.id,
    state.clock.bioMs,
    new NameGenerator(ANT_NAMES_HU, state.rng.stream('names')),
    state.rng.stream('colony'),
    species,
  );
}

/** The browser's clocks and frames; `saves` is the repository the boot loaded from. */
export function browserPlatform(saves: SaveRepository | null = null): Platform {
  return {
    wallClock: new BrowserWallClock(),
    frames: new RafFrameScheduler(),
    saves,
    calendar: new BrowserCalendar(),
    settings: new LocalSettingsStore(browserStorage()),
  };
}

/** The browser's local storage, or none where it is refused (some private modes). */
function browserStorage(): KeyValueStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
