import type { Moisture } from '../climate/Moisture';
import type { Weather } from '../climate/Weather';
import type { Colony } from '../colony/Colony';
import type { EventSink, EventTap } from '../core/DomainEvent';
import { StateHasher } from '../core/StateHasher';
import { type EpochMs, simMs } from '../core/units';
import type { AbsenceRecord } from '../journal/AbsenceRecord';
import type { Chronicle } from '../journal/Chronicle';
import type { WorkShares } from '../labor/WorkShares';
import type { MissionLog } from '../missions/MissionLog';
import type { TemporaryDirectives } from '../notes/TemporaryDirectives';
import type { PreyHerd } from '../prey/PreyHerd';
import type { MilestoneTracker } from '../progress/MilestoneTracker';
import type { ObservationLog } from '../progress/ObservationLog';
import type { Squads } from '../squad/Squads';
import type { Story } from '../story/Story';
import type { DayCycle } from '../time/DayCycle';
import type { GameClockView } from '../time/GameClock';
import type { SeasonClock } from '../time/SeasonClock';
import type { TimeView } from '../time/TimeController';
import type { Trails } from '../trail/Trails';
import type { WebWatch } from '../web/WebWatch';
import type { Wilds } from '../wilds/Wilds';
import type { AphidColonies } from '../world/AphidColony';
import type { GardenSight } from '../world/GardenSight';
import type { MarkRegistry } from '../world/MarkRegistry';
import type { NestZones } from '../world/NestZones';
import type { SurfaceFood } from '../world/SurfaceFood';
import type { YearBook } from '../year/YearBook';
import type { Command } from './Command';
import type { CommandProcessor } from './CommandProcessor';
import type { GameConfig } from './GameConfig';
import type { SaveGame } from './SaveGame';
import type { SimState } from './SimState';
import type { AwayStandIns, SystemScheduler } from './SystemScheduler';
import { serialize } from './serialize';

export interface SimulationParts {
  readonly state: SimState;
  readonly scheduler: SystemScheduler;
  readonly commands: CommandProcessor;
  /** Receives the model's events: the live event bus, or a journal during catch-up. */
  readonly events: EventSink;
  /**
   * What runs in place of a system during a catch-up (M2-05): the time-away labour instead of
   * the walking ants. Without it, every system runs itself.
   */
  readonly away?: AwayStandIns;
  /**
   * Reads the events on their way: writes the chronicle (M2-07c) and counts for the missions
   * (MS-22a); without it, neither.
   */
  readonly recorder?: EventTap;
}

/** While the colony rests (M2-05): only the garden goes on; the colony's systems stand still. */
const RESTING: AwayStandIns = { economy: null, npc: null, labor: null, sight: null };

/**
 * The headless game model. It is stepped from outside (the GameLoop live, a catch-up run
 * after an absence, or a test) and never reads a clock or a random source of its own:
 * the same seed, wall timestamps and commands always give the same state.
 */
export class Simulation {
  readonly #state: SimState;
  readonly #scheduler: SystemScheduler;
  readonly #commands: CommandProcessor;
  readonly #events: EventSink;
  readonly #away: AwayStandIns;
  readonly #recorder: EventTap | null;

  constructor(parts: SimulationParts) {
    this.#state = parts.state;
    this.#scheduler = parts.scheduler;
    this.#commands = parts.commands;
    this.#events = parts.events;
    this.#away = parts.away ?? {};
    this.#recorder = parts.recorder ?? null;
  }

