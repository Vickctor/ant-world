import { COLONY_COMMAND_HANDLERS } from '@domain/colony/colonyCommandHandlers';
import type { SimState } from '@domain/sim/SimState';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { createState, createTestSimulation, wallAt } from '../../support/testSimulation';

const { RenameAnt } = COLONY_COMMAND_HANDLERS;

function withColony(): SimState {
  return { ...createState(), colony: testColony() };
}

describe('RenameAnt', () => {
  it('gives the ant its new name', () => {
    const state = withColony();
    const command = { type: 'RenameAnt', antId: 2, name: 'Kis Bors' } as const;
    expect(RenameAnt.validate(state, command)).toBeNull();
    RenameAnt.apply(state, command);
    expect(state.colony?.population.byId(2)?.name).toBe('Kis Bors');
  });

  it('turns down an ant that is not there, and a game without a colony', () => {
    const state = withColony();
    expect(RenameAnt.validate(state, { type: 'RenameAnt', antId: 99, name: 'Bors' })).toBe(
      'not-found',
    );
    expect(RenameAnt.validate(createState(), { type: 'RenameAnt', antId: 1, name: 'Bors' })).toBe(
      'not-found',
    );
  });

  it.each([
    ['', 'empty'],
    ['   ', 'blank'],
    [' Bors', 'untrimmed'],
    ['x'.repeat(33), 'too long'],
  ])('turns down the name %j (%s)', (name) => {
    expect(RenameAnt.validate(withColony(), { type: 'RenameAnt', antId: 2, name })).toBe(
      'invalid-value',
    );
  });

  it('turns down a name that is not text, and the name it already has', () => {
    const state = withColony();
    const name = state.colony?.population.byId(2)?.name ?? '';
    const notText = { type: 'RenameAnt', antId: 2, name: 7 as unknown as string } as const;
    expect(RenameAnt.validate(state, notText)).toBe('invalid-value');
    expect(RenameAnt.validate(state, { type: 'RenameAnt', antId: 2, name })).toBe('no-change');
  });

  it('changes the state hash, through the command queue', () => {
    const [renamed, untouched] = [createTestSimulation(), createTestSimulation()];
    for (const { state } of [renamed, untouched]) Object.assign(state, { colony: testColony() });
    renamed.simulation.enqueue({ type: 'RenameAnt', antId: 3, name: 'Mákvirág' });
    renamed.simulation.step(wallAt(1));
    untouched.simulation.step(wallAt(1));
    expect(renamed.state.colony?.population.byId(3)?.name).toBe('Mákvirág');
    expect(renamed.simulation.stateHash()).not.toBe(untouched.simulation.stateHash());
  });
});

describe('DebugAddWaste', () => {
  const { DebugAddWaste } = COLONY_COMMAND_HANDLERS;

  it('puts waste into the nest', () => {
    const state = withColony();
    const command = { type: 'DebugAddWaste', mg: 2 } as const;
    expect(DebugAddWaste.validate(state, command)).toBeNull();
    DebugAddWaste.apply(state, command);
    expect(state.colony?.waste.data()).toEqual({ nestMg: 2, middenMg: 0 });
  });

  it('turns down a bad amount, and does nothing without a colony', () => {
    const state = withColony();
    for (const mg of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(DebugAddWaste.validate(state, { type: 'DebugAddWaste', mg })).toBe('invalid-value');
    }
    expect(DebugAddWaste.validate(createState(), { type: 'DebugAddWaste', mg: 1 })).toBe(
      'no-change',
    );
  });
});

describe('DebugAddBrood', () => {
  const { DebugAddBrood } = COLONY_COMMAND_HANDLERS;

  it('puts young at the start of a stage into the brood, where the queen lays', () => {
    const state = withColony();
    const command = { type: 'DebugAddBrood', stage: 'pupa', count: 5 } as const;
    expect(DebugAddBrood.validate(state, command)).toBeNull();
    DebugAddBrood.apply(state, command);
    expect(state.colony?.brood.data().cohorts).toEqual([
      {
        stage: 'pupa',
        count: 5,
        progress: 0,
        laidAt: state.clock.bioMs,
        zone: state.colony?.queen?.chamber,
      },
    ]);
  });

  it('turns down a bad stage or count, and does nothing without a colony', () => {
    const state = withColony();
    const bad = [
      { stage: 'adult', count: 1 },
      { stage: 'egg', count: 0 },
      { stage: 'egg', count: 1.5 },
      { stage: 'egg', count: 101 },
    ];
    for (const { stage, count } of bad) {
      const command = { type: 'DebugAddBrood', stage, count } as never;
      expect(DebugAddBrood.validate(state, command)).toBe('invalid-value');
    }
    const command = { type: 'DebugAddBrood', stage: 'egg', count: 1 } as const;
    expect(DebugAddBrood.validate(createState(), command)).toBe('no-change');
  });
});
