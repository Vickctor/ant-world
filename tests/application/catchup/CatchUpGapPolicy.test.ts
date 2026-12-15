import type { AwayDriver } from '@application/catchup/AwayDriver';
import type { AwayJournal } from '@application/catchup/AwayJournal';
import { CatchUpGapPolicy } from '@application/catchup/CatchUpGapPolicy';
import type { CatchUpPlan } from '@application/catchup/CatchUpPlan';
import type { EventSink } from '@domain/core/DomainEvent';
import { type EpochMs, epochMs } from '@domain/core/units';
import { describe, expect, it } from 'vitest';
import { FakeClock } from '../../support/fakePlatform';

const HOUR = 3_600_000;

/** A model that only keeps its wall time, and how it was driven. */
class FakeDriver implements AwayDriver {
  wallMs = 1_000_000;
  simulated = true;
  maxAwayMs: number | null = 72 * HOUR;
  readonly calls: string[] = [];
  /** How long a step takes on the fake machine (ms). */
  stepCostMs = 0;
  readonly #clock: FakeClock;
  readonly live = {
    stepMs: 20,
    step: (wallMs: EpochMs) => {
      this.wallMs = wallMs;
      this.#clock.monotonic += this.stepCostMs;
      this.calls.push('live');
    },
    flushEvents: () => this.calls.push('flush'),
  };

  constructor(clock: FakeClock) {
    this.#clock = clock;
  }

  begin(): void {
    this.calls.push('begin');
  }

  rest(wallMs: EpochMs, events: EventSink): void {
    this.wallMs = wallMs;
    events.emit({ type: 'WeatherChanged', kind: 'rain' } as never);
    this.calls.push(`rest ${wallMs}`);
  }

  step(wallMs: EpochMs, dtMs: number): void {
    this.wallMs = wallMs;
    this.#clock.monotonic += this.stepCostMs;
    this.calls.push(`step ${dtMs}`);
  }

  end(): void {
    this.calls.push('end');
  }
}

/** Counts the events of the long absences, as the debug panel's journal did. */
class CountingJournal implements AwayJournal {
  readonly #counts = new Map<string, number>();

  count(type: string): number {
    return this.#counts.get(type) ?? 0;
  }

  open(): void {
    this.#counts.clear();
  }

  emit(event: { readonly type: string }): void {
    this.#counts.set(event.type, this.count(event.type) + 1);
  }

  close(): void {}
}

function setup() {
  const clock = new FakeClock();
  const driver = new FakeDriver(clock);
  const journal = new CountingJournal();
  const done: CatchUpPlan[] = [];
  const gaps = new CatchUpGapPolicy({
    driver,
    clock,
    journal,
    balance: {
      steps: { minStepMs: 300_000, maxSteps: 8_640, replayMaxMs: 120_000 },
      run: { sliceMs: 8, progressAfterMs: 100 },
    },
    liveStepMs: 20,
    onDone: (plan) => done.push(plan),
  });
  return { clock, driver, journal, done, gaps };
}

describe('CatchUpGapPolicy (M2-05)', () => {
  it('catches a long absence up in long steps, the colony resting beyond the cap', () => {
    const { driver, journal, done, gaps } = setup();
    driver.maxAwayMs = HOUR;
    gaps.handle(2 * HOUR, epochMs(driver.wallMs + 2 * HOUR));
    expect(gaps.busy).toBe(true);
    gaps.work();
    expect(gaps.busy).toBe(false);
    expect(driver.calls).toEqual([
      'begin',
      `rest ${1_000_000 + HOUR}`,
      ...Array.from({ length: 12 }, () => 'step 300000'),
      'end',
    ]);
    expect(driver.wallMs).toBe(1_000_000 + 2 * HOUR);
    expect(journal.count('WeatherChanged')).toBe(1);
    expect(done.map((plan) => plan.mode)).toEqual(['away']);
    expect(gaps.last?.plan.liveFrom).toBe(1_000_000 + HOUR);
  });

  it('replays a short one with live steps, their events going to the live bus', () => {
    const { driver, gaps } = setup();
    gaps.handle(60_000, epochMs(driver.wallMs + 60_000));
    gaps.work();
    expect(driver.calls.filter((call) => call === 'live')).toHaveLength(3_000);
    expect(driver.calls.at(-1)).toBe('flush');
    expect(driver.wallMs).toBe(1_060_000);
  });

  it('works in slices, and shows its progress once it takes a while', () => {
    const { driver, gaps } = setup();
    driver.stepCostMs = 1;
    gaps.handle(60_000, epochMs(driver.wallMs + 60_000));
    gaps.work();
    // A slice is 8 ms of the machine: 8 steps of 1 ms.
    expect(driver.calls.filter((call) => call === 'live')).toHaveLength(8);
    expect(gaps.showing).toBeNull();
    for (let slice = 0; slice < 20; slice++) gaps.work();
    expect(gaps.showing?.progress).toBeCloseTo(168 / 3_000, 6);
    while (gaps.busy) gaps.work();
    expect(gaps.last?.slices).toBe(375);
  });

  it('lets the time go while the phase does not live through an absence', () => {
    const { driver, done, gaps } = setup();
    driver.simulated = false;
    gaps.handle(HOUR, epochMs(driver.wallMs + HOUR));
    expect(gaps.busy).toBe(false);
    expect(gaps.discardedMs).toBe(HOUR);
    expect(done).toEqual([]);
  });

  it('catches up an absence that came while it caught up another, after it', () => {
    const { driver, done, gaps } = setup();
    driver.stepCostMs = 5;
    const first = driver.wallMs + HOUR;
    gaps.handle(HOUR, epochMs(first));
    gaps.work();
    gaps.handle(HOUR, epochMs(first + HOUR));
    while (gaps.busy) gaps.work();
    expect(done).toHaveLength(2);
    expect(driver.wallMs).toBe(first + HOUR);
  });
});
