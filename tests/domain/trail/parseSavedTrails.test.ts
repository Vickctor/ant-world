import { parseTrails } from '@domain/trail/parseSavedTrails';
import { describe, expect, it } from 'vitest';

const good = { slot: 1, points: [0, 0, 60, 0], strength: 0.5, laidMm: 60, layers: [4], roof: null };

describe('parseTrails', () => {
  it('takes good ones as they are', () => {
    expect(parseTrails([good])).toEqual([good]);
    expect(parseTrails([])).toEqual([]);
  });

  it.each([
    ['one place', { ...good, points: [0, 0] }],
    ['half a place', { ...good, points: [0, 0, 1, 1, 2] }],
    ['a place that is no number', { ...good, points: [0, 0, 1, null] }],
    ['too strong', { ...good, strength: 1.5 }],
    ['no slot', { ...good, slot: 0 }],
    ['an odd ant', { ...good, layers: [-1] }],
  ])('refuses %s', (_, trail) => {
    expect(() => parseTrails([trail])).toThrow(/trails/);
  });

  it('refuses a slot or an ant twice', () => {
    expect(() => parseTrails([good, { ...good, layers: [] }])).toThrow(/unique/);
    expect(() => parseTrails([good, { ...good, slot: 2 }])).toThrow(/unique/);
  });
});
