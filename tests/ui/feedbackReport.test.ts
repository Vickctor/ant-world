import type { FeedbackFacts } from '@application/feedback';
import { feedbackReport } from '@ui/feedbackReport';
import { describe, expect, it } from 'vitest';

const FACTS: FeedbackFacts = {
  build: '0.0.0 (abc12345)',
  machine: {
    browser: 'Test/1',
    graphics: 'Intel UHD',
    software: false,
    cores: 4,
    memoryGb: null,
    widthPx: 1_366,
    heightPx: 768,
    pixelRatio: 1.25,
    errors: ['boom'],
  },
  backend: 'webgl2',
  quality: 'low',
  automatic: true,
  eased: true,
  halfRate: false,
  frames: [{ place: 'garden', middleMs: 40, slowMs: 90 }],
  colonyDay: 12,
  difficulty: 'normal',
  ants: 45,
  speed: 5,
};

describe('feedbackReport (ADR-0156)', () => {
  it('has the player’s words first, then the facts', () => {
    const text = feedbackReport('  Szaggat az erdő.  ', FACTS);
    expect(text).toContain('\n\nSzaggat az erdő.\n\n');
    expect(text).toContain('Minőség: alacsony, automatikus, most egyszerűsítve');
    expect(text).toContain('Képkockák, erdő: 25 kép/s, a lassabbak 90 ms');
    expect(text).toContain('Videokártya: Intel UHD (webgl2)');
    expect(text).toContain('Gép: 4 mag, ismeretlen GB memória, 1366 × 768 ablak, 1.25×');
    expect(text).toContain('Hiba: boom');
    expect(text).not.toMatch(/\{\w+\}/);
  });

  it('says so where there is nothing to tell', () => {
    const text = feedbackReport('', { ...FACTS, frames: [], backend: null });
    expect(text).toContain('(nincs leírás)');
    expect(text).toContain('még nincs elég adat');
    expect(text).toContain('nincs 3D nézet');
  });
});
