import { APHID_BALANCE } from '@content/balance/aphids';
import { CHRONICLE_BALANCE } from '@content/balance/chronicle';
import { COLONY_LIMITS, STARTING_BROOD, STARTING_COLONY } from '@content/balance/colony';
import { DAY_BALANCE } from '@content/balance/day';
import { DEFAULT_DIFFICULTY, DIFFICULTIES } from '@content/balance/difficulty';
import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import { FOOD_BALANCE } from '@content/balance/food';
import { LABOR_BALANCE } from '@content/balance/labor';
import { NEEDS_BALANCE, STORE_ROOM } from '@content/balance/needs';
import { SEASON_BALANCE } from '@content/balance/seasons';
import { SIGHT_BALANCE } from '@content/balance/sight';
import { MOISTURE_BALANCE, WEATHER_BALANCE } from '@content/balance/weather';
import { FOREST } from '@content/blueprints/forest';
import { FRESH_SLICE, NEST_SLICE } from '@content/blueprints/nestSlice';
import { MISSION_BALANCE } from '@content/missions/missionBook';
import { ANT_NAMES_HU } from '@content/names/antNames';
import { OBSERVATION_BALANCE } from '@content/observations/observationBook';
import { SOIL_MATERIALS } from '@content/soil/soilMaterials';
import { LASIUS_NIGER } from '@content/species/lasiusNiger';
import type { ChamberWarmth } from '@domain/climate/ChamberWarmth';
import { MoistureRules, moistureLayout } from '@domain/climate/MoistureRules';
import { Weather } from '@domain/climate/Weather';
import { WeatherChain } from '@domain/climate/WeatherChain';
import type { WinterQuarters } from '@domain/climate/WinterQuarters';
import type { Colony } from '@domain/colony/Colony';
import { NameGenerator } from '@domain/colony/NameGenerator';
import { NeedsEvaluator } from '@domain/colony/NeedsEvaluator';
import type { StoreRoom } from '@domain/colony/StoreRoom';
import { startingColony, stockReserve } from '@domain/colony/startingColony';
import { RngStreams } from '@domain/core/RngStreams';
import { SeededRng } from '@domain/core/SeededRng';
import { mg } from '@domain/core/units';
import { DifficultyPolicy } from '@domain/difficulty/DifficultyPolicy';
import { Guards, NO_GUARD } from '@domain/guard/Guards';
import { Chronicle } from '@domain/journal/Chronicle';
import type { WeatherPace } from '@domain/labor/WeatherPace';
import { WorkShares } from '@domain/labor/WorkShares';
import { MissionLog, NO_MISSIONS } from '@domain/missions/MissionLog';
import { NestDigging, NO_DIGGING } from '@domain/nest/NestDigging';
import { type NestStart, startBlueprint } from '@domain/nest/NestStart';
import { TemporaryDirectives } from '@domain/notes/TemporaryDirectives';
import { MilestoneTracker } from '@domain/progress/MilestoneTracker';
import { ObservationLog } from '@domain/progress/ObservationLog';
import { roomFactor } from '@domain/projects/upgradeEffects';
import { hydrate } from '@domain/sim/hydrate';
import type { SaveGame } from '@domain/sim/SaveGame';
import type { SimState } from '@domain/sim/SimState';
import { buildNestGrid, depthToY, type NestBlueprint } from '@domain/soil/NestBlueprint';
import { SoilMaterialTable } from '@domain/soil/SoilMaterial';
import type { VoxelGrid } from '@domain/soil/VoxelGrid';
import { SpeciesProfile } from '@domain/species/SpeciesProfile';
import { Squads } from '@domain/squad/Squads';
import { Story } from '@domain/story/Story';
import { type Calendar, FixedOffsetCalendar } from '@domain/time/Calendar';
import { DayCycle } from '@domain/time/DayCycle';
import { GameClock } from '@domain/time/GameClock';
import { SeasonClock } from '@domain/time/SeasonClock';
import { TimeController } from '@domain/time/TimeController';
import { Trails } from '@domain/trail/Trails';
import { WebWatch } from '@domain/web/WebWatch';
import { WILD_SITES } from '@domain/wilds/passages';
import { Wilds } from '@domain/wilds/Wilds';
import { AphidColonies } from '@domain/world/AphidColony';
import { GardenGround } from '@domain/world/GardenGround';
import { GardenSight } from '@domain/world/GardenSight';
import { MarkRegistry } from '@domain/world/MarkRegistry';
import { NestZones } from '@domain/world/NestZones';
import { SurfaceFood } from '@domain/world/SurfaceFood';
import { SurfaceRaise } from '@domain/world/SurfaceRaise';
import { broodZone, nestZones, type Zone } from '@domain/world/Zone';
import { ashoreSave } from './ashoreSave';
import type { GameOptions, ResumedGame } from './gameOptions';
import { nestWarmth } from './nestWarmth';
import { type ChamberRooms, chamberRooms, followMoisture } from './zoneFollowers';

