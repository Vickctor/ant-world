import { DEFAULT_DIFFICULTY, DIFFICULTIES } from '@content/balance/difficulty';
import {
  DIFFICULTY_IDS,
  type DifficultyData,
  DifficultyPolicy,
  isDifficultyId,
} from '@domain/difficulty/DifficultyPolicy';
import { describe, expect, it } from 'vitest';
import { POLICIES } from '../../support/ruleFixtures';

const { kid, normal, realistic } = POLICIES;

describe('the game’s three modes (content/balance/difficulty.ts)', () => {
  it('has a mode for every difficulty id, and each passes the policy’s checks', () => {
    expect(Object.keys(DIFFICULTIES)).toEqual([...DIFFICULTY_IDS]);
    for (const id of DIFFICULTY_IDS) {
      expect(DIFFICULTIES[id].id).toBe(id);
      expect(() => new DifficultyPolicy(DIFFICULTIES[id])).not.toThrow();
    }
  });

  it('starts a new game in normal mode', () => {
    expect(DEFAULT_DIFFICULTY).toBe('normal');
    expect(isDifficultyId(DEFAULT_DIFFICULTY)).toBe(true);
  });

  it('kid mode: the colony eats half as much, nobody dies, the old ants say farewell', () => {
    expect(kid.consumptionScale).toBe(normal.consumptionScale / 2);
    expect(kid.privationKills).toBe(false);
    expect(kid.queenWeakens).toBe(false);
    expect(kid.queenDies).toBe(false);
    expect(kid.oldAge).toBe('farewell');
  });

  it('normal mode: the real use, hunger kills, the queen only weakens, the last workers hold on', () => {
    expect(normal.consumptionScale).toBe(1);
    expect(normal.oldAge).toBe('death');
    expect(normal.privationKills).toBe(true);
    expect(normal.queenWeakens).toBe(true);
    expect(normal.queenDies).toBe(false);
    expect([normal.graceScale, normal.deathRateScale]).toEqual([1, 1]);
    expect(normal.lastWorkers).toBeGreaterThan(0);
  });

  it('realistic mode: half the patience, a faster dying, the queen can die, nobody is spared', () => {
    expect(realistic.consumptionScale).toBe(normal.consumptionScale);
    expect(realistic.graceScale).toBe(normal.graceScale / 2);
    expect(realistic.deathRateScale).toBeGreaterThan(normal.deathRateScale);
    expect(realistic.privationKills).toBe(true);
    expect(realistic.queenWeakens).toBe(true);
    expect(realistic.queenDies).toBe(true);
    expect(realistic.oldAge).toBe('death');
    expect(realistic.lastWorkers).toBe(0);
  });

  it('caps an absence the colony lives through: a day for kids, five days (MJ-01), none (M2-05)', () => {
    expect(POLICIES.kid.maxAwayMs).toBe(24 * 3_600_000);
    expect(POLICIES.normal.maxAwayMs).toBe(5 * 24 * 3_600_000);
    expect(POLICIES.realistic.maxAwayMs).toBeNull();
  });
});

describe('DifficultyPolicy', () => {
  it('serves its mode’s numbers as they are', () => {
    for (const id of DIFFICULTY_IDS) {
      expect({ ...POLICIES[id] }).toEqual(DIFFICULTIES[id]);
    }
  });

  it('spares the workers once no more than its last workers are left', () => {
    const last = normal.lastWorkers;
    expect(normal.spares(last + 1)).toBe(false);
    expect(normal.spares(last)).toBe(true);
    expect(normal.spares(1)).toBe(true);
    expect(kid.spares(kid.lastWorkers)).toBe(true);
    expect(kid.spares(kid.lastWorkers + 1)).toBe(false);
  });

  it('spares no worker in a mode where the colony can die out', () => {
    expect(realistic.spares(3)).toBe(false);
    expect(realistic.spares(1)).toBe(false);
  });

  const bad: readonly [string, Partial<DifficultyData>][] = [
    ['no consumption', { consumptionScale: 0 }],
    ['a negative consumption', { consumptionScale: -0.5 }],
    ['a consumption that is not a number', { consumptionScale: Number.NaN }],
    ['no patience', { graceScale: 0 }],
    ['a patience that is not a number', { graceScale: Number.NaN }],
    ['a negative death rate', { deathRateScale: -1 }],
    ['a death rate that is not a number', { deathRateScale: Number.NaN }],
    ['a fraction of a last worker', { lastWorkers: 2.5 }],
    ['a negative number of last workers', { lastWorkers: -1 }],
    ['a queen that dies without weakening', { queenDies: true, queenWeakens: false }],
  ];

  it.each(bad)('refuses %s', (_name, change) => {
    expect(() => new DifficultyPolicy({ ...DIFFICULTIES.normal, ...change })).toThrow(RangeError);
  });

  it('takes a mode whose deaths never come, and one that spares nobody', () => {
    const gentle = new DifficultyPolicy({ ...DIFFICULTIES.normal, deathRateScale: 0 });
    expect(gentle.deathRateScale).toBe(0);
    expect(new DifficultyPolicy({ ...DIFFICULTIES.normal, lastWorkers: 0 }).spares(1)).toBe(false);
  });

  it('knows a difficulty id from anything else', () => {
    for (const id of DIFFICULTY_IDS) expect(isDifficultyId(id)).toBe(true);
    for (const other of ['hard', '', 'Normal', 1, null, undefined]) {
      expect(isDifficultyId(other)).toBe(false);
    }
  });

  it('holds five sixths of the workers through an absence, none in realistic mode (MJ-01)', () => {
    expect(normal.heldThroughAbsence(300)).toBe(250);
    expect(normal.spares(250, 250)).toBe(true);
    expect(normal.spares(251, 250)).toBe(false);
    expect(normal.spares(normal.lastWorkers)).toBe(true);
    expect(realistic.heldThroughAbsence(300)).toBe(0);
  });
});
