import { type LocalPortParts, LocalSimulationPort } from '@application/LocalSimulationPort';
import type { BroodParts } from '@application/queries/BroodAnswers';
import type { LossesParts } from '@application/queries/colonyAnswers';
import type { ObservationDay } from '@application/queries/observationAnswers';
import { ReasonAnswers } from '@application/queries/reasonAnswers';
import { UpgradeAnswers } from '@application/queries/upgradeAnswers';
import type { SnapshotBuffer } from '@application/SnapshotBuffer';
import { APHID_BALANCE } from '@content/balance/aphids';
import { BROOD_BALANCE } from '@content/balance/brood';
import { CHRONICLE_BALANCE } from '@content/balance/chronicle';
import { COLONY_ROOM } from '@content/balance/colony';
import { DAY_BALANCE } from '@content/balance/day';
import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import { FOOD_BALANCE } from '@content/balance/food';
import { GAUGE_BALANCE } from '@content/balance/gauges';
import { LABOR_BALANCE } from '@content/balance/labor';
import { MORTALITY_BALANCE } from '@content/balance/mortality';
import { NEEDS_BALANCE } from '@content/balance/needs';
import { NOTES_BALANCE } from '@content/balance/notes';
import { STAMP_BOOK } from '@content/balance/stamps';
import { START_BALANCE } from '@content/balance/start';
import { MOISTURE_BALANCE, WATER_BALANCE, WEATHER_BALANCE } from '@content/balance/weather';
import { FOREST } from '@content/blueprints/forest';
import { OBSERVATION_BOOK } from '@content/observations/observationBook';
import { ClimateSystem } from '@domain/climate/ClimateSystem';
import { WEATHER_COMMAND_HANDLERS } from '@domain/climate/weatherCommandHandlers';
import { COLONY_COMMAND_HANDLERS } from '@domain/colony/colonyCommandHandlers';
import { NestRoom } from '@domain/colony/NestRoom';
import { WINTER_COMMAND_HANDLERS } from '@domain/colony/winterCommandHandlers';
import { EventBus } from '@domain/core/EventBus';
import type { DifficultyPolicy } from '@domain/difficulty/DifficultyPolicy';
import { rescueCommandHandlers } from '@domain/entrance/rescueCommandHandlers';
import { ChronicleScribe } from '@domain/journal/ChronicleScribe';
import { ChronicleSystem } from '@domain/journal/ChronicleSystem';
import { GaugeSystem } from '@domain/journal/GaugeSystem';
import { JOURNAL_COMMAND_HANDLERS } from '@domain/journal/journalCommandHandlers';
import { CrewSystem } from '@domain/labor/CrewSystem';
import { Shelter } from '@domain/labor/Shelter';
import { WORK_SHARE_COMMAND_HANDLERS } from '@domain/labor/workShareCommandHandlers';
import { digCommandHandlers, type SoilDrop } from '@domain/nest/digCommandHandlers';
import { doorCommandHandlers } from '@domain/nest/doorCommandHandlers';
import type { NestArchitect } from '@domain/nest/NestArchitect';
import { SunChamberWorks } from '@domain/nest/SunChamberWorks';
import { DirectiveLens } from '@domain/notes/DirectiveLens';
import type { NoteOccasions } from '@domain/notes/NoteOccasions';
import { noteCommandHandlers } from '@domain/notes/noteCommandHandlers';
import { MilestoneSystem } from '@domain/progress/MilestoneSystem';
import { ObservationDealer } from '@domain/progress/ObservationDealer';
import { ObservationSystem } from '@domain/progress/ObservationSystem';
import { observationCommandHandlers } from '@domain/progress/observationCommandHandlers';
import { PROGRESS_COMMAND_HANDLERS } from '@domain/progress/progressCommandHandlers';
import type { StampGroup } from '@domain/progress/Stamp';
import { roomFactor } from '@domain/projects/upgradeEffects';
import type { BroodDevelopment } from '@domain/rules/BroodDevelopment';
import { PrivationPace } from '@domain/rules/PrivationPace';
import { QueenLaying } from '@domain/rules/QueenLaying';
import { SoldierRearing } from '@domain/rules/SoldierRearing';
import { CommandProcessor } from '@domain/sim/CommandProcessor';
import type { SaveGame } from '@domain/sim/SaveGame';
import type { SimState } from '@domain/sim/SimState';
import { Simulation } from '@domain/sim/Simulation';
import { SystemScheduler } from '@domain/sim/SystemScheduler';
import { BASE_STEP_MS } from '@domain/sim/timing';
import type { SoilMaterialTable } from '@domain/soil/SoilMaterial';
import { soilCommandHandlers } from '@domain/soil/soilCommandHandlers';
import { type Calendar, FixedOffsetCalendar } from '@domain/time/Calendar';
import { CalendarDays } from '@domain/time/CalendarDays';
import { DaySystem } from '@domain/time/DaySystem';
import { DAY_COMMAND_HANDLERS } from '@domain/time/dayCommandHandlers';
import { ALWAYS_SUMMER } from '@domain/time/Season';
import { StartPhases } from '@domain/time/StartPhases';
import { TIME_COMMAND_HANDLERS } from '@domain/time/timeCommandHandlers';
import type { WebSystem } from '@domain/web/WebSystem';
import type { WildSystem } from '@domain/wilds/WildSystem';
import { RobberySystem } from '@domain/works/RobberySystem';
import { AphidSystem } from '@domain/world/AphidSystem';
import { ExploredBand } from '@domain/world/ExploredBand';
import { FoodSpawner } from '@domain/world/FoodSpawner';
import { foodCommandHandlers } from '@domain/world/foodCommandHandlers';
import { GROUND_COMMAND_HANDLERS } from '@domain/world/groundCommandHandlers';
import { markCommandHandlers } from '@domain/world/markCommandHandlers';
import { SIGHT_COMMAND_HANDLERS } from '@domain/world/sightCommandHandlers';
import { broodDevelopment, economy, surplusLedger } from './assembleEconomy';
import { barnLumps } from './barnLumps';
import { chronicleRecorder } from './chronicleRecorder';
import { PELLET_MM3 } from './colonyLabor';
import type { ColonyWork } from './colonyWork';
import { DIRECTIVE_HANDLERS, directiveSystems } from './directiveSystems';
import { gardenFood } from './gardenFood';
import { growthLevels } from './growthLevels';
import { gaugeReading, queenAge } from './journalReadings';
import { type MissionParts, missionParts } from './missionParts';
import { nestAnswers } from './nestAnswers';
import { noteOccasions } from './noteOccasions';
import { type PlayerCommands, playerCommands } from './playerCommands';
import { playerAnswers } from './playerParts';
import { type PreyParts, preyParts } from './preyParts';
import type { RestoredWorld } from './restoreWorld';
import { entranceSystems, rescueDepth } from './sealParts';
import { sightSystem } from './sightParts';
import { freeAntSystems, orderGround } from './squadParts';
import { feastSystem, weatherSystems } from './storyParts';
import { webSystem } from './webParts';
import { wildSystem } from './wildParts';
import { liveBroodChambers, nestArchitect } from './zoneFollowers';

