import {
  adviceFor,
  type CauseFacts,
  causeMask,
  causesOf,
  GAUGE_CAUSES,
} from '@application/presenters/gaugeCauses';
import { GAUGE_BALANCE } from '@content/balance/gauges';
import { describe, expect, it } from 'vitest';

const CALM: CauseFacts = {
  full: { sugar: false, protein: false },
  sheltering: false,
  middayRest: false,
  nightness: 0,
  foodsToday: 3,
  foodsYesterday: 5,
  shares: { forage: 40, tend: 40, clean: 20 },
  workers: 20,
  larvae: 10,
  rainLately: true,
  dryNow: false,
};

const causes = (kind: Parameters<typeof causeMask>[0], facts: Partial<CauseFacts>) =>
  causesOf(causeMask(kind, { ...CALM, ...facts }, GAUGE_BALANCE.causes));

describe('gauge advice (MS-01d)', () => {
  it('sends the ants out for the dew, but has them rest in a drought, when none falls', () => {
    expect(adviceFor('water', 0, false, false)).toEqual(['digDeeper', 'dewWalk', 'gatherDrops']);
    expect(adviceFor('water', 0, true, false)).toEqual(['digDeeper', 'restMore', 'gatherDrops']);
    // Once urgent, the free ants go out to help: nobody rests.
    expect(adviceFor('water', 0, true, true)).toEqual(['digDeeper', 'gatherDrops']);
  });

  it('asks for a new store chamber only where the old ones are full', () => {
    const full = 1 << GAUGE_CAUSES.indexOf('storeFull');
    expect(adviceFor('sugar', full, false, false)).toContain('digStore');
    expect(adviceFor('sugar', 0, false, false)).not.toContain('digStore');
  });
});

describe('gauge causes', () => {
  it('tells a full store chamber only of the food that has no room (M3-02c)', () => {
    const full = { sugar: true, protein: false };
    expect(causes('sugar', { full })).toEqual(['storeFull']);
    expect(causes('protein', { full })).toEqual([]);
  });

  it('names none on a calm day with a fair split', () => {
    for (const kind of ['sugar', 'protein', 'water', 'humidity', 'cleanliness'] as const) {
      expect(causes(kind, {})).toEqual([]);
    }
  });

  it('reads the weather, the night and the split for the food stores', () => {
    expect(causes('sugar', { sheltering: true, nightness: 1 })).toEqual(['rain', 'night']);
    expect(causes('sugar', { shares: { forage: 10, tend: 10, clean: 80 } })).toEqual([
      'fewForagers',
      'fewTenders',
    ]);
    expect(causes('protein', { foodsToday: 0, foodsYesterday: 0, larvae: 30 })).toEqual([
      'noFood',
      'hungryBrood',
    ]);
    expect(causes('protein', { middayRest: true })).toEqual(['heat']);
  });

  it('gives water and humidity only the dry weather, and cleanliness only the cleaners', () => {
    expect(causes('water', { rainLately: false, sheltering: true })).toEqual(['dryWeather']);
    expect(causes('humidity', { dryNow: true })).toEqual(['dryWeather']);
    expect(causes('cleanliness', { shares: { forage: 50, tend: 45, clean: 5 } })).toEqual([
      'fewCleaners',
    ]);
  });
});
