import { StateHasher } from '@domain/core/StateHasher';
import { GaugeWatch, gaugeLevelOf, parseGauges } from '@domain/journal/GaugeWatch';
import { SaveFormatError } from '@domain/sim/saveFields';
import { describe, expect, it } from 'vitest';

const T = { watchBelow: 50, troubleBelow: 35, urgentBelow: 15, recoverMargin: 5 };
const SUGAR = 0;

function hashOf(watch: GaugeWatch): number {
  const hasher = new StateHasher();
  watch.hashInto(hasher);
  return hasher.digest();
}

/** A watch that has read all five gauges at `value`, at garden time 0. */
function readAt(value: number): GaugeWatch {
  const watch = new GaugeWatch();
  for (let k = 0; k < 5; k++) watch.observe(k, value, 0, T);
  watch.settle();
  return watch;
}

describe('gaugeLevelOf', () => {
  it('puts a value on one of the four levels by its lines', () => {
    expect([100, 50, 49.9, 35, 34.9, 15, 14.9, 0].map((v) => gaugeLevelOf(v, T))).toEqual([
      0, 0, 1, 1, 2, 2, 3, 3,
    ]);
  });
});

describe('GaugeWatch', () => {
  it('takes the first reading as known: no news, whatever the level', () => {
    const watch = readAt(10);
    expect(watch.seen).toBe(true);
    expect(watch.level(SUGAR)).toBe('urgent');
    expect(watch.worse(SUGAR)).toBe(false);
  });

  it('tells a worse level once, and nothing while the level holds', () => {
    const watch = readAt(80);
    watch.observe(SUGAR, 30, 1_000, T);
    expect([watch.level(SUGAR), watch.since(SUGAR), watch.worse(SUGAR)]).toEqual([
      'trouble',
      1_000,
      true,
    ]);
    const version = watch.version;
    for (let ms = 2_000; ms < 20_000; ms += 1_000) watch.observe(SUGAR, 20 + (ms % 7), ms, T);
    expect(watch.version).toBe(version);
    expect(watch.since(SUGAR)).toBe(1_000);
  });

  it('steps back with the improvement, but only by the margin above the line', () => {
    const watch = readAt(80);
    watch.observe(SUGAR, 30, 1_000, T);
    watch.observe(SUGAR, 37, 2_000, T);
    expect(watch.level(SUGAR)).toBe('trouble');
    watch.observe(SUGAR, 41, 3_000, T);
    expect([watch.level(SUGAR), watch.since(SUGAR), watch.worse(SUGAR)]).toEqual([
      'watch',
      3_000,
      false,
    ]);
    watch.observe(SUGAR, 90, 4_000, T);
    expect(watch.level(SUGAR)).toBe('fine');
  });

  it('keeps its levels through the save, and they count in the state hash (not their time)', () => {
    const watch = readAt(80);
    watch.observe(2, 5, 7_000, T);
    const again = new GaugeWatch(parseGauges(structuredClone(watch.data()), 'gauges'));
    expect(again.data()).toEqual(watch.data());
    expect(hashOf(again)).toBe(hashOf(watch));
    const later = new GaugeWatch(watch.data().map((g) => ({ ...g, since: g.since + 99 })));
    expect(hashOf(later)).toBe(hashOf(watch));
    expect(hashOf(readAt(80))).not.toBe(hashOf(watch));
  });

  it('saves nothing before its first reading, and refuses a bad level', () => {
    expect(new GaugeWatch().data()).toEqual([]);
    expect(() =>
      parseGauges([{ kind: 'sugar', level: 'awful', since: 0, worse: false }], 'gauges'),
    ).toThrow(SaveFormatError);
  });
});