/** The simulation and its port, put together (M2-02b: apart from `GameContainer`). */
export interface AssembledSimulation {
  readonly simulation: Simulation;
  readonly port: LocalSimulationPort;
  /** The garden's living insects (MS-08). */
  readonly prey: PreyParts;
}

export interface SimulationInputs {
  readonly world: RestoredWorld;
  readonly work: ColonyWork;
  readonly snapshots: SnapshotBuffer;
  /** The player's time zone (M1-12); without one UTC (tests). */
  readonly calendar: Calendar | undefined;
  /** The save the game continues, or null for a new game. */
  readonly saved: SaveGame | null;
}

/** Where food falls in the 20 m forest (M7-02c2b); none without it. */
function exploredBand(far: ColonyWork['far']): ExploredBand | null {
  const balance = FOOD_BALANCE.far;
  return far && balance ? new ExploredBand(far.cells, balance, far.innerHalfMm) : null;
}

export function assembleSimulation(inputs: SimulationInputs): AssembledSimulation {
  const { world, work, saved } = inputs;
  const events = new EventBus();
  // The game's year (M4-01) over the player's clock; a world without one takes the clock as is.
  const calendar = world.state.season ?? inputs.calendar ?? new FixedOffsetCalendar();
  const prey = preyParts(world, work, saved, new CalendarDays(calendar));
  const state: SimState = { ...world.state, labor: work.labor, prey: prey.herd };
  const room = new NestRoom(world.nest, COLONY_ROOM, () => roomFactor(world.colony.projects));
  const laying = queenLaying(world, room);
  const soldiers = new SoldierRearing(world.needs, world.species);
  const development = broodDevelopment(world, state, soldiers);
  const spawner = new FoodSpawner(
    ...[state.config.seed, world.ground, FOOD_BALANCE, WATER_BALANCE],
    world.state.season ?? undefined,
    exploredBand(work.far),
  );
  const occasions = noteOccasions(world);
  const dealer = new ObservationDealer(OBSERVATION_BOOK, calendar);
  const scribe = new ChronicleScribe((worldMs) => dealer.dayOf(worldMs), stampGroup);
  const missions = missionParts(world, spawner);
  const feast = feastSystem(world, calendar, spawner, prey.visits);
  const web = webSystem(world, work, new CalendarDays(calendar));
  const wilds = wildSystem(world, spawner, work.planner, new CalendarDays(calendar));
  const scheduler = new SystemScheduler(
    gameSystems({
      ...inputs,
      ...{ prey, missions, feast, web, wilds },
      calendar,
      state,
      spawner,
      occasions,
      dealer,
      scribe,
      rules: [laying, development],
    }),
    BASE_STEP_MS,
  );
  // A system the save does not know yet starts at the save's clock, not at zero.
  if (saved) scheduler.restoreTimings(saved.systems, state.clock);
  const dig = digParts(world, work);
  const observing = observationCommandHandlers(dealer, work.activities);
  const player = playerCommands(world, work, feast, web);
  const own = { ...observing, ...player, ...prey.commands, ...missions.commands };
  const commands = commandHandlers(world.materials, spawner, occasions, own, dig);
  // While catching up, the time-away labour stands in for the walking ants (M2-05).
  const away = { npc: work.away.labor };
  const recorder = missions.counting(chronicleRecorder(scribe, world.difficulty));
  const simulation = new Simulation({ state, scheduler, commands, events, away, recorder });
  const rules = { laying, development, soldiers, room };
  const parts = portParts(inputs, rules, (worldMs) => dealer.dayOf(worldMs), state);
  const port = new LocalSimulationPort(simulation, events, parts);
  return { simulation, port, prey };
}

