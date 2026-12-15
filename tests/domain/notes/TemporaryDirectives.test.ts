import { StateHasher } from '@domain/core/StateHasher';
import { TemporaryDirectives } from '@domain/notes/TemporaryDirectives';
import { describe, expect, it } from 'vitest';

function hash(temporary: TemporaryDirectives): number {
  const hasher = new StateHasher();
  temporary.hashInto(hasher);
  return hasher.digest();
}

describe('TemporaryDirectives', () => {
  it('holds one shift at a time, as plain data, until it ends', () => {
    const temporary = new TemporaryDirectives(null);
    expect(temporary.shift).toBeNull();
    expect(temporary.end()).toBe(false);
    temporary.start('seekProtein', 1_000, 2_000);
    const shift = temporary.shift;
    expect(shift).toEqual({ option: 'seekProtein', sinceMs: 1_000, untilMs: 2_000 });
    expect(temporary.shift).toBe(shift);
    temporary.start('cleanMore', 1_500, 3_000);
    expect(temporary.data()).toEqual({ option: 'cleanMore', sinceMs: 1_500, untilMs: 3_000 });
    expect(temporary.end()).toBe(true);
    expect(temporary.data()).toBeNull();
  });

  it('comes back from its save the same', () => {
    const saved = { option: 'homeBeforeRain', sinceMs: 10, untilMs: 20 } as const;
    const temporary = new TemporaryDirectives(saved);
    expect(temporary.data()).toEqual(saved);
    expect(hash(temporary)).toBe(hash(new TemporaryDirectives(temporary.data())));
  });

  it('turns down a shift that does not end after it begins, or an unknown answer', () => {
    const temporary = new TemporaryDirectives(null);
    expect(() => temporary.start('seekProtein', 2_000, 2_000)).toThrow(RangeError);
    expect(() => temporary.start('seekProtein', 0, Number.NaN)).toThrow(RangeError);
    expect(() => temporary.start('bribe' as 'seekProtein', 0, 1)).toThrow(RangeError);
    expect(temporary.shift).toBeNull();
  });

  it('hashes the shift: its answer and its times', () => {
    const none = hash(new TemporaryDirectives(null));
    const a = new TemporaryDirectives({ option: 'seekProtein', sinceMs: 0, untilMs: 10 });
    const b = new TemporaryDirectives({ option: 'aphidsWait', sinceMs: 0, untilMs: 10 });
    const c = new TemporaryDirectives({ option: 'seekProtein', sinceMs: 0, untilMs: 11 });
    expect(new Set([none, hash(a), hash(b), hash(c)]).size).toBe(4);
  });
});
