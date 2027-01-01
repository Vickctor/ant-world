import { LocalSimulationPort } from '@application/LocalSimulationPort';
import { DiscardGapPolicy } from '@application/loop/DiscardGapPolicy';
import { FrameStats } from '@application/loop/FrameStats';
import { GameLoop } from '@application/loop/GameLoop';
import { TimeKeeper } from '@application/loop/TimeKeeper';
import type { FrameScheduler } from '@application/ports/FrameScheduler';
import type { WallClock } from '@application/ports/WallClock';
import { SnapshotBuffer } from '@application/SnapshotBuffer';
import { TimedSystem } from '@application/sim/TimedSystem';
import { DEFAULT_DIFFICULTY } from '@content/balance/difficulty';
import { NAVIGATION, WANDER } from '@content/balance/navigation';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { SOIL_MATERIALS } from '@content/soil/soilMaterials';
import { Locomotion } from '@domain/agents/Locomotion';
import { uniformWalkers, WanderSystem } from '@domain/agents/WanderSystem';
import { NO_AMBUSH_HANDLERS } from '@domain/ambush/ambushCommandHandlers';
import { NO_BIRD_HANDLERS } from '@domain/bird/birdCommandHandlers';
import { NO_WEATHER_HANDLERS } from '@domain/climate/weatherCommandHandlers';
import { COLONY_COMMAND_HANDLERS } from '@domain/colony/colonyCommandHandlers';
import { WINTER_COMMAND_HANDLERS } from '@domain/colony/winterCommandHandlers';
import { EventBus } from '@domain/core/EventBus';
import type { RngStreams } from '@domain/core/RngStreams';
import { rescueCommandHandlers } from '@domain/entrance/rescueCommandHandlers';
import { NO_FLIGHT_HANDLERS } from '@domain/flight/flightCommandHandlers';
import { NO_LEVELS } from '@domain/growth/growthCommandHandlers';
import { NO_GUARD_HANDLERS } from '@domain/guard/guardCommandHandlers';
import { Chronicle } from '@domain/journal/Chronicle';
import { JOURNAL_COMMAND_HANDLERS } from '@domain/journal/journalCommandHandlers';
import { WORK_SHARE_COMMAND_HANDLERS } from '@domain/labor/workShareCommandHandlers';
import { NO_LADYBIRD_HANDLERS } from '@domain/ladybird/ladybirdCommandHandlers';
import { NO_MISSION_HANDLERS } from '@domain/missions/missionCommandHandlers';
import { NavSpace } from '@domain/nav/NavSpace';
import { Pathfinder } from '@domain/nav/Pathfinder';
import { NO_DIG_HANDLERS } from '@domain/nest/digCommandHandlers';
import { NO_STORE_HANDLERS } from '@domain/nest/storeCommandHandlers';
import { NO_NOTE_HANDLERS } from '@domain/notes/noteCommandHandlers';
import { NO_PLAYER_HANDLERS } from '@domain/player/playerCommandHandlers';
import { NO_PREY_HANDLERS } from '@domain/prey/preyCommandHandlers';
import { NO_OBSERVATION_HANDLERS } from '@domain/progress/observationCommandHandlers';
import { PROGRESS_COMMAND_HANDLERS } from '@domain/progress/progressCommandHandlers';
import { NO_ROAM_HANDLERS } from '@domain/roam/roamCommandHandlers';
import { CommandProcessor } from '@domain/sim/CommandProcessor';
import type { GameConfig } from '@domain/sim/GameConfig';
import { Simulation } from '@domain/sim/Simulation';
import { SystemScheduler } from '@domain/sim/SystemScheduler';
import { BASE_STEP_MS } from '@domain/sim/timing';
import { buildNestGrid, depthToY } from '@domain/soil/NestBlueprint';
import { SoilMaterialTable } from '@domain/soil/SoilMaterial';
import { soilCommandHandlers } from '@domain/soil/soilCommandHandlers';
import type { VoxelGrid } from '@domain/soil/VoxelGrid';
import { NO_SQUAD_HANDLERS } from '@domain/squad/squadCommandHandlers';
import { NO_STORY_HANDLERS } from '@domain/story/storyCommandHandlers';
import { NO_DAY_HANDLERS } from '@domain/time/dayCommandHandlers';
import { GameClock } from '@domain/time/GameClock';
import { TimeController } from '@domain/time/TimeController';
import { TIME_COMMAND_HANDLERS } from '@domain/time/timeCommandHandlers';
import { NO_TRAIL_HANDLERS } from '@domain/trail/trailCommandHandlers';
import { NO_WEB_HANDLERS } from '@domain/web/webCommandHandlers';
import { WILD_COMMAND_HANDLERS } from '@domain/wilds/wildCommandHandlers';
import { NO_WORKS_HANDLERS } from '@domain/works/worksCommandHandlers';
import { NO_GARDEN_FOOD_HANDLERS } from '@domain/world/foodCommandHandlers';
import { GROUND_COMMAND_HANDLERS } from '@domain/world/groundCommandHandlers';
import { NO_GARDEN_MARK_HANDLERS } from '@domain/world/markCommandHandlers';
import { REGION_NEST, REGION_SURFACE } from '@domain/world/Region';
import { SurfaceNav } from '@domain/world/SurfaceNav';
import type { SurfaceTerrain } from '@domain/world/SurfaceTerrain';
import { SIGHT_COMMAND_HANDLERS } from '@domain/world/sightCommandHandlers';
import { DIRECTIVE_HANDLERS } from '../directiveSystems';
import { rescueDepth } from '../sealParts';
import type { GroundCircle } from './gardenProps';