function queenLaying(world: RestoredWorld, room: NestRoom): QueenLaying {
  const { needs, rooms } = world;
  return new QueenLaying(BROOD_BALANCE, room, needs, rooms.brood, growthLevels(world));
}

/** Where the player's dug soil goes, and who plans the chambers. */
function digParts(world: SimulationInputs['world'], work: ColonyWork): DigCommandParts {
  const { dry } = orderGround(world.ground);
  return {
    soil: soilDrop(world, work),
    architect: nestArchitect(world.nest, world.materials),
    free(x, z) {
      const shore = dry(x, z);
      return shore.x === x && shore.z === z && work.surface.nearestWalkable(x, z, 1) >= 0;
    },
  };
}

/** What the port answers from besides the simulation. */
function portParts(
  { world, work, snapshots }: SimulationInputs,
  rules: Pick<BroodParts, 'laying' | 'development' | 'soldiers' | 'room'>,
  observationDay: ObservationDay,
  state: SimState,
): LocalPortParts {
  return {
    snapshots: snapshots,
    activities: work.activities,
    reasons: new ReasonAnswers(state, outdoorShelter(world), NOTES_BALANCE.shift),
    needs: world.needs,
    labor: work.labor,
    aphidSeats: work.aphidSeats,
    player: playerAnswers(state, work.labor, world.ground, work.aphidSeats),
    barnLumps: barnLumps(work.plants),
    brood: { ...rules, chambers: liveBroodChambers(world.nestZones) },
    weather: {
      chain: world.chain,
      forecastHours: WEATHER_BALANCE.forecastHours,
      dew: DAY_BALANCE.dew,
    },
    moisture: moistureParts(world),
    losses: lossesParts(world.difficulty),
    observationDay,
    upgrades: new UpgradeAnswers(surplusLedger(world), growthLevels(world)),
    ...nestAnswers(world, work),
  };
}