  /** Where a step's events go: through the chronicle's recorder, if there is one. */
  #sink(inner: EventSink): EventSink {
    return this.#recorder ? this.#recorder.through(this.#state, inner) : inner;
  }

  get clock(): GameClockView {
    return this.#state.clock;
  }

  get time(): TimeView {
    return this.#state.time;
  }

  /** The garden's food, for queries. */
  get food(): SurfaceFood | null {
    return this.#state.food;
  }

  /** The aphids on the garden's plants, for queries (M1-07). */
  get aphids(): AphidColonies | null {
    return this.#state.aphids;
  }

  /** The player's split of the outside work, for queries (M1-08). */
  get shares(): WorkShares | null {
    return this.#state.shares;
  }

  /** The colony's stamps, for queries (M2-07). */
  get progress(): MilestoneTracker | null {
    return this.#state.progress;
  }

  /** The short missions, for queries (MS-22a). */
  get missions(): MissionLog | null {
    return this.#state.missions;
  }

  /** The field journal's observations, for queries (M2-07b). */
  get year(): YearBook | null {
    return this.#state.year;
  }

  get observations(): ObservationLog | null {
    return this.#state.observations;
  }

  /** A decision note's shift, for queries (M2-06b). */
  get temporary(): TemporaryDirectives | null {
    return this.#state.temporary;
  }

  /** The player's squads, for queries (MS-05b). */
  get squads(): Squads | null {
    return this.#state.squads;
  }

  /** The player's pheromone trails, for queries (MS-06). */
  get trails(): Trails | null {
    return this.#state.trails;
  }

  /** The garden's living insects, for queries (MS-08). */
  get prey(): PreyHerd | null {
    return this.#state.prey;
  }

  /** The player's marks on the garden, for queries (M1-08). */
  get marks(): MarkRegistry | null {
    return this.#state.marks;
  }

  /** The forest's storyteller, for queries (M5-03b). */
  get story(): Story | null {
    return this.#state.story;
  }

  /** The web spider, for queries (M7-06). */
  get webs(): WebWatch | null {
    return this.#state.webs;
  }

  /** The forest's special areas, for queries (M7-07). */
  get grounds(): SimState['grounds'] {
    return this.#state.grounds;
  }

  get wilds(): Wilds | null {
    return this.#state.wilds;
  }

  /** The garden's weather, for queries (M1-09). */
  get weather(): Weather | null {
    return this.#state.weather;
  }

  /** The soil's moisture, for queries (M1-09). */
  get moisture(): Moisture | null {
    return this.#state.moisture;
  }

  /** The garden's time of day, for queries (M1-12). */
  get day(): DayCycle | null {
    return this.#state.day;
  }

  /** The game's year (M4-01), for queries. */
  get season(): SeasonClock | null {
    return this.#state.season;
  }

  /** What the colony has seen of the garden (MS-04), for queries. */
  get sight(): GardenSight | null {
    return this.#state.sight;
  }

  /** The nest's chambers with a purpose (M3-02), for queries. */
  get zones(): NestZones | null {
    return this.#state.zones;
  }

  /** What the game was started with, for queries (M2-03). */
  get config(): GameConfig {
    return this.#state.config;
  }

  /** The colony, for queries; change it only through commands. */
  get colony(): Colony | null {
    return this.#state.colony;
  }

  /** Motion time advanced by one `step`. */
  get stepMs(): number {
    return this.#scheduler.baseStepMs;
  }

  /** Queues a command; it takes effect at the start of the next step. */
  enqueue(command: Command): void {
    this.#commands.enqueue(command);
  }

  /**
   * One base step: apply the queued commands, advance the clock, run the due systems.
   * `wallMs` is the wall-clock time this step stands for (absence); `aheadMs`: how much
   * further the garden's clock runs in it, when the game is played faster (MS-01).
   */
  step(wallMs: EpochMs, aheadMs = 0): void {
    const state = this.#state;
    const events = this.#sink(this.#events);
    this.#commands.applyQueued(state, events);
    state.clock.advance(
      simMs(this.#scheduler.baseStepMs),
      state.time.bioScale,
      wallMs,
      state.time.worldScale,
      aheadMs,
    );
    this.#scheduler.run(state, events);
  }

  /**
   * The player paused the game (MS-01): the queued commands take effect as they would at the
   * next step, and the wall time goes on to `wallMs` while the garden's clock stands.
   */
  hold(wallMs: EpochMs): void {
    this.#commands.applyQueued(this.#state, this.#sink(this.#events));
    this.#state.clock.hold(wallMs);
  }

  /**
   * One catch-up step after an absence (M2-05, ADR-0037): `dtMs` of time at once, ending at
   * `wallMs`. Every system runs once with all of it, the walking ants' stand-in does their
   * work; the events go to `events` (the away journal), not to the live bus.
   */
  stepAway(wallMs: EpochMs, dtMs: number, away: EventSink): void {
    const state = this.#state;
    const events = this.#sink(away);
    this.#commands.applyQueued(state, events);
    state.clock.advance(simMs(dtMs), state.time.bioScale, wallMs, state.time.worldScale);
    this.#scheduler.runAway(state, events, this.#away);
  }

  /**
   * The part of an absence beyond the mode's cap (M2-05): the colony rests while the garden's
   * time goes on to `wallMs` (its weather, food and aphids follow it).
   */
  rest(wallMs: EpochMs, away: EventSink): void {
    const state = this.#state;
    const events = this.#sink(away);
    state.clock.rest(wallMs, state.time.worldScale);
    this.#scheduler.runAway(state, events, RESTING);
  }

  /**
   * A long absence has been caught up (M2-06): its summary, made from the steps' events, is
   * kept until the next one. Call it between steps.
   */
  recordAbsence(record: AbsenceRecord): void {
    this.#state.chronicle.recordAbsence(record);
  }

  /** The colony's story and days (M2-07c), for queries. */
  get chronicle(): Chronicle {
    return this.#state.chronicle;
  }

  /** The latest absence's summary, if one was kept. */
  get lastAbsence(): AbsenceRecord | null {
    return this.#state.chronicle.lastAbsence;
  }

  /**
   * The whole model as a save. Call it between steps; the result shares nothing with the model.
   * `pendingMs`: the time the loop has credited but not stepped yet, less than a step.
   */
  save(pendingMs = 0): SaveGame {
    return serialize(this.#state, this.#scheduler, pendingMs);
  }

  /** Fingerprint of the whole model state; equal runs give equal hashes. */
  stateHash(): number {
    const state = this.#state;
    const hasher = new StateHasher()
      .uint32(state.config.seed)
      .string(state.config.difficulty)
      .string(state.config.colonyName)
      .add(state.clock)
      .add(state.time)
      .add(state.rng)
      .add(this.#scheduler)
      .add(state.chronicle);
    if (state.nest) {
      hasher.add(state.nest);
    }
    if (state.colony) {
      hasher.add(state.colony);
    }
    if (state.food) {
      hasher.add(state.food);
    }
    if (state.aphids) {
      hasher.add(state.aphids);
    }
    if (state.labor) {
      hasher.add(state.labor);
    }
    if (state.shares) {
      hasher.add(state.shares);
    }
    // Only a running shift: a game where no note was answered hashes as before (M2-06b).
    if (state.temporary?.hashed) {
      hasher.add(state.temporary);
    }
    // Only an entrance that is not as a new game's: one never sealed hashes as before (MS-07).
    if (state.temporary?.seal.stirred) {
      hasher.add(state.temporary.seal);
    }
    // Only a rescue under way (MS-07b).
    if (state.temporary?.rescue) {
      hasher.add(state.temporary.rescue);
    }
    if (state.marks) {
      hasher.add(state.marks);
    }
    hashOrders(hasher, state);
    hashPrey(hasher, state);
    hashDigging(hasher, state);
    hashSeason(hasher, state);
    hashSky(hasher, state);
    if (state.moisture) {
      hasher.add(state.moisture);
    }
    for (const part of [state.day, state.progress, state.observations, state.missions]) {
      if (part) hasher.add(part);
    }
    return hasher.digest();
  }
}

/** The weather; the storyteller, the web spider and the special areas once there is something. */
function hashSky(hasher: StateHasher, { weather, story, webs, wilds }: SimState): void {
  if (weather) hasher.add(weather);
  if (story && story.nextDay !== null) hasher.add(story);
  if (webs && (webs.nextDay !== null || webs.web)) hasher.add(webs);
  if (wilds?.known) hasher.add(wilds);
}

/** The debug panel's date shift (M4-01), only where there is one: a game without hashes as before. */
function hashSeason(hasher: StateHasher, { season, year }: SimState): void {
  if (year) hasher.add(year);
  if (season && season.shiftDays !== 0) hasher.add(season);
}

/** The squads and the trails, only where there are any: a game without hashes as before. */
function hashOrders(hasher: StateHasher, { squads, trails, grounds }: SimState): void {
  if (grounds) hasher.add(grounds);
  if (squads && squads.list.length + squads.resting > 0) hasher.add(squads);
  const guards = squads?.guards;
  if (guards && guards.posts.length + guards.called > 0) hasher.add(guards);
  if (trails && trails.list.length > 0) hasher.add(trails);
}

/**
 * The insects, once the garden has been looked at: older saves hash as before (MS-08); and what
 * the colony has seen of them and the garden (MS-04).
 */
function hashPrey(hasher: StateHasher, state: SimState): void {
  if (state.prey && state.prey.lastSlot !== null) hasher.add(state.prey);
  if (state.sight) hasher.add(state.sight);
}

/** The digging, the dug chambers and the mound, where the game has them (M3-01 … M3-02). */
function hashDigging(hasher: StateHasher, state: SimState): void {
  if (state.digging) hasher.add(state.digging);
  if (state.zones) hasher.add(state.zones);
  if (state.mound) hasher.add(state.mound);
}
