import { describe, expect, it } from 'vitest';
import { chooseGrounds } from '../support/foragingPlayer';
import { month } from '../support/longPlay';

/** Scarcity over weeks (MJ-01, ADR-0143). */
describe('scarcity', () => {
  it('leaves a colony without its player hungry in days, losing a sixth at most an absence', () => {
    const days = month({ seed: 23, days: 24, absenceDays: 4, ants: 120 });
    for (const { before, after } of days) {
      expect(after).toBeGreaterThanOrEqual(Math.ceil((before * 5) / 6));
    }
    expect(days.some(({ before, after }) => after < before)).toBe(true);
    const last = days.at(-1);
    expect(Math.min(last?.protein ?? 100, last?.sugar ?? 100)).toBeLessThan(25);
  }, 120_000);

  it('feeds more ants where the player sends the gatherers on to richer ground', () => {
    const left = month({ seed: 23, days: 14 });
    const led = month({ seed: 23, days: 14, visit: chooseGrounds });
    expect(led.at(-1)?.after ?? 0).toBeGreaterThan(1.3 * (left.at(-1)?.after ?? 0));
  }, 120_000);
});
