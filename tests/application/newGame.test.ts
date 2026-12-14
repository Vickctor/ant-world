import { COLONY_NAME_MAX_LENGTH, isNewGameChoice } from '@application/newGame';
import { describe, expect, it } from 'vitest';

const CHOICE = { colonyName: 'Mohavár', queenName: 'Harmatcsepp', difficulty: 'kid' };

describe('isNewGameChoice', () => {
  it('takes the names and the mode the dialog gives', () => {
    expect(isNewGameChoice(CHOICE)).toBe(true);
    expect(isNewGameChoice({ ...CHOICE, difficulty: 'realistic' })).toBe(true);
  });

  it('refuses what is not a choice at all', () => {
    for (const raw of [null, undefined, 'kid', 7, [], {}]) {
      expect(isNewGameChoice(raw)).toBe(false);
    }
  });

  it('refuses a missing or wrong field', () => {
    expect(isNewGameChoice({ ...CHOICE, difficulty: 'easy' })).toBe(false);
    expect(isNewGameChoice({ ...CHOICE, queenName: '' })).toBe(false);
    expect(isNewGameChoice({ ...CHOICE, queenName: 7 })).toBe(false);
    expect(isNewGameChoice({ ...CHOICE, colonyName: undefined })).toBe(false);
    expect(isNewGameChoice({ ...CHOICE, colonyName: 'x'.repeat(COLONY_NAME_MAX_LENGTH + 1) })).toBe(
      false,
    );
  });
});