/** Where the debug panel's soil goes: the mound around the entrance (M3-01b). */
function soilDrop(world: RestoredWorld, work: ColonyWork): SoilDrop {
  return {
    mound: work.mound,
    pelletMm3: PELLET_MM3,
    entrance: world.ground.blueprint.entrance,
    ringMm: LABOR_BALANCE.dig.ringMm,
  };
}

/** The garden's and the nest's moisture, for the wet ground and soil (M1-09). */
function moistureParts(world: RestoredWorld) {
  return {
    rules: world.moistureRules,
    surfaceCellMm: MOISTURE_BALANCE.surface.cellMm,
    nestCellVoxels: MOISTURE_BALANCE.nest.cellVoxels,
  };
}

/** The ants' pace and the colony's patience in this game, for the port's answers (M2-03). */
function lossesParts(difficulty: DifficultyPolicy): LossesParts {
  const pace = new PrivationPace(MORTALITY_BALANCE, difficulty);
  return {
    paceOf: (colony) => pace.paceOf(colony),
    graceDays: {
      hunger: MORTALITY_BALANCE.hunger.graceBioDays * difficulty.graceScale,
      thirst: MORTALITY_BALANCE.thirst.graceBioDays * difficulty.graceScale,
    },
  };
}

/**
 * The model's systems in the order they run: the weather and the time of day first, as the
 * work, the rules and the food read them.
 */
function gameSystems(
  inputs: SimulationInputs & {
    readonly calendar: Calendar;
    readonly state: SimState;
    readonly prey: PreyParts;
    readonly missions: MissionParts;
    readonly feast: ReturnType<typeof feastSystem>;
    readonly web: WebSystem;
    readonly wilds: WildSystem;
    readonly spawner: FoodSpawner;
    readonly occasions: NoteOccasions;
    readonly dealer: ObservationDealer;
    readonly scribe: ChronicleScribe;
    readonly rules: readonly [QueenLaying, BroodDevelopment];
  },
) {
  const { world, work, state } = inputs;
  const garden = gardenFood(inputs);
  const weather = weatherSystems(world, inputs.calendar, climateSystem(world), inputs.feast);
  const daylight = daySystem(world, inputs.calendar, state);
  // The ledger's rules before the work (M2-03): an ant a rule took out of the colony frees its
  // slot in the same tick, so the ledger and the work agree at every tick's end (and in a save).
  // A note's shift ends, and the entrance closes or opens (MS-07), before the work reads them.
  const directives = directiveSystems(world, inputs.occasions);
  const chronicle = new ChronicleSystem(inputs.scribe, CHRONICLE_BALANCE, queenAge(world));
  const gauges = new GaugeSystem(gaugeReading(world), GAUGE_BALANCE);
  return [
    new StartPhases(START_BALANCE.landingMs),
    ...weather,
    daylight,
    economy(world, inputs.rules),
    // The split at the headcount the rules left, before the work reads it (MS-01b).
    new CrewSystem(),
    ...directives,
    ...entranceSystems(world, work, inputs.prey.motion),
    // The squads that are over end, and the trails fade, before the work reads them.
    ...freeAntSystems(world.species, outdoorShelter(world)),
    // The hunts before the work: an ant lost in one frees its slot in the same tick (MS-09); so
    // does one the spider catches (MS-11).
    inputs.prey.hunting,
    inputs.prey.spider,
    inputs.web,
    inputs.wilds,
    new RobberySystem(state.config.seed, new CalendarDays(inputs.calendar)),
    new SunChamberWorks(work.dig),
    ...work.systems,
    garden,
    // The insects come before the aphids they eat, and walk off after (MS-08).
    inputs.prey.arrivals,
    new AphidSystem(APHID_BALANCE, work.tending, inputs.prey.hunt),
    inputs.prey.system,
    sightSystem(world, work),
    new MilestoneSystem(STAMP_BOOK), // Last (M2-07): it sees what the step has done.
    // The observations (M2-07b) and the missions (MS-22a) are dealt from what the step left.
    new ObservationSystem(inputs.dealer),
    ...inputs.missions.systems,
    chronicle,
    gauges,
  ];
}

