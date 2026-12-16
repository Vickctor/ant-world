import { type LocalPortParts, LocalSimulationPort } from '@application/LocalSimulationPort';
import type { BroodParts } from '@application/queries/BroodAnswers';
import type { LossesParts } from '@application/queries/colonyAnswers';
import type { ObservationDay } from '@application/queries/observationAnswers';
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
import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import { WASTE_BALANCE } from '@content/balance/waste';
import { MOISTURE_BALANCE, WATER_BALANCE, WEATHER_BALANCE } from '@content/balance/weather';
import { GARDEN_PATCH } from '@content/blueprints/gardenPatch';
import { ANT_NAMES_HU } from '@content/names/antNames';
import { OBSERVATION_BOOK } from '@content/observations/observationBook';
import { ClimateSystem } from '@domain/climate/ClimateSystem';
import { WEATHER_COMMAND_HANDLERS } from '@domain/climate/weatherCommandHandlers';
import { COLONY_COMMAND_HANDLERS } from '@domain/colony/colonyCommandHandlers';
import { ColonyHatchery } from '@domain/colony/Hatchery';
import { NameGenerator } from '@domain/colony/NameGenerator';
import { NestRoom } from '@domain/colony/NestRoom';
import { EventBus } from '@domain/core/EventBus';
import type { DifficultyPolicy } from '@domain/difficulty/DifficultyPolicy';
import { ChronicleRecorder } from '@domain/journal/ChronicleRecorder';
import { ChronicleScribe } from '@domain/journal/ChronicleScribe';
import { ChronicleSystem } from '@domain/journal/ChronicleSystem';
import { GaugeSystem } from '@domain/journal/GaugeSystem';
import { JOURNAL_COMMAND_HANDLERS } from '@domain/journal/journalCommandHandlers';
import { CrewSystem } from '@domain/labor/CrewSystem';
import { ReserveCount } from '@domain/labor/ReserveCount';
import { Shelter } from '@domain/labor/Shelter';
import { WorkShares } from '@domain/labor/WorkShares';
import { WORK_SHARE_COMMAND_HANDLERS } from '@domain/labor/workShareCommandHandlers';
import { digCommandHandlers, type SoilDrop } from '@domain/nest/digCommandHandlers';
import type { NestArchitect } from '@domain/nest/NestArchitect';
import { SunChamber } from '@domain/nest/SunChamber';
import { SunChamberWorks } from '@domain/nest/SunChamberWorks';
import { DirectiveLens } from '@domain/notes/DirectiveLens';
import type { NoteOccasions } from '@domain/notes/NoteOccasions';
import { noteCommandHandlers } from '@domain/notes/noteCommandHandlers';
import { ShiftSystem } from '@domain/notes/ShiftSystem';
import { MilestoneSystem } from '@domain/progress/MilestoneSystem';
import { ObservationDealer } from '@domain/progress/ObservationDealer';
import { ObservationSystem } from '@domain/progress/ObservationSystem';
import { observationCommandHandlers } from '@domain/progress/observationCommandHandlers';
import { PROGRESS_COMMAND_HANDLERS } from '@domain/progress/progressCommandHandlers';
import type { StampGroup } from '@domain/progress/Stamp';
import { ProjectWork } from '@domain/projects/ProjectWork';
import { SurplusLedger } from '@domain/projects/SurplusLedger';
import { Aging } from '@domain/rules/Aging';
import { BroodDevelopment } from '@domain/rules/BroodDevelopment';
import { BroodSiting } from '@domain/rules/BroodSiting';
import { CorpseDecay } from '@domain/rules/CorpseDecay';
import { Hydration } from '@domain/rules/Hydration';
import { Metabolism } from '@domain/rules/Metabolism';
import { Privation } from '@domain/rules/Privation';
import { PrivationPace } from '@domain/rules/PrivationPace';
import { QueenLaying } from '@domain/rules/QueenLaying';
import { RuleSystem } from '@domain/rules/RuleSystem';
import { Spoilage } from '@domain/rules/Spoilage';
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
import { TIME_COMMAND_HANDLERS } from '@domain/time/timeCommandHandlers';
import { AphidSystem } from '@domain/world/AphidSystem';
import { FoodSpawner } from '@domain/world/FoodSpawner';
import { FoodSystem } from '@domain/world/FoodSystem';
import { foodCommandHandlers } from '@domain/world/foodCommandHandlers';
import { markCommandHandlers } from '@domain/world/markCommandHandlers';
import { SIGHT_COMMAND_HANDLERS } from '@domain/world/sightCommandHandlers';
import { barnLumps } from './barnLumps';
import { type ColonyWork, PELLET_MM3 } from './colonyLabor';
import { gaugeReading, queenAge } from './journalReadings';
import { type MissionParts, missionParts } from './missionParts';
import { nestAnswers } from './nestAnswers';
import { noteOccasions } from './noteOccasions';
import { type PreyParts, preyParts } from './preyParts';
import type { RestoredWorld } from './restoreWorld';
import { sightSystem } from './sightParts';
import { freeAntCommands, freeAntSystems } from './squadParts';
import { liveBroodChambers, liveBroodZones, nestArchitect } from './zoneFollowers';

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

