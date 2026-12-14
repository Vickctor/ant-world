import { COLONY_NAME_MAX_LENGTH, isColonyName } from '@domain/sim/GameConfig';
import { describe, expect, it } from 'vitest';

describe('isColonyName', () => {
  it('takes a trimmed name up to the limit', () => {
    expect(isColonyName('Hangyavár')).toBe(true);
    expect(isColonyName('Kis Hangyavár a diófa alatt')).toBe(true);
    expect(isColonyName('x'.repeat(COLONY_NAME_MAX_LENGTH))).toBe(true);
  });

  it('takes no name at all: an older game’s colony has none', () => {
    expect(isColonyName('')).toBe(true);
  });

  it.each([
    ['too long', 'x'.repeat(COLONY_NAME_MAX_LENGTH + 1)],
    ['starting with a space', ' Hangyavár'],
    ['ending with a space', 'Hangyavár '],
    ['only spaces', '   '],
    ['ending with a line break', 'Hangyavár\n'],
  ])('turns down a name that is %s', (_why, name) => {
    expect(isColonyName(name)).toBe(false);
  });
});
