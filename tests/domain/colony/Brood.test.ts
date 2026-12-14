import { Brood, STAGE_EGG, STAGE_LARVA, STAGE_PUPA } from '@domain/colony/Brood';
import { StateHasher } from '@domain/core/StateHasher';
import { describe, expect, it } from 'vitest';

const DAY = 86_400_000;

function hash(brood: Brood): number {
  const hasher = new StateHasher();
  brood.hashInto(hasher);
  return hasher.digest();
}

describe('Brood', () => {
  it('gathers the eggs of one batch window into a cohort, and starts a new one after', () => {
    const brood = new Brood();
    brood.lay(2, 0, DAY);
    brood.lay(3, DAY / 2, DAY);
    expect(brood.size).toBe(1);
    expect(brood.countAt(0)).toBe(5);
    brood.lay(1, DAY, DAY);
    expect(brood.size).toBe(2);
    expect(brood.laidAtOf(1)).toBe(DAY);
    expect(brood.count(STAGE_EGG)).toBe(6);
    expect(brood.total).toBe(6);
  });

  it('lays into a new cohort once the newest one has moved on', () => {
    const brood = new Brood();
    brood.lay(4, 0, DAY);
    brood.promote(0, 0);
    brood.lay(1, 1, DAY);
    expect(brood.size).toBe(2);
    expect(brood.count(STAGE_LARVA)).toBe(4);
    expect(brood.count(STAGE_EGG)).toBe(1);
  });

  it('says when it has no room for another cohort', () => {
    const brood = new Brood(null, 2);
    expect(brood.lay(1, 0, 1)).toBe(true);
    expect(brood.lay(1, 1, 1)).toBe(true);
    expect(brood.lay(1, 2, 1)).toBe(false);
    expect(brood.total).toBe(2);
    expect(brood.lay(0, 3, 1)).toBe(true);
  });

  it('takes hatched young out and closes the gap behind an empty cohort', () => {
    const brood = new Brood();
    brood.lay(3, 0, 1);
    brood.lay(5, 10, 1);
    brood.lay(7, 20, 1);
    brood.take(0, 1);
    expect(brood.countAt(0)).toBe(2);
    brood.take(0, 2);
    expect(brood.size).toBe(2);
    expect([brood.countAt(0), brood.countAt(1)]).toEqual([5, 7]);
    expect(brood.laidAtOf(0)).toBe(10);
    expect(() => brood.take(0, 6)).toThrow(RangeError);
  });

  it('moves a cohort through the stages, a pupa being the last', () => {
    const brood = new Brood();
    brood.lay(1, 0, 1);
    brood.setProgress(0, 1.4);
    expect(brood.progressAt(0)).toBe(1);
    brood.promote(0, 0.25);
    brood.promote(0, 0);
    expect(brood.stageAt(0)).toBe(STAGE_PUPA);
    expect(() => brood.promote(0, 0)).toThrow(RangeError);
  });

  it('grows its version whenever the cohorts change, not when they only grow on', () => {
    const brood = new Brood();
    const v0 = brood.version;
    brood.lay(1, 0, 1);
    const v1 = brood.version;
    expect(v1).toBeGreaterThan(v0);
    brood.setProgress(0, 0.5);
    expect(brood.version).toBe(v1);
    brood.promote(0, 0);
    expect(brood.version).toBeGreaterThan(v1);
  });

  it('saves and loads as plain data, with the same hash', () => {
    const brood = new Brood();
    brood.lay(3, 5, DAY);
    brood.lay(2, 2 * DAY, DAY);
    brood.promote(0, 0.3);
    brood.layCredit = 0.4;
    const data = brood.data();
    expect(data).toEqual({
      cohorts: [
        { stage: 'larva', count: 3, progress: 0.3, laidAt: 5 },
        { stage: 'egg', count: 2, progress: 0, laidAt: 2 * DAY },
      ],
      layCredit: 0.4,
    });
    const loaded = new Brood(JSON.parse(JSON.stringify(data)));
    expect(hash(loaded)).toBe(hash(brood));
  });

  it('refuses bad data', () => {
    const egg = { stage: 'egg' as const, count: 1, progress: 0, laidAt: 0 };
    expect(() => new Brood({ cohorts: [{ ...egg, count: 0.5 }], layCredit: 0 })).toThrow();
    expect(() => new Brood({ cohorts: [{ ...egg, progress: 2 }], layCredit: 0 })).toThrow();
    expect(() => new Brood({ cohorts: [], layCredit: 1 })).toThrow();
    expect(() => new Brood().lay(-1, 0, 1)).toThrow();
    expect(() => {
      new Brood().layCredit = -0.1;
    }).toThrow();
  });
});
