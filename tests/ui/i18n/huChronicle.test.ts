import type { ChronicleLine } from '@application/presenters/ChroniclePresenter';
import { DEPARTURE_CAUSES } from '@domain/colony/Departed';
import {
  CHRONICLE_CATEGORIES,
  CHRONICLE_KINDS,
  FAMINE_LACKS,
} from '@domain/journal/ChronicleEntry';
import { STAMP_IDS } from '@domain/progress/Stamp';
import { HU_CHRONICLE } from '@ui/i18n/huChronicle';
import { chronicleDetail, chronicleSentence } from '@ui/screens/journal/chronicleSentences';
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
    expect(chronicleSentence(line({ kind: 'farewell', param: 'age' }))).toContain('ismerős');
  });
});
