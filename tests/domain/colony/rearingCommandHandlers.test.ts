import type { LayingPace, RearingDirection } from '@domain/colony/Rearing';
import { REARING_COMMAND_HANDLERS } from '@domain/colony/rearingCommandHandlers';
import { StateHasher } from '@domain/core/StateHasher';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { createState } from '../../support/testSimulation';

const { SetLayingPace, SetSoldierRearing, SetQueenFirst, SetQueenEscort } =
  REARING_COMMAND_HANDLERS;
const ask = (pace: LayingPace) => ({ type: 'SetLayingPace', pace }) as const;

describe('SetLayingPace', () => {
  it('sets the pace, once', () => {
    const state = { ...createState(), colony: testColony() };
    expect(SetLayingPace.validate(state, ask('usual'))).toBe('no-change');
    expect(SetLayingPace.validate(state, ask('plentiful'))).toBeNull();
    SetLayingPace.apply(state, ask('plentiful'));
    expect(state.colony?.rearing.pace).toBe('plentiful');
    expect(SetLayingPace.validate(state, ask('plentiful'))).toBe('no-change');
  });

  it('refuses an unknown pace, and a colony without a queen', () => {
    const state = { ...createState(), colony: testColony() };
    expect(SetLayingPace.validate(state, ask('all' as LayingPace))).toBe('invalid-value');
    expect(SetLayingPace.validate(createState(), ask('restrained'))).toBe('not-found');
  });

  it('changes the colony’s hash only away from the usual pace', () => {
    const hash = (pace: LayingPace) => {
      const colony = testColony();
      colony.rearing.setPace(pace);
      const hasher = new StateHasher();
      colony.hashInto(hasher);
      return hasher.digest();
    };
    expect(hash('plentiful')).not.toBe(hash('usual'));
    expect(hash('restrained')).not.toBe(hash('plentiful'));
  });
});

describe('SetSoldierRearing', () => {
  const direct = (direction: RearingDirection) =>
    ({ type: 'SetSoldierRearing', direction }) as const;

  it('needs the upgrade for soldiers, not for going back to workers', () => {
    const state = { ...createState(), colony: testColony() };
    const { colony } = state;
    expect(SetSoldierRearing.validate(state, direct('workers'))).toBe('no-change');
    expect(SetSoldierRearing.validate(state, direct('many'))).toBe('locked');
    colony.projects.start('soldierRearing');
    colony.projects.advance(1);
    expect(SetSoldierRearing.validate(state, direct('many'))).toBeNull();
    SetSoldierRearing.apply(state, direct('many'));
    expect(colony.rearing.soldiers).toBe('many');
    expect(SetSoldierRearing.validate(state, direct('workers'))).toBeNull();
  });

  it('refuses an unknown direction, and a garden without a colony', () => {
    const state = { ...createState(), colony: testColony() };
    expect(SetSoldierRearing.validate(state, direct('all' as RearingDirection))).toBe(
      'invalid-value',
    );
    expect(SetSoldierRearing.validate(createState(), direct('few'))).toBe('not-found');
  });
});

describe('the queen’s food and escort (M8-21)', () => {
  it('are asked for once, within the escort’s size', () => {
    const state = { ...createState(), colony: testColony() };
    const first = (on: boolean) => ({ type: 'SetQueenFirst', on }) as const;
    const escort = (nurses: number) => ({ type: 'SetQueenEscort', nurses }) as const;
    expect(SetQueenFirst.validate(state, first(false))).toBe('no-change');
    expect(SetQueenFirst.validate(state, first(true))).toBeNull();
    SetQueenFirst.apply(state, first(true));
    SetQueenEscort.apply(state, escort(2));
    expect(state.colony.rearing).toMatchObject({ queenFirst: true, escort: 2 });
    expect(SetQueenEscort.validate(state, escort(2))).toBe('no-change');
    for (const bad of [-1, 1.5, 7]) {
      expect(SetQueenEscort.validate(state, escort(bad))).toBe('invalid-value');
    }
    expect(SetQueenEscort.validate(createState(), escort(1))).toBe('not-found');
  });
});
