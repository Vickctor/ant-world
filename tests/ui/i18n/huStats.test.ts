import type { StatsChart } from '@application/presenters/StatsPresenter';
import { describe, expect, it } from 'vitest';
import { statsSentence } from '../../../src/ui/screens/journal/statsText';

type Sentence = NonNullable<StatsChart['trend']>;

/** Every sentence the stats presenter can give (statsSentences.ts), per chart. */
const TRENDS: [StatsChart['id'], Sentence][] = [
  ...(['population', 'brood'] as const).flatMap((id) =>
    ['rose', 'fell', 'steady'].map((code): [StatsChart['id'], Sentence] => [
      id,
      { code, n: { from: 3, to: 9, days: 7 } },
    ]),
  ),
  ['stores', { code: 'storeFell', n: { percent: 40, days: 7 }, what: 'sugar' }],
  ['stores', { code: 'storesHeld', n: { days: 7 } }],
  ['life', { code: 'lifeTotals', n: { hatched: 5, departed: 2, days: 7 } }],
  ['weather', { code: 'rainDays', n: { rainy: 2, days: 7 } }],
  ['weather', { code: 'noRainDays', n: { rainy: 0, days: 7 } }],
];

const FORECASTS: [StatsChart['id'], Sentence][] = [
  ['population', { code: 'population', n: { lo: 40, hi: 50, days: 30 } }],
  ['brood', { code: 'hatching', n: { count: 12, days: 3 } }],
  ['brood', { code: 'noHatching', n: {} }],
  ['stores', { code: 'storeLasts', n: { minutes: 90 }, what: 'water' }],
  ['weather', { code: 'rainAt', n: { at: 0 } }],
  ['weather', { code: 'dryAt', n: { at: 0 }, what: 'heat' }],
  ['weather', { code: 'noRain', n: { hours: 6 } }],
];

describe('the stats sentences in Hungarian', () => {
  it('have a text for every code, in both modes, with every number filled in', () => {
    for (const simple of [false, true]) {
      for (const [id, sentence] of TRENDS) {
        const text = statsSentence(id, sentence, 'trend', simple);
        expect(text, `${id}.${sentence.code}`).not.toMatch(/stats\.|\{/);
      }
      for (const [id, sentence] of FORECASTS) {
        const text = statsSentence(id, sentence, 'forecast', simple);
        expect(text, `${id}.${sentence.code}`).not.toMatch(/stats\.|\{/);
      }
    }
    expect(statsSentence('stores', FORECASTS[3]?.[1] as Sentence, 'forecast', false)).toContain(
      'víz',
    );
  });
});
