import type { ChronicleLine } from '@application/presenters/ChroniclePresenter';
import { STORY_BALANCE } from '@content/balance/story';
import { DEPARTURE_CAUSES } from '@domain/colony/Departed';
import {
  CHRONICLE_CATEGORIES,
  CHRONICLE_KINDS,
  FAMINE_LACKS,
} from '@domain/journal/ChronicleEntry';
import { STAMP_IDS } from '@domain/progress/Stamp';
import { HU_CHRONICLE } from '@ui/i18n/huChronicle';
import {
  chronicleDetail,
  chronicleSentence,
  lossReason,
} from '@ui/screens/journal/chronicleSentences';
import { describe, expect, it } from 'vitest';

const line = (changes: Partial<ChronicleLine>): ChronicleLine => ({
  key: 0,
  kind: 'rain',
  category: 'garden',
  worldMs: 0,
  day: 0,
  antId: null,
  name: null,
  param: null,
  count: null,
  ...changes,
});

/** A sentence still holding a key or a placeholder was not found or not filled. */
const filled = (text: string) => !text.includes('{') && !text.startsWith('chronicle.');

describe('the chronicle’s texts', () => {
  it('have a filter name for every category, and a longer sentence for every kind', () => {
    for (const category of CHRONICLE_CATEGORIES) expect(HU_CHRONICLE.filter[category]).toBeTruthy();
    for (const kind of CHRONICLE_KINDS) expect(filled(chronicleDetail(line({ kind })))).toBe(true);
  });

  it('tell every stamp, every way of leaving, every famine and feast', () => {
    for (const id of STAMP_IDS) {
      expect(filled(chronicleSentence(line({ kind: 'stamp', param: id })))).toBe(true);
    }
    for (const cause of DEPARTURE_CAUSES) {
      const text = chronicleSentence(line({ kind: 'farewell', param: cause, name: 'Morzsa' }));
      expect(text).toContain('Morzsa');
      expect(filled(text)).toBe(true);
    }
    for (const lack of FAMINE_LACKS) {
      expect(filled(chronicleSentence(line({ kind: 'famineBegan', param: lack })))).toBe(true);
      expect(filled(chronicleSentence(line({ kind: 'famineEnded', param: lack })))).toBe(true);
    }
    for (const food of ['biscuit', 'apple']) {
      expect(filled(chronicleSentence(line({ kind: 'feast', param: food })))).toBe(true);
    }
    expect(chronicleSentence(line({ kind: 'peak', count: 40 }))).toContain('40');
    for (const cause of DEPARTURE_CAUSES) {
      const text = chronicleSentence(
        line({ kind: 'favourite', param: cause, name: 'Morzsa', count: 77 }),
      );
      expect(text).toContain('Morzsa');
      expect(text).toContain('77');
      expect(filled(text)).toBe(true);
    }
    const queen = { name: 'Csillagvirág' };
    expect(chronicleSentence(line({ kind: 'queenAgeing', count: 70, ...queen }))).toContain('70%');
    for (const kind of ['queenWeakened', 'queenRecovered'] as const) {
      expect(chronicleSentence(line({ kind, ...queen }))).toContain('Csillagvirág');
    }
    expect(chronicleSentence(line({ kind: 'farewell', param: 'age' }))).toContain('ismerős');
  });

  it('tell every feast, brought home or not', () => {
    for (const { kind } of Object.values(STORY_BALANCE.feast.foods).flat()) {
      const text = chronicleSentence(line({ kind: 'bounty', param: kind, count: 42 }));
      expect(text).toContain('42');
      expect(filled(text)).toBe(true);
    }
    expect(filled(chronicleSentence(line({ kind: 'bounty', count: 0 })))).toBe(true);
  });

  it('explain every heavy loss with a source, and nothing else', () => {
    const losses = [
      line({ kind: 'cloudburst', param: 'flooded', count: 3 }),
      line({ kind: 'spider', param: 'caught', count: 1 }),
      ...FAMINE_LACKS.map((param) => line({ kind: 'famineBegan', param })),
      line({ kind: 'huntLoss', count: 4 }),
      line({ kind: 'aphidsEaten', count: 9 }),
      line({ kind: 'aphidsGone' }),
    ];
    for (const loss of losses) {
      expect(filled(chronicleSentence(loss))).toBe(true);
      expect(lossReason(loss)?.source).toMatch(/\(\d{4}\)/);
    }
    for (const fine of [
      line({ kind: 'cloudburst', param: 'dry', count: 0 }),
      line({ kind: 'cloudburst', param: 'flooded', count: 0 }),
      line({ kind: 'spider', param: 'driven' }),
      line({ kind: 'rain' }),
    ]) {
      expect(lossReason(fine)).toBeNull();
    }
  });
});
