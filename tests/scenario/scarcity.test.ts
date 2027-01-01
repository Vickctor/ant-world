import type { SimulationPort } from '@application/SimulationPort';
import { describe, expect, it } from 'vitest';
import { chooseGrounds } from '../support/foragingPlayer';
import { playLevels } from '../support/levelPlayer';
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
    // Without the growth levels (MJ-02), so the food alone decides.
    const grown = (port: SimulationPort) => port.send({ type: 'DebugGrowUp' });
    const left = month({ seed: 23, days: 14, visit: grown });
    const visit = (port: SimulationPort) => {
      grown(port);
      chooseGrounds(port);
    };
    const led = month({ seed: 23, days: 14, visit });
    expect(led.at(-1)?.after ?? 0).toBeGreaterThan(1.3 * (left.at(-1)?.after ?? 0));
  }, 120_000);
});

/** The growth levels over weeks (MJ-02, ADR-0144). */
describe('growth levels', () => {
  it('holds a colony without its player under 60 ants', () => {
    const days = month({ seed: 23, days: 30 });
    expect(Math.max(...days.map(({ after }) => after))).toBeLessThanOrEqual(60);
  }, 120_000);

  it('lets a colony whose needs are seen to grow past them in weeks', () => {
    const visit = (port: SimulationPort, step: () => void) => {
      chooseGrounds(port);
      playLevels(port, step);
    };
    const days = month({ seed: 23, days: 30, visit });
    expect(Math.max(...days.map(({ after }) => after))).toBeGreaterThan(150);
  }, 180_000);

  it('keeps an old big colony of no levels at its size, but not above', () => {
    // One seed's last day strays by twenty ants with the hour the brood hatches: their mean counts.
    const seeds = [11, 1, 2, 3, 4, 5];
    let sum = 0;
    for (const seed of seeds) {
      const days = month({ seed, days: 7, ants: 200, visit: chooseGrounds });
      sum += days.at(-1)?.after ?? 0;
      expect(Math.max(...days.map(({ after }) => after))).toBeLessThanOrEqual(222);
    }
    expect(sum / seeds.length).toBeGreaterThan(160);
  }, 120_000);
});
