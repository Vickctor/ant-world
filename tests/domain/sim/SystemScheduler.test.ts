import { epochMs, simMs } from '@domain/core/units';
import type { SimSystem, SystemContext } from '@domain/sim/SimSystem';
import { SystemScheduler } from '@domain/sim/SystemScheduler';
import { BASE_STEP_MS, ECONOMY_PERIOD_MS, NPC_PERIOD_MS } from '@domain/sim/timing';
import { describe, expect, it } from 'vitest';
import { createState, RecordingSink } from '../../support/testSimulation';

interface Call {
  tick: number;
  dtSim: number;
  dtBio: number;
}

/** A system that records when it ran and what it was given. */
function probe(id: string, periodMs: number): SimSystem & { calls: Call[] } {
  const calls: Call[] = [];
  return {
    id,
    periodMs,
    calls,
    update(context: SystemContext) {
      calls.push({ tick: context.tick, dtSim: context.dtSim, dtBio: context.dtBio });
    },
  };
}

/** Advances the clock one base step and runs the scheduler, like Simulation.step does. */
function runTicks(scheduler: SystemScheduler, state = createState(), ticks = 1, bioScale = 1) {
  const sink = new RecordingSink();
  for (let i = 0; i < ticks; i++) {
    state.clock.advance(simMs(BASE_STEP_MS), bioScale, epochMs(0));
    scheduler.run(state, sink);
  }
  return state;
}

describe('SystemScheduler', () => {
  it('calls each system at its own period, with the time since its previous run', () => {
    const every = probe('every-step', BASE_STEP_MS);
    const npc = probe('npc', NPC_PERIOD_MS);
    const economy = probe('economy', ECONOMY_PERIOD_MS);
    runTicks(new SystemScheduler([every, npc, economy], BASE_STEP_MS), createState(), 100);

    expect(every.calls).toHaveLength(100);
    expect(every.calls.every((c) => c.dtSim === BASE_STEP_MS)).toBe(true);

    expect(npc.calls.map((c) => c.tick)).toEqual([
      5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100,
    ]);
    expect(npc.calls.every((c) => c.dtSim === NPC_PERIOD_MS)).toBe(true);

    expect(economy.calls).toEqual([
      { tick: 50, dtSim: 1_000, dtBio: 1_000 },
      { tick: 100, dtSim: 1_000, dtBio: 1_000 },
    ]);
  });

  it('runs due systems in registration order', () => {
    const order: string[] = [];
    const system = (id: string, periodMs: number): SimSystem => ({
      id,
      periodMs,
      update: () => order.push(id),
    });
    runTicks(
      new SystemScheduler([system('b', 100), system('a', 20), system('c', 100)], BASE_STEP_MS),
      createState(),
      5,
    );
    expect(order).toEqual(['a', 'a', 'a', 'a', 'b', 'a', 'c']);
  });

  it('hands over the exact biological time even if bioScale changed mid-period', () => {
    const economy = probe('economy', ECONOMY_PERIOD_MS);
    const scheduler = new SystemScheduler([economy], BASE_STEP_MS);
    const state = runTicks(scheduler, createState(), 25, 1);
    runTicks(scheduler, state, 25, 200);
    // 25 steps × 20 ms × 1 + 25 steps × 20 ms × 200
    expect(economy.calls).toEqual([{ tick: 50, dtSim: 1_000, dtBio: 500 + 100_000 }]);
  });

  it('rejects periods that are not positive multiples of the base step', () => {
    for (const periodMs of [0, -20, 30, 10, Number.NaN]) {
      expect(() => new SystemScheduler([probe('x', periodMs)], BASE_STEP_MS)).toThrow(RangeError);
    }
    expect(() => new SystemScheduler([], 0)).toThrow(RangeError);
  });

  it('rejects duplicate system ids', () => {
    expect(
      () => new SystemScheduler([probe('npc', 100), probe('npc', 1_000)], BASE_STEP_MS),
    ).toThrow(/Duplicate system id/);
  });

  it('hands its last runs over to a save and takes them back', () => {
    const npc = probe('npc', NPC_PERIOD_MS);
    const scheduler = new SystemScheduler([npc], BASE_STEP_MS);
    const state = runTicks(scheduler, createState(), 7, 10); // npc ran at tick 5
    expect(scheduler.timings()).toEqual({ npc: { simMs: 100, bioMs: 1_000 } });

    const restoredProbe = probe('npc', NPC_PERIOD_MS);
    const restored = new SystemScheduler([restoredProbe], BASE_STEP_MS);
    restored.restoreTimings(scheduler.timings());
    runTicks(restored, state, 3, 10); // ticks 8..10: runs at 10
    expect(restoredProbe.calls).toEqual([{ tick: 10, dtSim: 100, dtBio: 1_000 }]);
  });

  it('starts new systems at the loaded clock and ignores ones that are gone', () => {
    const scheduler = new SystemScheduler([probe('new', BASE_STEP_MS)], BASE_STEP_MS);
    scheduler.restoreTimings({ gone: { simMs: 5, bioMs: 5 } });
    expect(scheduler.timings()).toEqual({ new: { simMs: 0, bioMs: 0 } });
    scheduler.restoreTimings({}, { simMs: 4_000, bioMs: 80_000 });
    expect(scheduler.timings()).toEqual({ new: { simMs: 4_000, bioMs: 80_000 } });
  });

  it('runs every system once with all the time of a catch-up step, or its stand-in (M2-05)', () => {
    const every = probe('every-step', BASE_STEP_MS);
    const npc = probe('npc', NPC_PERIOD_MS);
    const economy = probe('economy', ECONOMY_PERIOD_MS);
    const standIn = probe('npc', NPC_PERIOD_MS);
    const scheduler = new SystemScheduler([every, npc, economy], BASE_STEP_MS);
    const state = runTicks(scheduler, createState(), 3, 20);
    every.calls.length = 0;
    npc.calls.length = 0;
    economy.calls.length = 0;
    state.clock.advance(simMs(300_000), 20, epochMs(300_000));
    scheduler.runAway(state, new RecordingSink(), { npc: standIn, economy: null });
    expect(every.calls).toEqual([{ tick: 4, dtSim: 300_000, dtBio: 6_000_000 }]);
    // The walking ants' system did not run, its stand-in did, with the time since the ants'
    // last run; the economy stood still, and counts as run now.
    expect(npc.calls).toEqual([]);
    expect(standIn.calls).toEqual([{ tick: 4, dtSim: 300_060, dtBio: 6_001_200 }]);
    expect(economy.calls).toEqual([]);
    expect(scheduler.timings()).toEqual({
      'every-step': { simMs: 300_060, bioMs: 6_001_200 },
      npc: { simMs: 300_060, bioMs: 6_001_200 },
      economy: { simMs: 300_060, bioMs: 6_001_200 },
    });
  });
});
