import { Brood, NO_SITE, STAGE_EGG, STAGE_LARVA, STAGE_PUPA } from '@domain/colony/Brood';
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
    brood.lay(2, 0, DAY, 0);
    brood.lay(3, DAY / 2, DAY, 0);
    expect(brood.size).toBe(1);
    expect(brood.countAt(0)).toBe(5);
    brood.lay(1, DAY, DAY, 0);
    expect(brood.size).toBe(2);
    expect(brood.laidAtOf(1)).toBe(DAY);
    expect(brood.count(STAGE_EGG)).toBe(6);
    expect(brood.total).toBe(6);
  });

  it('lays into a new cohort once the newest one has moved on', () => {
    const brood = new Brood();
    brood.lay(4, 0, DAY, 0);
    brood.promote(0, 0);
    brood.lay(1, 1, DAY, 0);
    expect(brood.size).toBe(2);
    expect(brood.count(STAGE_LARVA)).toBe(4);
    expect(brood.count(STAGE_EGG)).toBe(1);
  });

  it('says when it has no room for another cohort', () => {
    const brood = new Brood(null, 2);
    expect(brood.lay(1, 0, 1, 0)).toBe(true);
    expect(brood.lay(1, 1, 1, 0)).toBe(true);
    expect(brood.lay(1, 2, 1, 0)).toBe(false);
    expect(brood.total).toBe(2);
    expect(brood.lay(0, 3, 1, 0)).toBe(true);
  });

  it('takes hatched young out and closes the gap behind an empty cohort', () => {
    const brood = new Brood();
    brood.lay(3, 0, 1, 0);
    brood.lay(5, 10, 1, 0);
    brood.lay(7, 20, 1, 0);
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
    brood.lay(1, 0, 1, 0);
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
    brood.lay(1, 0, 1, 0);
    const v1 = brood.version;
    expect(v1).toBeGreaterThan(v0);
    brood.setProgress(0, 0.5);
    expect(brood.version).toBe(v1);
    brood.promote(0, 0);
    expect(brood.version).toBeGreaterThan(v1);
  });

  it('saves and loads as plain data, with the same hash', () => {
    const brood = new Brood();
    brood.lay(3, 5, DAY, 0);
    brood.lay(2, 2 * DAY, DAY, 0);
    brood.promote(0, 0.3);
    brood.layCredit = 0.4;
    brood.setSite(STAGE_PUPA, 2);
    const data = brood.data();
    expect(data).toEqual({
      cohorts: [
        { stage: 'larva', count: 3, progress: 0.3, laidAt: 5, zone: 0 },
        { stage: 'egg', count: 2, progress: 0, laidAt: 2 * DAY, zone: 0 },
      ],
      layCredit: 0.4,
      sites: { egg: NO_SITE, larva: NO_SITE, pupa: 2 },
    });
    const loaded = new Brood(JSON.parse(JSON.stringify(data)));
    expect(hash(loaded)).toBe(hash(brood));
  });

  it('refuses bad data', () => {
    const egg = { stage: 'egg' as const, count: 1, progress: 0, laidAt: 0, zone: 0 };
    const sites = { egg: NO_SITE, larva: NO_SITE, pupa: NO_SITE };
    expect(() => new Brood({ cohorts: [{ ...egg, count: 0.5 }], layCredit: 0, sites })).toThrow();
    expect(() => new Brood({ cohorts: [{ ...egg, progress: 2 }], layCredit: 0, sites })).toThrow();
    expect(() => new Brood({ cohorts: [{ ...egg, zone: -1 }], layCredit: 0, sites })).toThrow();
    expect(() => new Brood({ cohorts: [], layCredit: 1, sites })).toThrow();
    expect(
      () => new Brood({ cohorts: [], layCredit: 0, sites: { ...sites, pupa: 1.5 } }),
    ).toThrow();
    expect(() => new Brood().lay(-1, 0, 1, 0)).toThrow();
    expect(() => {
      new Brood().layCredit = -0.1;
    }).toThrow();
  });

  // --- M2-02: chambers, sites and care ---------------------------------------------------

  it('keeps a laying window per chamber', () => {
    const brood = new Brood();
    brood.lay(2, 0, DAY, 1);
    brood.lay(3, 10, DAY, 2);
    brood.lay(1, 20, DAY, 1);
    expect(brood.size).toBe(2);
    expect(brood.countIn(STAGE_EGG, 1)).toBe(3);
    expect(brood.countIn(STAGE_EGG, 2)).toBe(3);
  });

  it('carries young to another chamber a few at a time, and joins them up there', () => {
    const brood = new Brood();
    brood.add(STAGE_LARVA, 3, 0, 1);
    brood.setProgress(0, 0.4);
    brood.lay(5, DAY, DAY, 1);
    expect(brood.move(STAGE_LARVA, 1, 2, 1)).toBe(1);
    // A cohort on its way lies in both chambers, as two cohorts of the same laying.
    expect(brood.size).toBe(3);
    expect(brood.countIn(STAGE_LARVA, 1)).toBe(2);
    expect(brood.countIn(STAGE_LARVA, 2)).toBe(1);
    expect(brood.move(STAGE_LARVA, 1, 2, 1)).toBe(1);
    expect(brood.countIn(STAGE_LARVA, 2)).toBe(2);
    // The last one: the part left behind goes, the two are one cohort again.
    expect(brood.move(STAGE_LARVA, 1, 2, 4)).toBe(1);
    expect(brood.size).toBe(2);
    expect(brood.zoneAt(0)).toBe(2);
    expect(brood.countAt(0)).toBe(3);
    expect(brood.progressAt(0)).toBeCloseTo(0.4, 12);
    // Laying order holds: the larvae, then the eggs.
    expect(brood.stageAt(0)).toBe(STAGE_LARVA);
    expect(brood.stageAt(1)).toBe(STAGE_EGG);
    // Nothing of that stage there: nothing moves.
    expect(brood.move(STAGE_PUPA, 1, 2, 1)).toBe(0);
  });

  it('moves a whole cohort without splitting it', () => {
    const brood = new Brood();
    brood.lay(6, 0, DAY, 1);
    const v = brood.version;
    expect(brood.move(STAGE_EGG, 1, 0, 6)).toBe(6);
    expect(brood.size).toBe(1);
    expect(brood.zoneAt(0)).toBe(0);
    expect(brood.version).toBeGreaterThan(v);
  });

  it("names the oldest young lying outside their stage's chamber", () => {
    const brood = new Brood();
    brood.add(STAGE_PUPA, 2, 0, 1);
    brood.lay(3, DAY, DAY, 1);
    expect(brood.misplaced()).toBe(-1);
    brood.setSite(STAGE_EGG, 1);
    brood.setSite(STAGE_PUPA, 2);
    expect(brood.misplaced()).toBe(0);
    brood.move(STAGE_PUPA, 1, 2, 2);
    expect(brood.misplaced()).toBe(-1);
    brood.setSite(STAGE_EGG, 2);
    expect(brood.misplaced()).toBe(1);
  });

  it('says how well the nurses keep up', () => {
    const brood = new Brood();
    expect(brood.care).toBe(1);
    brood.setNursing(3, 4);
    expect(brood.care).toBe(0.75);
    expect(brood.nurses).toBe(3);
    expect(brood.nursesWanted).toBe(4);
    brood.setNursing(9, 4);
    expect(brood.care).toBe(1);
    brood.setNursing(0, 0);
    expect(brood.care).toBe(1);
  });
});
