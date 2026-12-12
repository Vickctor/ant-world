import { StateHasher } from '@domain/core/StateHasher';
import { describe, expect, it } from 'vitest';

describe('StateHasher', () => {
  it('is deterministic', () => {
    const hash = () => new StateHasher().uint32(7).float64(0.1).string('ant').bool(true).digest();
    expect(hash()).toBe(hash());
  });

  it('is sensitive to order and to the exact float bits', () => {
    expect(new StateHasher().uint32(1).uint32(2).digest()).not.toBe(
      new StateHasher().uint32(2).uint32(1).digest(),
    );
    expect(new StateHasher().float64(0.1 + 0.2).digest()).not.toBe(
      new StateHasher().float64(0.3).digest(),
    );
  });

  it('length-prefixes strings so concatenations do not collide', () => {
    expect(new StateHasher().string('ab').string('c').digest()).not.toBe(
      new StateHasher().string('a').string('bc').digest(),
    );
  });

  it('returns a 32-bit unsigned integer', () => {
    const value = new StateHasher().string('hangyavilag').digest();
    expect(Number.isInteger(value) && value >= 0 && value < 2 ** 32).toBe(true);
  });
});