/** The scene draws its own frames: the loop is stepped by hand from the host's frame. */
const MANUAL_FRAMES: FrameScheduler = { start: () => () => {} };

export interface SpikeWorldInput {
  readonly ants: number;
  /** Chance that an ant's next goal lies in the garden. */
  readonly outside: number;
  readonly ground: SurfaceTerrain;
  readonly entranceMm: readonly [number, number];
  readonly obstacles: readonly GroundCircle[];
  readonly seed: number;
  readonly rng: RngStreams;
  readonly clock: WallClock;
}

/**
 * The measurement scene's model (M0-08): the real nest slice, both navigation graphs joined
 * at the entrance, wandering ants and the game loop that steps them. The same pieces the
 * game will wire in its container (M1-02).
 */
export class SpikeWorld {
  readonly materials = new SoilMaterialTable(SOIL_MATERIALS);
  readonly grid: VoxelGrid;
  readonly nest: NavSpace;
  readonly surface: SurfaceNav;
  readonly pathfinder: Pathfinder;
  readonly wander: WanderSystem;
  readonly npc: TimedSystem;
  readonly snapshots: SnapshotBuffer;
  readonly port: LocalSimulationPort;
  readonly loop: GameLoop;
  readonly frames = new FrameStats();
  readonly entranceCells: { readonly surface: number; readonly nest: number };

  constructor(input: SpikeWorldInput) {
    this.grid = buildNestGrid(NEST_SLICE, this.materials);
    this.nest = new NavSpace(this.grid);
    this.surface = new SurfaceNav(
      input.ground,
      NAVIGATION.surfaceCellMm,
      input.obstacles,
      NAVIGATION.antClearanceMm,
    );
    this.entranceCells = this.#entrance(input.entranceMm);
    this.pathfinder = new Pathfinder(
      [this.surface, this.nest],
      [
        {
          a: { region: REGION_SURFACE, cell: this.entranceCells.surface },
          b: { region: REGION_NEST, cell: this.entranceCells.nest },
        },
      ],
      NAVIGATION.fieldsPerRegion,
    );
    this.snapshots = new SnapshotBuffer(input.ants);
    this.wander = this.#wanderers(input);
    this.npc = new TimedSystem(this.wander, input.clock);
    this.port = this.#simulation(input);
    this.loop = new GameLoop({
      driver: this.port,
      timeKeeper: new TimeKeeper(input.clock),
      frames: MANUAL_FRAMES,
      clock: input.clock,
      gaps: new DiscardGapPolicy(),
      stats: this.frames,
      onFatal: (error) => console.error('Hangyavilág: the simulation stopped', error),
      onHandlerError: (error) => console.error('Hangyavilág: an event handler failed', error),
    });
  }