/**
 * The game's world as a save left it, or a new one (M2-02b: apart from `GameContainer`). A
 * save from before a part of the world existed gets that part new, as its step decided.
 */
export interface RestoredWorld {
  /** The save it was restored from, with everything on dry ground (M9-01e); null: a new game. */
  readonly resume: ResumedGame | null;
  /** The model's state but the work (`labor` is null): the work needs the rest built. */
  readonly state: SimState;
  readonly nest: VoxelGrid;
  readonly colony: Colony;
  readonly food: SurfaceFood;
  readonly aphids: AphidColonies;
  readonly shares: WorkShares;
  readonly marks: MarkRegistry;
  /** The player's marked digging (M3-01). */
  readonly digging: NestDigging;
  /** The colony's stamps (M2-07). */
  readonly progress: MilestoneTracker;
  readonly materials: SoilMaterialTable;
  readonly species: SpeciesProfile;
  /** The game's difficulty, for its whole life (M2-03). */
  readonly difficulty: DifficultyPolicy;
  /** The nest's zones by id: `nestZones.list`, the same array as chambers are dug. */
  readonly zones: readonly Zone[];
  /** The nest's chambers with a purpose (M3-02): the starting nest's and the dug ones. */
  readonly nestZones: NestZones;
  /** How many young and how much food the chambers hold (M3-02c). */
  readonly rooms: ChamberRooms;
  /** What the nest was built from: fresh soil or the ready dug one (M3-04). */
  readonly blueprint: NestBlueprint;
  readonly ground: GardenGround;
  /** The garden's ground raised by the mound (M3-01b): the part of `ground` that changes. */
  readonly mound: SurfaceRaise;
  readonly needs: NeedsEvaluator;
  readonly chain: WeatherChain;
  readonly moistureRules: MoistureRules;
  /** The chambers' temperature and the air's now (M4-02): the soil's at each one's depth. */
  readonly warmth: ChamberWarmth;
  /** How the snow and the cold slow the ants and keep them in (M4-01b, M4-02). */
  readonly weather: WeatherPace;
  /** Where the colony winters (M4-02b). */
  readonly winter: WinterQuarters;
  /** Room for the colony to grow as workers hatch (M2-01): its ants' arrays are this big. */
  readonly capacity: number;
}

/** Where the world is restored (M4-01): the player's calendar, and the wall time for a new game. */
export interface WorldSetting {
  readonly calendar?: Calendar;
  readonly nowMs?: number;
}

/** What a save has where there is water now comes ashore (M9-01e). */
const dryGame = (resume: ResumedGame | null, shape: GardenGround): ResumedGame | null =>
  resume && { ...resume, game: ashoreSave(resume.game, shape) };

