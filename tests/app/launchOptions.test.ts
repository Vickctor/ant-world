import { parseLaunchOptions, randomSeed } from '@app/launchOptions';
import { describe, expect, it } from 'vitest';

describe('parseLaunchOptions', () => {
  it('defaults to a normal session', () => {
    expect(parseLaunchOptions('')).toEqual({
      debug: false,
      seed: null,
      phase: null,
      newGame: false,
    });
  });

  it('reads debug, seed and phase', () => {
    expect(parseLaunchOptions('?debug&seed=42&phase=established')).toEqual({
      debug: true,
      seed: 42,
      phase: 'established',
      newGame: true,
    });
  });

  it('continues the saved game unless a seed or a phase asks for a new one', () => {
    expect(parseLaunchOptions('?debug').newGame).toBe(false);
    expect(parseLaunchOptions('?debug&seed=7').newGame).toBe(true);
    expect(parseLaunchOptions('?debug&phase=founding').newGame).toBe(true);
    expect(parseLaunchOptions('?debug&seed=x').newGame).toBe(false);
  });

  it('honours seed and phase only in debug sessions', () => {
    expect(parseLaunchOptions('?seed=42&phase=established')).toEqual({
      debug: false,
      seed: null,
      phase: null,
      newGame: false,
    });
  });

  it.each(['-1', '1.5', 'abc', '4294967296', '99999999999', ''])(
    'ignores the invalid seed %j',
    (seed) => {
      expect(parseLaunchOptions(`?debug&seed=${seed}`).seed).toBeNull();
    },
  );

  it('ignores unknown phases', () => {
    expect(parseLaunchOptions('?debug&phase=winter').phase).toBeNull();
  });
});

describe('randomSeed', () => {
  it('returns a 32-bit unsigned integer', () => {
    const seed = randomSeed();
    expect(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32).toBe(true);
  });
});
