import type { EventSink } from '@domain/core/DomainEvent';
import { epochMs } from '@domain/core/units';
import type { WallClock } from '../ports/WallClock';
import type { AwayDriver } from './AwayDriver';
import type { CatchUpPlan } from './CatchUpPlan';

/**
 * One catch-up, worked off in slices (M2-05, ADR-0037), so the frames go on and its
 * progress can be shown. A short absence is replayed with live steps, their events going to
 * the live bus after every slice; a long one runs in long steps with its events going to
 * `events` (the away journal), and ends with the ants put back to work.
 */
export class CatchUpRun {
  readonly plan: CatchUpPlan;
  readonly #driver: AwayDriver;
  readonly #events: EventSink;
  readonly #clock: WallClock;
  #done = 0;
  #started = false;
  #finished = false;
  #workMs = 0;
  #slices = 0;

  constructor(plan: CatchUpPlan, driver: AwayDriver, events: EventSink, clock: WallClock) {
    this.plan = plan;
    this.#driver = driver;
    this.#events = events;
    this.#clock = clock;
  }

  get finished(): boolean {
    return this.#finished;
  }

  /** Share of the steps taken, 0 … 1. */
  get progress(): number {
    return this.plan.steps === 0 ? 1 : this.#done / this.plan.steps;
  }

  /** The time worked on it so far (ms of the machine). */
  get workMs(): number {
    return this.#workMs;
  }

  get slices(): number {
    return this.#slices;
  }

  /** Works for about `budgetMs`, at least one step. */
  advance(budgetMs: number): void {
    if (this.#finished) return;
    const clock = this.#clock;
    const start = clock.monotonicMs();
    if (!this.#started) this.#start();
    const plan = this.plan;
    let now = start;
    do {
      this.#step(this.#done + 1);
      this.#done += 1;
      now = clock.monotonicMs();
    } while (this.#done < plan.steps && now - start < budgetMs);
    if (plan.mode === 'replay') this.#driver.live.flushEvents();
    if (this.#done >= plan.steps) this.#finish();
    this.#workMs += clock.monotonicMs() - start;
    this.#slices += 1;
  }

  #start(): void {
    this.#started = true;
    const { plan } = this;
    if (plan.mode === 'replay') return;
    this.#driver.begin();
    if (plan.liveFrom > plan.fromWall) this.#driver.rest(epochMs(plan.liveFrom), this.#events);
  }

  /** Step `k` (1 …), ending at its wall time; the last one at the absence's end. */
  #step(k: number): void {
    const { plan } = this;
    const last = k >= plan.steps;
    const wall = last ? plan.toWall : plan.liveFrom + k * plan.stepMs;
    if (plan.mode === 'replay') {
      this.#driver.live.step(epochMs(wall));
      return;
    }
    const dt = last ? plan.toWall - (plan.liveFrom + (k - 1) * plan.stepMs) : plan.stepMs;
    this.#driver.step(epochMs(wall), dt, this.#events);
  }

  #finish(): void {
    this.#finished = true;
    if (this.plan.mode === 'away') this.#driver.end();
  }
}
