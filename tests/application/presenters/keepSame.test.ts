import { keepSame } from '@application/presenters/keepSame';
import { describe, expect, it } from 'vitest';

describe('a view model that keeps what has not changed', () => {
  const previous = { a: { list: [1, { b: 2 }] }, c: 'x' };

  it('is the previous one when everything says the same', () => {
    expect(keepSame(previous, structuredClone(previous))).toBe(previous);
  });

  it('keeps the unchanged parts of a changed one', () => {
    const next = keepSame(previous, { ...structuredClone(previous), c: 'y' });
    expect(next).toEqual({ ...previous, c: 'y' });
    expect(next.a).toBe(previous.a);
  });

  it('takes the new part when anything in it changed, came or went', () => {
    const longer = { a: { list: [1, { b: 2 }, 3] }, c: 'x' };
    expect(keepSame(previous, longer)).toEqual(longer);
    expect(keepSame<object>({ a: 1, b: undefined }, { a: 1 })).toEqual({ a: 1 });
    expect(keepSame<{ m: unknown }>({ m: new Map([[1, 1]]) }, { m: new Map([[1, 2]]) }).m).toEqual(
      new Map([[1, 2]]),
    );
  });
});
