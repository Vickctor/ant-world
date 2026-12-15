import { OBSERVATION_IDS } from '@domain/progress/Observation';
import { HU_OBSERVATIONS } from '@ui/i18n/huObservations';
import { describe, expect, it } from 'vitest';

describe('HU_OBSERVATIONS', () => {
  it('has a task, a place, a fact in two levels and a source for every observation', () => {
    for (const id of OBSERVATION_IDS) {
      for (const part of ['what', 'place', 'short', 'long', 'sourceOf'] as const) {
        const text: string = HU_OBSERVATIONS[part][id];
        expect(text.trim().length, `${part}.${id}`).toBeGreaterThan(0);
        expect(text, `${part}.${id}`).not.toMatch(/TODO/);
      }
      // A source names its year; one about another ant than Lasius niger names the species.
      const source = HU_OBSERVATIONS.sourceOf[id];
      expect(source).toMatch(/\(\d{4}\)/);
      const elsewhere = HU_OBSERVATIONS.short[id].startsWith('Egy rokon fajnál');
      if (elsewhere) expect(source).toMatch(/egy rokon fajon \([A-Z][a-z]+ [a-z]+\)/);
    }
  });
});
