import type { SimSystem } from '@domain/sim/SimSystem';
import { BASE_STEP_MS } from '@domain/sim/timing';
import { describe, expect, it } from 'vitest';
import { createTestSimulation, wallAt } from '../../support/testSimulation';

describe('Simulation', () => {
  it('advances motion time by the base step and biology by the phase scale', () => {
    const { simulation } = createTestSimulation({ phase: 'founding' });
    for (let tick = 1; tick <= 50; tick++) {
      simulation.step(wallAt(tick));
    }
    expect(simulation.stepMs).toBe(BASE_STEP_MS);
    expect(simulation.clock.tick).toBe(50);
    expect(simulation.clock.simMs).toBe(1_000);
    expect(simulation.clock.bioMs).toBe(200_000);
    expect(simulation.clock.wallMs).toBe(wallAt(50));
  });

  it('applies commands at the start of the next step, before the clock moves', () => {
    const { simulation } = createTestSimulation({ phase: 'established' });
    simulation.step(wallAt(1));
    simulation.enqueue({ type: 'DebugSetBioScale', scale: 1_000 });
    expect(simulation.time.bioScale).toBe(20);

    simulation.step(wallAt(2));
    expect(simulation.time.bioScale).toBe(1_000);
    expect(simulation.clock.bioMs).toBe(20 * 20 + 20 * 1_000);
  });

  it('lets systems see commands applied in the same step', () => {
    const seen: number[] = [];
    const system: SimSystem = {
      id: 'probe',
      periodMs: BASE_STEP_MS,
      update: (context) => seen.push(context.state.time.bioScale),
    };
    const { simulation } = createTestSimulation({ systems: [system] });
    simulation.enqueue({ type: 'DebugSetBioScale', scale: 50 });
    simulation.step(wallAt(1));
    expect(seen).toEqual([50]);
  });

  it('reports rejected commands to its event sink', () => {
    const { simulation, sink } = createTestSimulation({ phase: 'established' });
    simulation.enqueue({ type: 'DebugSetPhase', phase: 'established' });
    simulation.step(wallAt(1));
    expect(sink.events).toEqual([
      { type: 'CommandRejected', command: 'DebugSetPhase', reason: 'no-change' },
    ]);
  });

  it('changes its state hash as time passes, and not when only reading', () => {
    const { simulation } = createTestSimulation();
    const initial = simulation.stateHash();
    expect(simulation.stateHash()).toBe(initial);
    simulation.step(wallAt(1));
    expect(simulation.stateHash()).not.toBe(initial);
  });
});
