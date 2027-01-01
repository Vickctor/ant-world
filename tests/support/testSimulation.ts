import { rescueDepth } from '@app/sealParts';
import { NO_AMBUSH_HANDLERS } from '@domain/ambush/ambushCommandHandlers';
import { NO_BIRD_HANDLERS } from '@domain/bird/birdCommandHandlers';
import { WEATHER_COMMAND_HANDLERS } from '@domain/climate/weatherCommandHandlers';
import { COLONY_COMMAND_HANDLERS } from '@domain/colony/colonyCommandHandlers';
import { WINTER_COMMAND_HANDLERS } from '@domain/colony/winterCommandHandlers';
import { COLONY_RULE_HANDLERS } from '@domain/colonyRules/colonyRuleCommandHandlers';
import type { DomainEvent, EventSink } from '@domain/core/DomainEvent';
import { RngStreams } from '@domain/core/RngStreams';
import { SeededRng } from '@domain/core/SeededRng';
import { type EpochMs, epochMs } from '@domain/core/units';
import { rescueCommandHandlers } from '@domain/entrance/rescueCommandHandlers';
import { SEAL_HANDLERS } from '@domain/entrance/sealCommandHandlers';
import { NO_FLIGHT_HANDLERS } from '@domain/flight/flightCommandHandlers';
import { NO_LEVELS } from '@domain/growth/growthCommandHandlers';
import { NO_GUARD_HANDLERS } from '@domain/guard/guardCommandHandlers';
import { Chronicle } from '@domain/journal/Chronicle';
import { JOURNAL_COMMAND_HANDLERS } from '@domain/journal/journalCommandHandlers';
import { WORK_SHARE_COMMAND_HANDLERS } from '@domain/labor/workShareCommandHandlers';
import { NO_LADYBIRD_HANDLERS } from '@domain/ladybird/ladybirdCommandHandlers';
import { NO_MISSION_HANDLERS } from '@domain/missions/missionCommandHandlers';
import { NO_DIG_HANDLERS } from '@domain/nest/digCommandHandlers';
import { NO_STORE_HANDLERS } from '@domain/nest/storeCommandHandlers';
import { NO_NOTE_HANDLERS } from '@domain/notes/noteCommandHandlers';
import { NO_PLAYER_HANDLERS } from '@domain/player/playerCommandHandlers';
import { NO_PREY_HANDLERS } from '@domain/prey/preyCommandHandlers';
import { NO_OBSERVATION_HANDLERS } from '@domain/progress/observationCommandHandlers';
import { PROGRESS_COMMAND_HANDLERS } from '@domain/progress/progressCommandHandlers';
import { NO_ROAM_HANDLERS } from '@domain/roam/roamCommandHandlers';
import { CommandProcessor } from '@domain/sim/CommandProcessor';
import type { SimState } from '@domain/sim/SimState';
import type { SimSystem } from '@domain/sim/SimSystem';
import { Simulation } from '@domain/sim/Simulation';
import { SystemScheduler } from '@domain/sim/SystemScheduler';
import { BASE_STEP_MS } from '@domain/sim/timing';
import { soilCommandHandlers } from '@domain/soil/soilCommandHandlers';
import { NO_SQUAD_HANDLERS } from '@domain/squad/squadCommandHandlers';
import { NO_STORY_HANDLERS } from '@domain/story/storyCommandHandlers';
import { DAY_COMMAND_HANDLERS } from '@domain/time/dayCommandHandlers';
import { GameClock } from '@domain/time/GameClock';
import type { GamePhase } from '@domain/time/GamePhase';
import { TimeController } from '@domain/time/TimeController';
import { TIME_COMMAND_HANDLERS } from '@domain/time/timeCommandHandlers';
import { NO_TRAIL_HANDLERS } from '@domain/trail/trailCommandHandlers';
import { NO_WEB_HANDLERS } from '@domain/web/webCommandHandlers';
import { WILD_COMMAND_HANDLERS } from '@domain/wilds/wildCommandHandlers';
import { NO_WORKS_HANDLERS } from '@domain/works/worksCommandHandlers';
import { NO_GARDEN_FOOD_HANDLERS } from '@domain/world/foodCommandHandlers';
import { GROUND_COMMAND_HANDLERS } from '@domain/world/groundCommandHandlers';
import { NO_GARDEN_MARK_HANDLERS } from '@domain/world/markCommandHandlers';
import { SIGHT_COMMAND_HANDLERS } from '@domain/world/sightCommandHandlers';
import { MATERIALS } from './soilFixtures';

