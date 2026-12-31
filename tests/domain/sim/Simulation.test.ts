import { BirdWatch } from '@domain/bird/BirdWatch';
import { CommandProcessor } from '@domain/sim/CommandProcessor';
import type { GameConfig } from '@domain/sim/GameConfig';
import type { SimSystem } from '@domain/sim/SimSystem';
import { Simulation } from '@domain/sim/Simulation';
import { SystemScheduler } from '@domain/sim/SystemScheduler';
import { BASE_STEP_MS } from '@domain/sim/timing';
import { describe, expect, it } from 'vitest';
import {
  createState,
  createTestSimulation,
  RecordingSink,
  testCommandHandlers,
  wallAt,
} from '../../support/testSimulation';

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

  it('lets nobody take the ants while the colony rests, nor reckons with the birds of that time', () => {
    const ran: string[] = [];
    const systems = ['ambushes', 'birds', 'weather'].map((id) => ({
      ...{ id, periodMs: BASE_STEP_MS, update: () => ran.push(id) },
    }));
    const { simulation, state, sink } = createTestSimulation({ systems });
    const birds = new BirdWatch();
    Object.assign(state, { birds });
    simulation.step(wallAt(1));
    ran.length = 0;
    simulation.rest(wallAt(2 * 24 * 3_600 * 50), sink);
    expect(ran).toEqual(['weather']);
    expect(birds.seenTo).toBe(simulation.clock.worldMs);
  });

  it('changes its state hash as time passes, and not when only reading', () => {
    const { simulation } = createTestSimulation();
    const initial = simulation.stateHash();
    expect(simulation.stateHash()).toBe(initial);
    simulation.step(wallAt(1));
    expect(simulation.stateHash()).not.toBe(initial);
  });
});

describe('Simulation and what the game was started with (M2-03)', () => {
  /** A game without systems, started with `config` over the test defaults. */
  function started(config: Partial<GameConfig> = {}): Simulation {
    const state = createState(1);
    return new Simulation({
      state: { ...state, config: { ...state.config, ...config } },
      scheduler: new SystemScheduler([], BASE_STEP_MS),
      commands: new CommandProcessor(testCommandHandlers()),
      events: new RecordingSink(),
    });
  }

  it('serves its config for queries, and writes it into the save', () => {
    const config = {
      seed: 1,
      difficulty: 'realistic',
      colonyName: 'Kis Hangyavár',
      nest: 'fresh',
      calendar: { mode: 'garden', originMs: 5 },
    } as const;
    const simulation = started(config);
    expect(simulation.config).toEqual(config);
    simulation.step(wallAt(1));
    expect(simulation.config).toEqual(config);
    expect(simulation.save().config).toEqual(config);
    // The save is a copy.
    expect(simulation.save().config).not.toBe(simulation.config);
  });

  it('changes its state hash with the difficulty', () => {
    const hashes = (['kid', 'normal', 'realistic'] as const).map((difficulty) =>
      started({ difficulty }).stateHash(),
    );
    expect(new Set(hashes).size).toBe(3);
    expect(started({ difficulty: 'kid' }).stateHash()).toBe(hashes[0]);
  });

  it('changes its state hash with the colony’s name', () => {
    const unnamed = started().stateHash();
    const named = started({ colonyName: 'Hangyavár' }).stateHash();
    expect(named).not.toBe(unnamed);
    expect(started({ colonyName: 'Hangyavár' }).stateHash()).toBe(named);
    expect(started({ colonyName: 'Hangyavar' }).stateHash()).not.toBe(named);
  });

  it('keeps the same hash as the test default when nothing differs', () => {
    expect(started().stateHash()).toBe(createTestSimulation().simulation.stateHash());
    expect(started({ seed: 2 }).stateHash()).not.toBe(started().stateHash());
  });
});
