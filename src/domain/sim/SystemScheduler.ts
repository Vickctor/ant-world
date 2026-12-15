import type { EventSink } from '../core/DomainEvent';
import type { Hashable, StateHasher } from '../core/StateHasher';
import { bioMs, simMs } from '../core/units';
import type { SimState } from './SimState';
import type { SimSystem, SystemContext } from './SimSystem';

type MutableContext = { -readonly [K in keyof SystemContext]: SystemContext[K] };

/**
 * What runs in place of a system during a catch-up step (M2-05, ADR-0037), by system id: another
 * system (the time-away labour for the walking ants), or null for nothing. A system without a
 * stand-in runs itself.
 */
export type AwayStandIns = Readonly<Record<string, SimSystem | null>>;

/** When a system last ran, in motion and biological time; part of the save. */
export interface SystemTiming {
  readonly simMs: number;
  readonly bioMs: number;
}

/**
 * Runs each system at its own period, in registration order. A system with period P runs
 * on every tick that is a multiple of P / baseStep, and receives the motion and biological
 * time elapsed since its previous run.
 */
export class SystemScheduler implements Hashable {
  readonly baseStepMs: number;
  readonly #systems: readonly SimSystem[];
  readonly #strides: Uint32Array;
  readonly #lastSimMs: Float64Array;
  readonly #lastBioMs: Float64Array;
  #context: MutableContext | null = null;

  constructor(systems: readonly SimSystem[], baseStepMs: number) {
    if (!Number.isInteger(baseStepMs) || baseStepMs <= 0) {
      throw new RangeError(`Base step must be a positive integer, got ${baseStepMs}`);
    }
    const ids = new Set<string>();
    for (const system of systems) {
      if (ids.has(system.id)) {
        throw new Error(`Duplicate system id: ${system.id}`);
      }
      ids.add(system.id);
      const stride = system.periodMs / baseStepMs;
      if (!Number.isInteger(stride) || stride < 1) {
        throw new RangeError(
          `System ${system.id}: period ${system.periodMs} ms is not a positive multiple of the ${baseStepMs} ms base step`,
        );
      }
    }
    this.baseStepMs = baseStepMs;
    this.#systems = [...systems];
    this.#strides = Uint32Array.from(systems, (system) => system.periodMs / baseStepMs);
    this.#lastSimMs = new Float64Array(systems.length);
    this.#lastBioMs = new Float64Array(systems.length);
  }

  /** Runs every system that is due at the clock's current tick. */
  run(state: SimState, events: EventSink): void {
    const clock = state.clock;
    const tick = clock.tick;
    const now = clock.simMs;
    const nowBio = clock.bioMs;
    const context = this.#contextFor(state, events);
    context.tick = tick;
    context.simMs = now;
    context.bioMs = nowBio;
    context.wallMs = clock.wallMs;

    for (let i = 0; i < this.#systems.length; i++) {
      const system = this.#systems[i];
      const stride = this.#strides[i];
      if (system === undefined || stride === undefined || tick % stride !== 0) {
        continue;
      }
      context.dtSim = simMs(now - (this.#lastSimMs[i] ?? 0));
      context.dtBio = bioMs(nowBio - (this.#lastBioMs[i] ?? 0));
      system.update(context);
      this.#lastSimMs[i] = now;
      this.#lastBioMs[i] = nowBio;
    }
  }

  /**
   * One catch-up step (M2-05, ADR-0037): every system runs once, in its order, with the time
   * since its last run, or its stand-in does, or (null) nothing; either way it counts as run
   * now, so live play goes on from here with an ordinary step.
   */
  runAway(state: SimState, events: EventSink, standIns: AwayStandIns): void {
    const clock = state.clock;
    const now = clock.simMs;
    const nowBio = clock.bioMs;
    const context = this.#contextFor(state, events);
    context.tick = clock.tick;
    context.simMs = now;
    context.bioMs = nowBio;
    context.wallMs = clock.wallMs;
    for (let i = 0; i < this.#systems.length; i++) {
      const system = this.#systems[i];
      if (system === undefined) continue;
      const standIn = standIns[system.id];
      const runner = standIn === undefined ? system : standIn;
      if (runner) {
        context.dtSim = simMs(now - (this.#lastSimMs[i] ?? 0));
        context.dtBio = bioMs(nowBio - (this.#lastBioMs[i] ?? 0));
        runner.update(context);
      }
      this.#lastSimMs[i] = now;
      this.#lastBioMs[i] = nowBio;
    }
  }

  /** Every system's last run, by system id. */
  timings(): Record<string, SystemTiming> {
    const result: Record<string, SystemTiming> = {};
    for (let i = 0; i < this.#systems.length; i++) {
      const system = this.#systems[i];
      if (system) {
        result[system.id] = { simMs: this.#lastSimMs[i] ?? 0, bioMs: this.#lastBioMs[i] ?? 0 };
      }
    }
    return result;
  }

  /**
   * Restores the last runs from a save. A system the save does not know (added since) starts
   * at `now`, the loaded clock, so its first run does not take in the game's whole past; a
   * saved id no system has any more (removed since) is ignored.
   */
  restoreTimings(
    timings: Readonly<Record<string, SystemTiming>>,
    now: SystemTiming = { simMs: 0, bioMs: 0 },
  ): void {
    for (let i = 0; i < this.#systems.length; i++) {
      const id = this.#systems[i]?.id;
      const timing = id === undefined ? undefined : timings[id];
      this.#lastSimMs[i] = timing?.simMs ?? now.simMs;
      this.#lastBioMs[i] = timing?.bioMs ?? now.bioMs;
    }
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.#systems.length);
    for (let i = 0; i < this.#systems.length; i++) {
      hasher
        .string(this.#systems[i]?.id ?? '')
        .float64(this.#lastSimMs[i] ?? 0)
        .float64(this.#lastBioMs[i] ?? 0);
    }
  }

  #contextFor(state: SimState, events: EventSink): MutableContext {
    if (this.#context === null) {
      this.#context = {
        state,
        events,
        tick: 0,
        simMs: simMs(0),
        bioMs: bioMs(0),
        wallMs: state.clock.wallMs,
        dtSim: simMs(0),
        dtBio: bioMs(0),
      };
    }
    this.#context.state = state;
    this.#context.events = events;
    return this.#context;
  }
}
