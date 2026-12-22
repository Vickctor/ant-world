import type { LayingPace } from '@domain/colony/Rearing';
import { REARING_COMMAND_HANDLERS } from '@domain/colony/rearingCommandHandlers';
import { StateHasher } from '@domain/core/StateHasher';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { createState } from '../../support/testSimulation';

const { SetLayingPace } = REARING_COMMAND_HANDLERS;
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