export function assembleSimulation(inputs: SimulationInputs): AssembledSimulation {
  const { world, work, saved } = inputs;
  const events = new EventBus();
  const calendar = inputs.calendar ?? new FixedOffsetCalendar();
  const prey = preyParts(world, work, saved, new CalendarDays(calendar));
  const state: SimState = { ...world.state, labor: work.labor, prey: prey.herd };
  const room = new NestRoom(world.nest, COLONY_ROOM);
  const laying = new QueenLaying(BROOD_BALANCE, room, world.needs, world.rooms.brood);
  const development = broodDevelopment(world, state);
  const spawner = new FoodSpawner(state.config.seed, world.ground, FOOD_BALANCE, WATER_BALANCE);
  const occasions = noteOccasions(world);
  const dealer = new ObservationDealer(OBSERVATION_BOOK, calendar);
  const scribe = new ChronicleScribe((worldMs) => dealer.dayOf(worldMs), stampGroup);
  const missions = missionParts(world, spawner);
  const scheduler = new SystemScheduler(
    gameSystems({
      ...inputs,
      prey,
      missions,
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
  const architect = nestArchitect(world.nest, world.materials);
  const dig = { soil: soilDrop(world, work), architect };
  const observing = observationCommandHandlers(dealer, work.activities);
  const squads = freeAntCommands(world.species);
  const own = { ...observing, ...squads, ...prey.commands, ...missions.commands };
  const commands = commandHandlers(world.materials, spawner, occasions, own, dig);
  // While catching up, the time-away labour stands in for the walking ants (M2-05).
  const away = { npc: work.away.labor };
  const recorder = missions.counting(new ChronicleRecorder(scribe, CHRONICLE_BALANCE.feastFoods));
  const simulation = new Simulation({ state, scheduler, commands, events, away, recorder });
  const rules = { laying, development, room };
  const parts = portParts(inputs, rules, (worldMs) => dealer.dayOf(worldMs));
  const port = new LocalSimulationPort(simulation, events, parts);
  return { simulation, port, prey };
}

/** What the port answers from besides the simulation. */
function portParts(
  { world, work, snapshots }: SimulationInputs,
  rules: Pick<BroodParts, 'laying' | 'development' | 'room'>,
  observationDay: ObservationDay,
): LocalPortParts {
  return {
    snapshots: snapshots,
    activities: work.activities,
    needs: world.needs,
    labor: work.labor,
    aphidSeats: work.aphidSeats,
    barnLumps: barnLumps(work.plants),
    brood: { ...rules, chambers: liveBroodChambers(world.nestZones) },
    weather: { chain: world.chain, forecastHours: WEATHER_BALANCE.forecastHours },
    moisture: moistureParts(world),
    losses: lossesParts(world.difficulty),
    observationDay,
    upgrades: new UpgradeAnswers(surplusLedger(world)),
    ...nestAnswers(world, work),
  };
}

/** How the young grow and hatch, faster in the sun chamber (M3-02b). */
function broodDevelopment(world: RestoredWorld, state: SimState): BroodDevelopment {
  const names = new NameGenerator(ANT_NAMES_HU, state.rng.stream('names'));
  const hatchery = new ColonyHatchery(names, world.capacity);
  return new BroodDevelopment(BROOD_BALANCE, hatchery, new SunChamber(world.zones));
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

/** What the colony keeps back of its stores; only the rest goes into upgrades (M2-08). */
function surplusLedger(world: RestoredWorld): SurplusLedger {
  return new SurplusLedger(
    world.species,
    UPGRADE_BALANCE.keepBioDays,
    world.difficulty.consumptionScale,
  );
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
    readonly spawner: FoodSpawner;
    readonly occasions: NoteOccasions;
    readonly dealer: ObservationDealer;
    readonly scribe: ChronicleScribe;
    readonly rules: readonly [QueenLaying, BroodDevelopment];
  },
) {
  const { world, work, state } = inputs;
  const garden = new FoodSystem(inputs.spawner, FOOD_BALANCE, {
    ...WATER_BALANCE,
    weatherSlotMs: WEATHER_BALANCE.slotMs,
    afterRainHours: WATER_BALANCE.afterRain.hours,
  });
  const herds = new AphidSystem(APHID_BALANCE, work.tending, inputs.prey.hunt);
  const climate = new ClimateSystem(
    world.chain,
    WEATHER_BALANCE,
    world.moistureRules,
    MOISTURE_BALANCE,
  );
  const daylight = daySystem(world, inputs.calendar, state);
  // The ledger's rules before the work (M2-03): an ant a rule took out of the colony frees its
  // slot in the same tick, so the ledger and the work agree at every tick's end (and in a save).
  // A note's shift ends before the work reads it (M2-06b).
  const shift = new ShiftSystem(inputs.occasions);
  // The chronicle's days and famines after everything else (M2-07c): the day's row sees it all.
  const chronicle = new ChronicleSystem(inputs.scribe, CHRONICLE_BALANCE, queenAge(world));
  // The gauges' levels (M2-07e) read what the step left, as the colony card does.
  const gauges = new GaugeSystem(gaugeReading(world), GAUGE_BALANCE);
  return [
    climate,
    daylight,
    economy(world, inputs.rules),
    // The split at the headcount the rules left, before the work reads it (MS-01b).
    new CrewSystem(),
    shift,
    // The squads that are over end, and the trails fade, before the work reads them.
    ...freeAntSystems(world.species, outdoorShelter()),
    // The hunts before the work: an ant lost in one frees its slot in the same tick (MS-09); so
    // does one the spider catches (MS-11).
    inputs.prey.hunting,
    inputs.prey.spider,
    new SunChamberWorks(work.dig),
    ...work.systems,
    garden,
    // The insects come before the aphids they eat, and walk off after (MS-08).
    inputs.prey.arrivals,
    herds,
    inputs.prey.system,
    sightSystem(world, work),
    // The stamps last (M2-07): they see what the step has done.
    new MilestoneSystem(STAMP_BOOK),
    // The observations (M2-07b) and the missions (MS-22a) are dealt from what the step left.
    new ObservationSystem(inputs.dealer),
    inputs.missions.system,
    chronicle,
    gauges,
  ];
}

/** What keeps the guards in: what keeps everyone in. */
function outdoorShelter(): Shelter {
  return new Shelter(WEATHER_BALANCE.shelter, new DirectiveLens(NOTES_BALANCE.shift));
}

/** The time of day, set for the first step. */
function daySystem(world: RestoredWorld, calendar: Calendar, state: SimState): DaySystem {
  const daylight = new DaySystem(calendar, DAY_BALANCE, world.species, NEEDS_BALANCE.fullBioDays);
  daylight.settle(state);
  return daylight;
}

/** The rules of the colony's ledger, in their order (docs/ARCHITECTURE.md "Szabályok"). */
function economy(
  world: RestoredWorld,
  [laying, development]: readonly [QueenLaying, BroodDevelopment],
): RuleSystem {
  return new RuleSystem(
    [
      new Metabolism(['sugar', 'protein']),
      new Hydration({
        ...WATER_BALANCE,
        chambers: MOISTURE_BALANCE.chambers,
        fullBioDays: NEEDS_BALANCE.fullBioDays,
      }),
      // What the colony went without (M2-03): the young are eaten, then the oldest die.
      new Privation(MORTALITY_BALANCE),
      // After the colony has eaten: what is left above a full meter spoils (M1-10).
      new Spoilage({ ...WASTE_BALANCE.spoilage, fullBioDays: NEEDS_BALANCE.fullBioDays }),
      // The upgrade under way takes its material from what is left above the colony's need,
      // and the queen her extra ration (M2-08).
      new ProjectWork(surplusLedger(world)),
      // The young (M2-01): the queen lays, then the brood grows on what is left. Where each
      // stage belongs is chosen first (M2-02); the nurses carry the young there.
      new BroodSiting(
        BROOD_BALANCE.siting,
        liveBroodZones(world.nestZones),
        new SunChamber(world.zones),
      ),
      laying,
      development,
      // Old age, and what becomes of the dead (M2-03).
      new Aging(world.state.config.seed, MORTALITY_BALANCE),
      new CorpseDecay(MORTALITY_BALANCE),
    ],
    world.species,
    world.difficulty,
    world.moistureRules,
    // The resting reserve eats less (M2-07g): counted from the split the colony works to.
    new ReserveCount(new DirectiveLens(NOTES_BALANCE.shift), new WorkShares(LABOR_BALANCE.crew)),
  );
}

function commandHandlers(
  materials: SoilMaterialTable,
  spawner: FoodSpawner,
  occasions: NoteOccasions,
  own: ReturnType<typeof observationCommandHandlers> &
    ReturnType<typeof freeAntCommands> &
    PreyParts['commands'] &
    MissionParts['commands'],
  dig: { readonly soil: SoilDrop; readonly architect: NestArchitect },
): CommandProcessor {
  return new CommandProcessor({
    ...TIME_COMMAND_HANDLERS,
    ...soilCommandHandlers(materials),
    ...COLONY_COMMAND_HANDLERS,
    ...JOURNAL_COMMAND_HANDLERS,
    ...PROGRESS_COMMAND_HANDLERS,
    ...own,
    ...SIGHT_COMMAND_HANDLERS,
    ...foodCommandHandlers(spawner, FOOD_BALANCE.slotMs),
    ...WEATHER_COMMAND_HANDLERS,
    ...DAY_COMMAND_HANDLERS,
    ...WORK_SHARE_COMMAND_HANDLERS,
    ...noteCommandHandlers(occasions, NOTES_BALANCE.shift.maxMs, NOTES_BALANCE.alarmMs),
    ...digCommandHandlers(LABOR_BALANCE.dig.marks, dig.soil, dig.architect),
    ...markCommandHandlers(DIRECTIVES_BALANCE.marks, {
      halfMm: GARDEN_PATCH.sizeMm / 2,
      entrance: GARDEN_PATCH.entrance,
    }),
  });
}

/** The group of stamp `id`, for its chronicle line's filter. */
function stampGroup(id: string): StampGroup {
  for (const stamp of STAMP_BOOK) if (stamp.id === id) return stamp.group;
  return 'brood';
}
