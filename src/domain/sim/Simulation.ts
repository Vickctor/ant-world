import type { Moisture } from '../climate/Moisture';
import type { Weather } from '../climate/Weather';
import type { Colony } from '../colony/Colony';
import type { EventSink } from '../core/DomainEvent';
import { StateHasher } from '../core/StateHasher';
import { type EpochMs, simMs } from '../core/units';
import type { WorkShares } from '../labor/WorkShares';
import type { DayCycle } from '../time/DayCycle';
import type { GameClockView } from '../time/GameClock';
import type { TimeView } from '../time/TimeController';
import type { AphidColonies } from '../world/AphidColony';
import type { MarkRegistry } from '../world/MarkRegistry';
import type { SurfaceFood } from '../world/SurfaceFood';
import type { Command } from './Command';
import type { CommandProcessor } from './CommandProcessor';
import type { GameConfig } from './GameConfig';
import type { SaveGame } from './SaveGame';
import type { SimState } from './SimState';
import type { SystemScheduler } from './SystemScheduler';
import { serialize } from './serialize';

export interface SimulationParts {
  readonly state: SimState;
  readonly scheduler: SystemScheduler;
  readonly commands: CommandProcessor;
  /** Receives the model's events: the live event bus, or a journal during catch-up. */
  readonly events: EventSink;
}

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

  constructor(parts: SimulationParts) {
    this.#state = parts.state;
    this.#scheduler = parts.scheduler;
    this.#commands = parts.commands;
    this.#events = parts.events;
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

  /** The player's marks on the garden, for queries (M1-08). */
  get marks(): MarkRegistry | null {
    return this.#state.marks;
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
   * `wallMs` is the wall-clock time this step stands for (day/night, absence).
   */
  step(wallMs: EpochMs): void {
    const state = this.#state;
    this.#commands.applyQueued(state, this.#events);
    state.clock.advance(
      simMs(this.#scheduler.baseStepMs),
      state.time.bioScale,
      wallMs,
      state.time.worldScale,
    );
    this.#scheduler.run(state, this.#events);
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
      .add(this.#scheduler);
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
    if (state.marks) {
      hasher.add(state.marks);
    }
    if (state.weather) {
      hasher.add(state.weather);
    }
    if (state.moisture) {
      hasher.add(state.moisture);
    }
    if (state.day) {
      hasher.add(state.day);
    }
    return hasher.digest();
  }
}
