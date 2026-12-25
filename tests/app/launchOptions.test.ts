import { parseLaunchOptions, randomSeed } from '@app/launchOptions';
import { describe, expect, it } from 'vitest';

describe('parseLaunchOptions', () => {
  it('defaults to a normal session', () => {
    expect(parseLaunchOptions('')).toEqual({
      debug: false,
      seed: null,
      phase: null,
      ants: null,
      difficulty: null,
      nest: null,
      year: null,
      date: null,
      newGame: false,
      backend: 'webgpu',
      scene: true,
      draws: null,
      repeat: 1,
    });
  });

  it('reads debug, seed and phase', () => {
    expect(parseLaunchOptions('?debug&seed=42&phase=established')).toEqual({
      debug: true,
      seed: 42,
      phase: 'established',
      ants: null,
      difficulty: null,
      nest: null,
      year: null,
      date: null,
      newGame: true,
      backend: 'webgpu',
      scene: true,
      draws: null,
      repeat: 1,
    });
  });

  it('continues the saved game unless a seed or a phase asks for a new one', () => {
    expect(parseLaunchOptions('?debug').newGame).toBe(false);
    expect(parseLaunchOptions('?debug&seed=7').newGame).toBe(true);
    expect(parseLaunchOptions('?debug&phase=founding').newGame).toBe(true);
    expect(parseLaunchOptions('?debug&seed=x').newGame).toBe(false);
    expect(parseLaunchOptions('?debug&ants=300').newGame).toBe(true);
  });

  it('reads a new colony’s mode in debug sessions, and that asks for a new game (M2-03)', () => {
    expect(parseLaunchOptions('?debug&difficulty=kid')).toMatchObject({
      difficulty: 'kid',
      nest: null,
      year: null,
      date: null,
      newGame: true,
    });
    expect(parseLaunchOptions('?debug&difficulty=easy')).toMatchObject({
      difficulty: null,
      nest: null,
      year: null,
      date: null,
      newGame: false,
    });
    expect(parseLaunchOptions('?difficulty=kid').difficulty).toBeNull();
  });

  it('reads a new colony’s size, within limits (M1-11)', () => {
    expect(parseLaunchOptions('?debug&ants=300').ants).toBe(300);
    expect(parseLaunchOptions('?debug&ants=9000').ants).toBe(1_000);
    expect(parseLaunchOptions('?debug&ants=0').ants).toBeNull();
    expect(parseLaunchOptions('?debug&ants=-3').ants).toBeNull();
    expect(parseLaunchOptions('?ants=300').ants).toBeNull();
  });

  it('honours seed and phase only in debug sessions', () => {
    expect(parseLaunchOptions('?seed=42&phase=established')).toEqual({
      debug: false,
      seed: null,
      phase: null,
      ants: null,
      difficulty: null,
      nest: null,
      year: null,
      date: null,
      newGame: false,
      backend: 'webgpu',
      scene: true,
      draws: null,
      repeat: 1,
    });
  });

  it.each(['-1', '1.5', 'abc', '4294967296', '99999999999', ''])(
    'ignores the invalid seed %j',
    (seed) => {
      expect(parseLaunchOptions(`?debug&seed=${seed}`).seed).toBeNull();
    },
  );

  it('forces the WebGL 2 fallback, in any session', () => {
    expect(parseLaunchOptions('?backend=webgl2').backend).toBe('webgl2');
    expect(parseLaunchOptions('?backend=other').backend).toBe('webgpu');
  });

  it('leaves the 3D view out only in debug sessions', () => {
    expect(parseLaunchOptions('?debug&scene=off').scene).toBe(false);
    expect(parseLaunchOptions('?scene=off').scene).toBe(true);
  });

  it('ignores unknown phases', () => {
    expect(parseLaunchOptions('?debug&phase=winter').phase).toBeNull();
  });
});

describe('randomSeed', () => {
  it('returns a 32-bit unsigned integer', () => {
    const seed = randomSeed();
    expect(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32).toBe(true);
  });

  it('reads how often the tests want the scene drawn, only in debug (ADR-0156)', () => {
    expect(parseLaunchOptions('?debug&draws=4').draws).toBe(4);
    expect(parseLaunchOptions('?debug&draws=0').draws).toBeNull();
    expect(parseLaunchOptions('?draws=4').draws).toBeNull();
  });
});
