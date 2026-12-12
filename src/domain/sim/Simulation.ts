import type { EventSink } from '../core/DomainEvent';
import { StateHasher } from '../core/StateHasher';
import { type EpochMs, simMs } from '../core/units';
import type { GameClockView } from '../time/GameClock';
import type { TimeView } from '../time/TimeController';
import type { Command } from './Command';
import type { CommandProcessor } from './CommandProcessor';
import type { SimState } from './SimState';
import type { SystemScheduler } from './SystemScheduler';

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
    state.clock.advance(simMs(this.#scheduler.baseStepMs), state.time.bioScale, wallMs);
    this.#scheduler.run(state, this.#events);
  }

  /** Fingerprint of the whole model state; equal runs give equal hashes. */
  stateHash(): number {
    const state = this.#state;
    return new StateHasher()
      .add(state.clock)
      .add(state.time)
      .add(state.rng)
      .add(this.#scheduler)
      .digest();
  }
}
