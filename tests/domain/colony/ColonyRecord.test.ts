import { ANT_NAMES_HU } from '@content/names/antNames';
import { ColonyRecord } from '@domain/colony/ColonyRecord';
import { ColonyHatchery } from '@domain/colony/Hatchery';
import { NameGenerator } from '@domain/colony/NameGenerator';
import { SeededRng } from '@domain/core/SeededRng';
import { StateHasher } from '@domain/core/StateHasher';
import { bioMs } from '@domain/core/units';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';

const hash = (record: ColonyRecord) => new StateHasher().add(record).digest();

describe('ColonyRecord', () => {
  it('keeps the most workers the colony had, and counts the hatched ones', () => {
    const record = new ColonyRecord({ peakWorkers: 4, hatched: 0 });
    record.see(3);
    expect(record.data()).toEqual({ peakWorkers: 4, hatched: 0 });
    record.hatch(5);
    record.hatch(6);
    record.see(2);
    expect(record.data()).toEqual({ peakWorkers: 6, hatched: 2 });
  });

  it('refuses numbers that are not whole and not negative', () => {
    expect(() => new ColonyRecord({ peakWorkers: -1, hatched: 0 })).toThrow(RangeError);
    expect(() => new ColonyRecord({ peakWorkers: 1, hatched: 0.5 })).toThrow(RangeError);
  });

  it('is part of the state, and comes back the same from its data', () => {
    const record = new ColonyRecord({ peakWorkers: 9, hatched: 3 });
    const back = new ColonyRecord(JSON.parse(JSON.stringify(record.data())));
    expect(hash(back)).toBe(hash(record));
    back.hatch(9);
    expect(hash(back)).not.toBe(hash(record));
  });

  it('starts a new colony with its workers, and counts what the hatchery makes', () => {
    const colony = testColony(1, 1, 5);
    expect(colony.record.data()).toEqual({ peakWorkers: 5, hatched: 0 });
    const names = new NameGenerator(ANT_NAMES_HU, new SeededRng(3));
    new ColonyHatchery(names, 100).hatch(colony, 3, bioMs(10), { emit: () => {} });
    expect(colony.record.data()).toEqual({ peakWorkers: 8, hatched: 3 });
    expect(colony.workers).toBe(8);
  });
});