export function restoreWorld(options: GameOptions, setting: WorldSetting = {}): RestoredWorld {
  const shape = new GardenGround(FOREST);
  const resume = dryGame(options.resume ?? null, shape);
  const materials = new SoilMaterialTable(SOIL_MATERIALS);
  const species = new SpeciesProfile(LASIUS_NIGER);
  const loaded = resume ? hydrate(resume.game) : newGameState(options, setting.nowMs ?? 0);
  const season = restoreSeason(loaded, options, setting);
  const difficulty = new DifficultyPolicy(DIFFICULTIES[loaded.config.difficulty]);
  // …before M3-02 no dug chambers: the starting nest's zones, ready dug or fresh (M3-04).
  const blueprint = startBlueprint(loaded.config.nest);
  const nestZoneList = loaded.zones ?? new NestZones(nestZones(blueprint), []);
  const zones = nestZoneList.list;
  // A game saved before M1-01 has no nest yet, before M1-02 no colony: it gets the starting
  // ones (ADR-0019, ADR-0020).
  const nest = loaded.nest ?? buildNestGrid(blueprint, materials);
  const { rooms, colony } = colonyAndRooms(loaded, zones, species, options);
  // …and before M1-04 no stores: the colony gets the starting reserve (ADR-0022).
  if (resume?.game.world.colony?.stores === null) {
    stockReserve(colony, species, STARTING_COLONY.reserveBioDays);
  }
  const garden = restoreGarden(loaded);
  const mound = restoreMound(loaded);
  const ground = new GardenGround(FOREST, mound, shape);
  const chain = new WeatherChain(loaded.config.seed, WEATHER_BALANCE, season);
  const moistureRules = gardenMoisture(ground, zones);
  followMoisture(nestZoneList, moistureRules);
  const climate = restoreClimate(loaded, moistureRules);
  // …and before M1-09 no water: the colony gets the starting reserve of water (ADR-0027).
  if (resume?.game.world.colony?.stores?.water === null) {
    stockReserve(colony, species, STARTING_COLONY.reserveBioDays, ['water']);
  }
  return {
    resume,
    state: {
      ...loaded,
      ...garden,
      ...climate,
      nest,
      colony,
      mound,
      zones: nestZoneList,
      season,
      labor: null,
      sight: restoreSight(loaded, garden.food, resume?.game ?? null),
    },
    ...garden,
    ...{ nest, colony, materials, species, zones, ground, mound, chain, moistureRules },
    nestZones: nestZoneList,
    ...nestWarmth(zones, season, colony),
    blueprint,
    rooms,
    difficulty,
    needs: new NeedsEvaluator(species, NEEDS_BALANCE, difficulty.consumptionScale),
    capacity: Math.max(COLONY_LIMITS.maxAnts, colony.population.size),
  };
}

/**
 * What the chambers hold (M3-02c) and the colony, a new one for a game saved before M1-02; the
 * chambers give more room with its roomier chambers (M5-04).
 */
function colonyAndRooms(
  loaded: SimState,
  zones: readonly Zone[],
  species: SpeciesProfile,
  options: GameOptions,
) {
  let built: Colony | null = null;
  const rooms = chamberRooms(zones, () => roomFactor(built?.projects));
  const colony = loaded.colony ?? newColony(loaded, zones, species, options, rooms.store);
  built = colony;
  return { rooms, colony };
}

/**
 * The game's year (M4-01) over the player's calendar, with the saved date shift; the debug URL
 * may shift the date at the start.
 */
function restoreSeason(loaded: SimState, options: GameOptions, setting: WorldSetting): SeasonClock {
  const season = new SeasonClock(
    setting.calendar ?? new FixedOffsetCalendar(),
    loaded.config.calendar,
    options.resume?.game.world.season ?? null,
    SEASON_BALANCE,
  );
  if (options.date !== undefined) {
    season.setDate(options.date, setting.nowMs ?? loaded.clock.worldMs);
  }
  return season;
}

/** A new colony's split: more diggers in fresh soil (M3-04). */
function startShares(start: NestStart) {
  return start === 'fresh' ? DIRECTIVES_BALANCE.freshShares : DIRECTIVES_BALANCE.defaultShares;
}

