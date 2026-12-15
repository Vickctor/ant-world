import { LASIUS_NIGER } from '@content/species/lasiusNiger';
import { type LifespanData, SpeciesProfile } from '@domain/species/SpeciesProfile';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';

describe('SpeciesProfile', () => {
  it('serves the daily food of each caste and of a whole colony', () => {
    const species = new SpeciesProfile(LASIUS_NIGER);
    const { population } = testColony();
    expect(species.dailyNeed('worker', 'sugar')).toBe(LASIUS_NIGER.dailyFoodMg.worker.sugar);
    expect(species.colonyNeed(population, 'protein')).toBeCloseTo(
      12 * LASIUS_NIGER.dailyFoodMg.worker.protein + LASIUS_NIGER.dailyFoodMg.queen.protein,
    );
  });

  it('refuses a negative or missing amount', () => {
    const bad = (sugar: number) =>
      new SpeciesProfile({
        ...LASIUS_NIGER,
        dailyFoodMg: { ...LASIUS_NIGER.dailyFoodMg, worker: { sugar, protein: 0, water: 0 } },
      });
    expect(() => bad(-0.1)).toThrow(RangeError);
    expect(() => bad(Number.NaN)).toThrow(RangeError);
    expect(() => bad(0)).not.toThrow();
  });

  it('lets the young nurse and the old forage: a negative width falls with age (M2-02)', () => {
    const species = new SpeciesProfile(LASIUS_NIGER);
    const { midDays } = LASIUS_NIGER.workAffinity.nurse;
    expect(species.workAffinity('nurse', 2, 'worker')).toBeGreaterThan(0.9);
    expect(species.workAffinity('nurse', midDays, 'worker')).toBeCloseTo(0.5);
    expect(species.workAffinity('nurse', 120, 'worker')).toBeLessThan(0.01);
    expect(species.workAffinity('forage', 2, 'worker')).toBeLessThan(0.1);
    expect(species.workAffinity('forage', 120, 'worker')).toBeGreaterThan(0.99);
    // A queen does none of the workers' work.
    expect(species.workAffinity('nurse', 2, 'queen')).toBe(0);
  });

  it('refuses an age curve without a width', () => {
    const curve = (widthDays: number) =>
      new SpeciesProfile({
        ...LASIUS_NIGER,
        workAffinity: { ...LASIUS_NIGER.workAffinity, nurse: { midDays: 30, widthDays } },
      });
    expect(() => curve(0)).toThrow(RangeError);
    expect(() => curve(Number.NaN)).toThrow(RangeError);
    expect(() => curve(-8)).not.toThrow();
  });
});

describe('SpeciesProfile: how long an ant lives (M2-03)', () => {
  const species = new SpeciesProfile(LASIUS_NIGER);
  const { worker, queen, outsideWear } = LASIUS_NIGER.lifespan;

  it('has 63 % of a caste dead by its curve’s scale', () => {
    const luck = 1 - 1 / Math.E;
    expect(species.lifespanDays('worker', luck)).toBeCloseTo(worker.scaleDays, 9);
    expect(species.lifespanDays('queen', luck)).toBeCloseTo(queen.scaleDays, 9);
  });

  it('follows the Weibull curve: the survivors at a lifespan are those with more luck', () => {
    for (const luck of [0.05, 0.25, 0.5, 0.9, 0.99]) {
      const days = species.lifespanDays('worker', luck);
      expect(1 - Math.exp(-((days / worker.scaleDays) ** worker.shape))).toBeCloseTo(luck, 12);
    }
  });

  it('gives a longer life for more luck, and a queen a far longer one than a worker', () => {
    let last = -1;
    for (let luck = 0; luck < 1; luck += 0.01) {
      const days = species.lifespanDays('worker', luck);
      expect(days).toBeGreaterThan(last);
      expect(species.lifespanDays('queen', luck)).toBeGreaterThanOrEqual(days);
      last = days;
    }
    expect(species.lifespanDays('queen', 0.5)).toBeGreaterThan(
      5 * species.lifespanDays('worker', 0.5),
    );
  });

  it('keeps the lifespan finite whatever the luck', () => {
    expect(species.lifespanDays('worker', 0)).toBe(0);
    expect(species.lifespanDays('worker', -3)).toBe(0);
    const longest = species.lifespanDays('worker', 1);
    expect(Number.isFinite(longest)).toBe(true);
    expect(longest).toBeGreaterThan(worker.scaleDays);
    expect(species.lifespanDays('worker', 7)).toBe(longest);
  });

  it('serves how much the time outside wears an ant', () => {
    expect(species.outsideWear).toBe(outsideWear);
  });

  it('refuses a lifespan curve without a scale or a shape, and a negative wear', () => {
    const withLife = (life: Partial<LifespanData>) =>
      new SpeciesProfile({ ...LASIUS_NIGER, lifespan: { ...LASIUS_NIGER.lifespan, ...life } });
    expect(() => withLife({ worker: { scaleDays: 0, shape: 3 } })).toThrow(RangeError);
    expect(() => withLife({ worker: { scaleDays: 800, shape: 0 } })).toThrow(RangeError);
    expect(() => withLife({ queen: { scaleDays: Number.NaN, shape: 4 } })).toThrow(RangeError);
    expect(() => withLife({ queen: { scaleDays: 7_000, shape: -1 } })).toThrow(RangeError);
    expect(() => withLife({ outsideWear: -0.1 })).toThrow(RangeError);
    expect(() => withLife({ outsideWear: Number.NaN })).toThrow(RangeError);
    expect(() => withLife({ outsideWear: 0 })).not.toThrow();
  });

  describe('the resting reserve’s appetite (M2-07g)', () => {
    const species = new SpeciesProfile(LASIUS_NIGER);
    const { population } = testColony();

    it('takes 60% off a resting worker’s food, never more workers than there are', () => {
      expect(species.restingAppetite).toBe(0.4);
      const worker = species.dailyNeed('worker', 'sugar');
      const all = species.colonyNeed(population, 'sugar');
      expect(species.colonyNeed(population, 'sugar', 3)).toBeCloseTo(all - 3 * worker * 0.6, 12);
      const workers = population.countBy('worker');
      expect(species.colonyNeed(population, 'sugar', 999)).toBeCloseTo(
        all - workers * worker * 0.6,
        12,
      );
      expect(species.colonyNeed(population, 'sugar', -5)).toBe(all);
    });

    it('turns down an appetite that is not a share', () => {
      expect(() => new SpeciesProfile({ ...LASIUS_NIGER, restingAppetite: 1.5 })).toThrow(
        RangeError,
      );
    });
  });
});
