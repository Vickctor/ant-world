import { MORTALITY_BALANCE } from '@content/balance/mortality';
import { COLONY_COMMAND_HANDLERS } from '@domain/colony/colonyCommandHandlers';
import { RESOURCES } from '@domain/colony/Stores';
import { MS_PER_DAY, mg } from '@domain/core/units';
import type { CommandHandlers } from '@domain/sim/CommandHandler';
import type { SimState } from '@domain/sim/SimState';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { listener } from '../../support/mortalityFixtures';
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
    expect(state.colony?.waste.data()).toEqual({ nestMg: 2, middenMg: 0, mouldMg: 0, apartMg: 0 });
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
        soldier: false,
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

describe('MeetAnt (M2-03)', () => {
  const { MeetAnt } = COLONY_COMMAND_HANDLERS;

  it('makes the ant one the player knows', () => {
    const state = withColony();
    const command = { type: 'MeetAnt', antId: 3 } as const;
    expect(state.colony?.population.byId(3)?.familiar).toBe(false);
    expect(MeetAnt.validate(state, command)).toBeNull();
    MeetAnt.apply(state, command);
    expect(state.colony?.population.byId(3)?.familiar).toBe(true);
    expect(state.colony?.population.byId(2)?.familiar).toBe(false);
  });

  it('turns down an ant the player already knows, met or renamed', () => {
    const state = withColony();
    MeetAnt.apply(state, { type: 'MeetAnt', antId: 3 });
    expect(MeetAnt.validate(state, { type: 'MeetAnt', antId: 3 })).toBe('no-change');
    RenameAnt.apply(state, { type: 'RenameAnt', antId: 4, name: 'Kis Bors' });
    expect(MeetAnt.validate(state, { type: 'MeetAnt', antId: 4 })).toBe('no-change');
  });

  it('turns down an ant that is not there, and a game without a colony', () => {
    expect(MeetAnt.validate(withColony(), { type: 'MeetAnt', antId: 99 })).toBe('not-found');
    expect(MeetAnt.validate(createState(), { type: 'MeetAnt', antId: 1 })).toBe('not-found');
  });

  it('changes the state hash, through the command queue, and only once', () => {
    const [met, untouched] = [createTestSimulation(), createTestSimulation()];
    for (const { state } of [met, untouched]) Object.assign(state, { colony: testColony() });
    met.simulation.enqueue({ type: 'MeetAnt', antId: 3 });
    met.simulation.enqueue({ type: 'MeetAnt', antId: 3 });
    met.simulation.step(wallAt(1));
    untouched.simulation.step(wallAt(1));
    expect(met.state.colony?.population.byId(3)?.familiar).toBe(true);
    expect(met.simulation.stateHash()).not.toBe(untouched.simulation.stateHash());
    expect(met.sink.events).toEqual([
      { type: 'CommandRejected', command: 'MeetAnt', reason: 'no-change' },
    ]);
  });
});

describe('DebugEmptyStores (M2-03)', () => {
  // As the command queue sees it: the handler itself does not read the command.
  const DebugEmptyStores: CommandHandlers['DebugEmptyStores'] =
    COLONY_COMMAND_HANDLERS.DebugEmptyStores;
  const command = { type: 'DebugEmptyStores' } as const;
  const nobody = listener();

  it('empties the food and water stores', () => {
    const state = withColony();
    for (const resource of RESOURCES) {
      expect(state.colony?.stores.amount(resource)).toBeGreaterThan(0);
    }
    expect(DebugEmptyStores.validate(state, command)).toBeNull();
    DebugEmptyStores.apply(state, command, nobody);
    for (const resource of RESOURCES) expect(state.colony?.stores.amount(resource)).toBe(0);
  });

  it('has nothing to do with empty stores, or without a colony', () => {
    const state = withColony();
    DebugEmptyStores.apply(state, command, nobody);
    expect(DebugEmptyStores.validate(state, command)).toBe('no-change');
    expect(DebugEmptyStores.validate(createState(), command)).toBe('no-change');
    expect(() => DebugEmptyStores.apply(createState(), command, nobody)).not.toThrow();
  });

  it('still empties the stores when only one of them holds something', () => {
    const state = withColony();
    DebugEmptyStores.apply(state, command, nobody);
    state.colony?.stores.deposit('water', mg(0.5));
    expect(DebugEmptyStores.validate(state, command)).toBeNull();
    DebugEmptyStores.apply(state, command, nobody);
    expect(state.colony?.stores.amount('water')).toBe(0);
  });
});

describe('DebugAgeAnt (M2-03)', () => {
  const { DebugAgeAnt } = COLONY_COMMAND_HANDLERS;

  it('wears the ant as that many days of work outside would', () => {
    const state = withColony();
    const [days, more] = MORTALITY_BALANCE.debug.ageDays;
    const command = { type: 'DebugAgeAnt', antId: 2, days } as const;
    expect(DebugAgeAnt.validate(state, command)).toBeNull();
    DebugAgeAnt.apply(state, command);
    const life = state.colony?.population.byId(2)?.life;
    expect(life?.outsideMs).toBe(days * MS_PER_DAY);
    // It never went out: the wear is not a trip.
    expect(life?.firstOutAt).toBeNull();
    DebugAgeAnt.apply(state, { type: 'DebugAgeAnt', antId: 2, days: more });
    expect(life?.outsideMs).toBe((days + more) * MS_PER_DAY);
    expect(state.colony?.population.byId(3)?.life.outsideMs).toBe(0);
  });

  it('takes the debug panel’s choices, a part of a day, and the queen', () => {
    const state = withColony();
    for (const days of [...MORTALITY_BALANCE.debug.ageDays, 0.5, 10_000]) {
      expect(DebugAgeAnt.validate(state, { type: 'DebugAgeAnt', antId: 1, days })).toBeNull();
    }
  });

  it.each([0, -1, 10_001, Number.NaN, Number.POSITIVE_INFINITY])('turns down %s days', (days) => {
    const command = { type: 'DebugAgeAnt', antId: 2, days } as const;
    expect(DebugAgeAnt.validate(withColony(), command)).toBe('invalid-value');
  });

  it('turns down an ant that is not there, and a game without a colony', () => {
    const days = MORTALITY_BALANCE.debug.ageDays[0];
    expect(DebugAgeAnt.validate(withColony(), { type: 'DebugAgeAnt', antId: 99, days })).toBe(
      'not-found',
    );
    expect(DebugAgeAnt.validate(createState(), { type: 'DebugAgeAnt', antId: 1, days })).toBe(
      'not-found',
    );
    // A bad value is told first.
    expect(DebugAgeAnt.validate(withColony(), { type: 'DebugAgeAnt', antId: 99, days: 0 })).toBe(
      'invalid-value',
    );
  });
});