/** The garden's food, aphids and the player's directives. */
function restoreGarden(loaded: SimState) {
  return {
    // Before M1-05 no garden food: an empty garden, drawing from the slot it is in.
    food: loaded.food ?? new SurfaceFood(),
    // …before M1-07 no aphids: every plant gets a new colony (ADR-0025).
    aphids:
      loaded.aphids ??
      AphidColonies.fresh(FOREST.plants.length, APHID_BALANCE, APHID_BALANCE.plantsWithAphids),
    // …before M1-08 no directives: the even split, no marks (ADR-0026).
    shares: loaded.shares ?? new WorkShares(startShares(loaded.config.nest)),
    // …before M2-06b no decision notes: no shift runs.
    temporary: loaded.temporary ?? new TemporaryDirectives(null),
    // …before MS-05 no squads.
    squads: loaded.squads ?? new Squads([], [], new Guards(NO_GUARD, DIRECTIVES_BALANCE.guards)),
    trails: loaded.trails ?? new Trails([], DIRECTIVES_BALANCE.trails),
    // …before M2-07 no stamps: the journal begins at the first step (ADR-0041).
    progress: loaded.progress ?? new MilestoneTracker(null),
    // …before M2-07b no observations: the first three are dealt at the first step (ADR-0042).
    observations: loaded.observations ?? new ObservationLog(null, OBSERVATION_BALANCE.places),
    // …before MS-22a no missions: the first three are dealt at the first step (ADR-0068).
    missions: loaded.missions ?? new MissionLog(NO_MISSIONS, MISSION_BALANCE.remembered),
    marks: loaded.marks ?? new MarkRegistry(null, WILD_SITES),
    // …before M3-01 no digging: nothing marked, nothing begun, no mound.
    digging: loaded.digging ?? newDigging(loaded.config.nest),
  };
}

/**
 * Nothing marked yet; a colony in fresh soil starts its first brood chamber by itself (M3-04,
 * the owner's choice), the size of a marked one, where the blueprint keeps it.
 */
function newDigging(start: NestStart): NestDigging {
  const digging = new NestDigging(NO_DIGGING);
  if (start !== 'fresh') return digging;
  const { purpose, centre } = FRESH_SLICE.firstChamber;
  const [rx, ry] = LABOR_BALANCE.dig.chambers.radii[purpose];
  const [x, y] = [centre[0], depthToY(FRESH_SLICE, centre[1])];
  digging.add(x - rx, y - ry, x + rx, y + ry, purpose);
  return digging;
}

/** The raised ground; before M3-01b (or on another grid) the blueprint's, raised nowhere. */
function restoreMound(loaded: SimState): SurfaceRaise {
  const side = GardenGround.side(FOREST);
  const recent = LABOR_BALANCE.dig.mound.recentPellets;
  return loaded.mound?.side === side ? loaded.mound : SurfaceRaise.flat(side, recent);
}

/** The weather, the soil's moisture and the day. */
function restoreClimate(loaded: SimState, moistureRules: MoistureRules) {
  return {
    // Before M1-09 no weather and no moisture: they start afresh (ADR-0027).
    weather: loaded.weather ?? new Weather(null, WEATHER_BALANCE.historySlots),
    story: loaded.story ?? new Story(),
    ...{ webs: loaded.webs ?? new WebWatch(), wilds: loaded.wilds ?? new Wilds() },
    moisture:
      loaded.moisture && moistureRules.fits(loaded.moisture)
        ? loaded.moisture
        : moistureRules.fresh(),
    // …before M1-12 no day: the ants follow the time of day (ADR-0030).
    day: loaded.day ?? new DayCycle(null, DAY_BALANCE),
  };
}