  /** The two cells the graphs are joined at: the garden's and the nest's side of the entrance. */
  #entrance([ex, ez]: readonly [number, number]): { surface: number; nest: number } {
    const surface = this.surface.nearestWalkable(ex, ez, 3);
    const nest = this.nest.nearestWalkable(
      NEST_SLICE.entranceXVoxel,
      this.grid.sy - 1,
      this.grid.sz - 1,
      2,
    );
    if (surface < 0 || nest < 0) {
      throw new Error('The nest entrance has no walkable cell');
    }
    return { surface, nest };
  }

  /** The wandering ants, between the garden's spots and the chambers' floors. */
  #wanderers(input: SpikeWorldInput): WanderSystem {
    return new WanderSystem(
      new Locomotion(input.ants, [this.surface, this.nest]),
      this.pathfinder,
      this.nest,
      [
        {
          goals: { surface: this.#surfaceGoals(input.rng), nest: this.#nestGoals() },
          outsideShare: input.outside,
          speedMmPerS: WANDER.speedMmPerS,
          pauseMs: WANDER.pauseMs,
          start: 'anywhere',
        },
      ],
      uniformWalkers(input.ants),
      NAVIGATION.lookaheadCells,
      input.rng.stream('wander'),
      this.snapshots,
    );
  }

  /** The simulation that steps the ants, behind the port the views see. */
  #simulation(input: SpikeWorldInput): LocalSimulationPort {
    const events = new EventBus();
    const simulation = new Simulation({
      state: {
        config: spikeConfig(input.seed),
        clock: new GameClock(),
        time: new TimeController('established'),
        rng: input.rng,
        nest: this.grid,
        ...{ colony: null, food: null, aphids: null, labor: null, shares: null },
        ...{ temporary: null, squads: null, trails: null, prey: null, sight: null },
        sightings: null,
        ...{ marks: null, grounds: null },
        digging: null,
        mound: null,
        zones: null,
        ...{ weather: null, story: null, webs: null, wilds: null, birds: null, works: null },
        ...{ ambushes: null, ladybirds: null },
        moisture: null,
        ...{ day: null, season: null },
        chronicle: new Chronicle(),
        progress: null,
        ...{ observations: null, missions: null, year: null, flight: null },
      },
      scheduler: new SystemScheduler([this.npc], BASE_STEP_MS),
      commands: new CommandProcessor({
        ...TIME_COMMAND_HANDLERS,
        ...soilCommandHandlers(this.materials),
        ...{ ...COLONY_COMMAND_HANDLERS, ...WINTER_COMMAND_HANDLERS },
        ...JOURNAL_COMMAND_HANDLERS,
        ...NO_GARDEN_FOOD_HANDLERS,
        ...{ ...NO_WEATHER_HANDLERS, ...NO_STORY_HANDLERS },
        ...{ ...NO_WEB_HANDLERS, ...WILD_COMMAND_HANDLERS, ...NO_WORKS_HANDLERS },
        ...{ ...NO_DAY_HANDLERS, ...NO_BIRD_HANDLERS, ...NO_AMBUSH_HANDLERS },
        ...{ ...NO_LADYBIRD_HANDLERS, ...NO_ROAM_HANDLERS, ...NO_FLIGHT_HANDLERS },
        ...WORK_SHARE_COMMAND_HANDLERS,
        ...NO_GARDEN_MARK_HANDLERS,
        ...{ ...NO_SQUAD_HANDLERS, ...NO_TRAIL_HANDLERS, ...NO_GUARD_HANDLERS },
        ...{ ...NO_PREY_HANDLERS, ...NO_PLAYER_HANDLERS },
        ...{ ...SIGHT_COMMAND_HANDLERS, ...GROUND_COMMAND_HANDLERS, ...NO_LEVELS },
        ...NO_DIG_HANDLERS,
        ...NO_STORE_HANDLERS,
        ...NO_NOTE_HANDLERS,
        ...{ ...DIRECTIVE_HANDLERS, ...rescueCommandHandlers(rescueDepth()) },
        ...PROGRESS_COMMAND_HANDLERS,
        ...{ ...NO_OBSERVATION_HANDLERS, ...NO_MISSION_HANDLERS },
      }),
      events,
    });
    return new LocalSimulationPort(simulation, events, { snapshots: this.snapshots });
  }

  /** The chambers' floors: where nest ants go and rest. */
  #nestGoals(): number[] {
    const goals: number[] = [];
    for (const {
      centre: [cx, depth],
    } of NEST_SLICE.chambers) {
      const y = depthToY(NEST_SLICE, depth);
      for (let z = this.grid.sz - 1; z >= 0; z--) {
        const cell = this.nest.floorBelow(Math.round(cx), Math.round(y), z);
        if (cell >= 0) {
          goals.push(cell);
          break;
        }
      }
    }
    return goals;
  }

  /** Random free spots of the garden patch, away from its edge. */
  #surfaceGoals(rng: RngStreams): number[] {
    const random = rng.stream('wanderGoals');
    const half = this.surface.side * this.surface.cellMm * 0.42;
    const goals: number[] = [];
    for (let tries = 0; goals.length < WANDER.surfaceGoals && tries < 1_000; tries++) {
      const cell = this.surface.nearestWalkable(
        (random.float() * 2 - 1) * half,
        (random.float() * 2 - 1) * half,
        2,
      );
      if (cell >= 0 && !goals.includes(cell)) goals.push(cell);
    }
    return goals;
  }
}

/** The measurement scene's game: a ready dug nest, on the clock's own calendar. */
function spikeConfig(seed: number): GameConfig {
  return {
    ...{ seed, difficulty: DEFAULT_DIFFICULTY, colonyName: '', nest: 'ready' },
    calendar: { mode: 'real', originMs: 0 },
  };
}