/** An event sink that keeps everything, for assertions. */
export class RecordingSink implements EventSink {
  readonly events: DomainEvent[] = [];

  emit(event: DomainEvent): void {
    this.events.push(event);
  }
}

export function createState(seed = 1, phase: GamePhase = 'established'): SimState {
  return {
    config: {
      seed,
      difficulty: 'normal',
      colonyName: '',
      nest: 'ready',
      calendar: { mode: 'real', originMs: 0 },
    },
    clock: new GameClock(),
    time: new TimeController(phase),
    rng: new RngStreams(new SeededRng(seed)),
    nest: null,
    colony: null,
    food: null,
    aphids: null,
    labor: null,
    shares: null,
    temporary: null,
    squads: null,
    trails: null,
    prey: null,
    sight: null,
    marks: null,
    grounds: null,
    digging: null,
    mound: null,
    zones: null,
    weather: null,
    story: null,
    webs: null,
    wilds: null,
    birds: null,
    ambushes: null,
    ladybirds: null,
    works: null,
    moisture: null,
    day: null,
    season: null,
    chronicle: new Chronicle(),
    progress: null,
    observations: null,
    sightings: null,
    missions: null,
    year: null,
    flight: null,
  };
}

export interface TestSimulation {
  simulation: Simulation;
  state: SimState;
  sink: RecordingSink;
}

/** Wires a headless simulation the way the GameContainer will (M0-04). */
export function createTestSimulation(
  options: { seed?: number; phase?: GamePhase; systems?: readonly SimSystem[] } = {},
): TestSimulation {
  const state = createState(options.seed ?? 1, options.phase ?? 'established');
  const sink = new RecordingSink();
  const simulation = new Simulation({
    state,
    scheduler: new SystemScheduler(options.systems ?? [], BASE_STEP_MS),
    commands: new CommandProcessor(testCommandHandlers()),
    events: sink,
  });
  return { simulation, state, sink };
}

/** Wall timestamp of a step, for a session that started at `start` and plays live. */
export function wallAt(tick: number, start = 1_800_000_000_000): EpochMs {
  return epochMs(start + tick * BASE_STEP_MS);
}

/** Every command handler, as the GameContainer wires them. */
export function testCommandHandlers() {
  return {
    ...TIME_COMMAND_HANDLERS,
    ...soilCommandHandlers(MATERIALS),
    ...COLONY_COMMAND_HANDLERS,
    ...WINTER_COMMAND_HANDLERS,
    ...JOURNAL_COMMAND_HANDLERS,
    ...NO_GARDEN_FOOD_HANDLERS,
    ...WORK_SHARE_COMMAND_HANDLERS,
    ...NO_GARDEN_MARK_HANDLERS,
    ...NO_SQUAD_HANDLERS,
    ...NO_TRAIL_HANDLERS,
    ...NO_WORKS_HANDLERS,
    ...NO_GUARD_HANDLERS,
    ...NO_PLAYER_HANDLERS,
    ...NO_PREY_HANDLERS,
    ...{ ...NO_AMBUSH_HANDLERS, ...NO_LADYBIRD_HANDLERS, ...NO_ROAM_HANDLERS },
    ...{ ...SIGHT_COMMAND_HANDLERS, ...GROUND_COMMAND_HANDLERS, ...NO_LEVELS },
    ...NO_DIG_HANDLERS,
    ...NO_STORE_HANDLERS,
    ...WEATHER_COMMAND_HANDLERS,
    ...NO_STORY_HANDLERS,
    ...NO_WEB_HANDLERS,
    ...NO_FLIGHT_HANDLERS,
    ...NO_BIRD_HANDLERS,
    ...WILD_COMMAND_HANDLERS,
    ...DAY_COMMAND_HANDLERS,
    ...NO_NOTE_HANDLERS,
    ...SEAL_HANDLERS,
    ...COLONY_RULE_HANDLERS,
    ...rescueCommandHandlers(rescueDepth()),
    ...PROGRESS_COMMAND_HANDLERS,
    ...NO_OBSERVATION_HANDLERS,
    ...NO_MISSION_HANDLERS,
  };
}
