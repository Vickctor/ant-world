import { SIGHTING_IDS, WATCHED_ANIMALS } from '@domain/progress/Sighting';
import { t } from '@ui/i18n/t';
import { sightingWords } from '@ui/screens/journal/sightings/sightingWords';
import { describe, expect, it } from 'vitest';

describe('sightingWords (MV-06)', () => {
  it.each(SIGHTING_IDS)('has a name, words, a fact, its source and a hint for %s', (id) => {
    for (const simple of [false, true]) {
      for (const text of Object.values(sightingWords(id, simple))) {
        expect(text.length).toBeGreaterThan(3);
        expect(text).not.toContain('nature.');
        expect(text).not.toContain('sightings.');
      }
    }
    expect(t(`sightings.hint.${id}`)).not.toContain('sightings.');
  });

  it('speaks of the animals more simply to a child', () => {
    for (const id of WATCHED_ANIMALS) {
      expect(sightingWords(id, true).text).not.toBe(sightingWords(id, false).text);
    }
  });
});