/** The moisture of the garden's soil and the nest's chambers (M1-09). */
function gardenMoisture(ground: GardenGround, zones: readonly Zone[]): MoistureRules {
  return new MoistureRules(
    MOISTURE_BALANCE,
    moistureLayout(
      {
        halfMm: ground.halfMm,
        lawn: (x, z) => ground.lawn(x, z),
        obstacles: ground.obstacles,
        leaves: FOREST.leaves,
        leafRadiusMm: FOOD_BALANCE.placement.leafRadiusMm,
        entrance: FOREST.entrance,
      },
      NEST_SLICE,
      zones,
      MOISTURE_BALANCE,
    ),
  );
}

/**
 * What the colony has seen (MS-04): a new one nothing yet; one saved before the sight was kept
 * all that its player saw, the whole garden (ADR-0069), the old patch in the forest's middle.
 */
function restoreSight(loaded: SimState, food: SurfaceFood, resumed: SaveGame | null): GardenSight {
  if (loaded.sight) return loaded.sight;
  const sight = new GardenSight(FOREST.sizeMm / 2, SIGHT_BALANCE, null, FOREST.outer ?? null);
  if (!resumed) return sight;
  const now = loaded.clock.worldMs;
  // All its player saw was the old patch, the forest's clearing now (M7-02).
  sight.walkAll(now, FOREST.forest.patchMm / 2);
  for (const { id } of food.items) sight.seeFood(id);
  for (const { id } of resumed.world.prey?.items ?? []) sight.seePrey(id, now);
  return sight;
}

function newGameState(options: GameOptions, nowMs: number): SimState {
  return {
    config: {
      seed: options.seed,
      difficulty: options.difficulty ?? DEFAULT_DIFFICULTY,
      colonyName: options.colonyName ?? '',
      nest: options.nest ?? 'ready',
      calendar: { mode: options.year ?? 'real', originMs: nowMs },
    },
    clock: new GameClock(),
    time: new TimeController(options.phase),
    rng: new RngStreams(new SeededRng(options.seed)),
    ...{ nest: null, colony: null, food: null },
    aphids: null,
    labor: null,
    shares: null,
    temporary: null,
    squads: null,
    trails: null,
    prey: null,
    sight: null,
    marks: null,
    digging: null,
    mound: null,
    zones: null,
    weather: null,
    ...{ story: null, webs: null, wilds: null, moisture: null, day: null },
    season: null,
    chronicle: new Chronicle(null, CHRONICLE_BALANCE.perDay),
    progress: null,
    observations: null,
    missions: null,
  };
}

/** The starting colony (M1-02): its queen in the brood chamber, named from the game's streams. */
function newColony(
  state: SimState,
  zones: readonly Zone[],
  species: SpeciesProfile,
  options: GameOptions,
  store: StoreRoom,
): Colony {
  const brood = broodZone(zones);
  if (!brood) throw new Error('The starting nest has no brood chamber');
  const fresh = state.config.nest === 'fresh';
  const colony = startingColony(
    {
      ...STARTING_COLONY,
      workers: options.workers ?? (fresh ? STARTING_COLONY.freshWorkers : STARTING_COLONY.workers),
      // A summer nest's young (M2-09); a debug crowd (`&ants=`, M1-11) starts without them,
      // as the measurements and the tests of the young expect.
      brood: options.workers === undefined ? STARTING_BROOD : [],
    },
    brood.id,
    state.clock.bioMs,
    new NameGenerator(ANT_NAMES_HU, state.rng.stream('names')),
    state.rng.stream('colony'),
    species,
  );
  // A debug crowd's reserve would not fit in the starting store chamber (M3-02c).
  for (const food of ['sugar', 'protein'] as const) {
    const over = colony.stores.amount(food) - store.capacity(food) * STORE_ROOM.startShare;
    if (over > 0) colony.stores.withdraw(food, mg(over));
  }
  // The queen's name from the new-game dialog (M2-03).
  const queenName = options.queenName?.trim();
  if (queenName) colony.queen?.rename(queenName);
  return colony;
}
