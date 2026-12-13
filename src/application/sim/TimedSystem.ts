import type { SimSystem, SystemContext } from '@domain/sim/SimSystem';
import { SampleWindow } from '../loop/SampleWindow';
import type { WallClock } from '../ports/WallClock';

/** Runs kept for the statistics: one minute of NPC ticks. */
const WINDOW = 600;

/**
 * Measures how long a system's runs take (the NPC tick's budget, docs/ARCHITECTURE.md
 * "Teljesítménykeret") without the model reading a clock: it wraps the system from outside.
 */
export class TimedSystem implements SimSystem {
  readonly id: string;
  readonly periodMs: number;
  readonly samples = new SampleWindow(WINDOW);
  readonly #inner: SimSystem;
  readonly #clock: WallClock;

  constructor(inner: SimSystem, clock: WallClock) {
    this.id = inner.id;
    this.periodMs = inner.periodMs;
    this.#inner = inner;
    this.#clock = clock;
  }

  update(context: SystemContext): void {
    const start = this.#clock.monotonicMs();
    this.#inner.update(context);
    this.samples.push(this.#clock.monotonicMs() - start);
  }
}