/** The weather, the soil's moisture and the snow (M1-09, M4-01b), with the year's air. */
function climateSystem(world: SimulationInputs['world']): ClimateSystem {
  const { chain, moistureRules, state } = world;
  const air = state.season ?? ALWAYS_SUMMER;
  return new ClimateSystem(chain, WEATHER_BALANCE, moistureRules, MOISTURE_BALANCE, air);
}

/** What keeps the guards in: what keeps everyone in, the cold too (M4-02). */
function outdoorShelter(world: RestoredWorld): Shelter {
  return new Shelter(
    WEATHER_BALANCE.shelter,
    new DirectiveLens(NOTES_BALANCE.shift),
    world.weather,
  );
}

/** The time of day, set for the first step. */
function daySystem(world: RestoredWorld, calendar: Calendar, state: SimState): DaySystem {
  const daylight = new DaySystem(calendar, DAY_BALANCE, world.species, NEEDS_BALANCE.fullBioDays);
  daylight.settle(state);
  return daylight;
}

/** What the digging's commands need of the world. */
interface DigCommandParts {
  readonly soil: SoilDrop;
  readonly architect: NestArchitect;
  /** Whether an ant can stand at (x, z) in the garden, on dry ground (M8-04). */
  free(x: number, z: number): boolean;
}

function commandHandlers(
  materials: SoilMaterialTable,
  spawner: FoodSpawner,
  occasions: NoteOccasions,
  own: ReturnType<typeof observationCommandHandlers> &
    PlayerCommands &
    PreyParts['commands'] &
    MissionParts['commands'],
  dig: DigCommandParts,
): CommandProcessor {
  return new CommandProcessor({
    ...TIME_COMMAND_HANDLERS,
    ...soilCommandHandlers(materials),
    ...COLONY_COMMAND_HANDLERS,
    ...JOURNAL_COMMAND_HANDLERS,
    ...PROGRESS_COMMAND_HANDLERS,
    ...own,
    ...SIGHT_COMMAND_HANDLERS,
    ...GROUND_COMMAND_HANDLERS,
    ...foodCommandHandlers(spawner, FOOD_BALANCE.slotMs),
    ...WEATHER_COMMAND_HANDLERS,
    ...DAY_COMMAND_HANDLERS,
    ...WORK_SHARE_COMMAND_HANDLERS,
    ...DIRECTIVE_HANDLERS,
    ...WINTER_COMMAND_HANDLERS,
    ...rescueCommandHandlers(rescueDepth()),
    ...noteCommandHandlers(occasions, NOTES_BALANCE.shift.maxMs, NOTES_BALANCE.alarmMs),
    ...digCommandHandlers(LABOR_BALANCE.dig.marks, dig.soil, dig.architect),
    ...doorCommandHandlers(dig.architect, dig.free),
    ...markCommandHandlers(DIRECTIVES_BALANCE.marks, {
      halfMm: FOREST.sizeMm / 2,
      entrance: FOREST.entrance,
    }),
  });
}

/** The group of stamp `id`, for its chronicle line's filter. */
function stampGroup(id: string): StampGroup {
  for (const stamp of STAMP_BOOK) if (stamp.id === id) return stamp.group;
  return 'brood';
}
