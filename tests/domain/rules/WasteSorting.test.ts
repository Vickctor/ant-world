import { MOULD_BALANCE } from '@content/balance/mould';
import { bioMs } from '@domain/core/units';
import { ChamberTurning } from '@domain/rules/ChamberTurning';
import { Mould, mouldyWasteFrom } from '@domain/rules/Mould';
import { WasteSorting } from '@domain/rules/WasteSorting';
import { NestZones } from '@domain/world/NestZones';
import type { Zone } from '@domain/world/Zone';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { ruleContext } from '../../support/ruleFixtures';

const HOUR = 3_600_000;
const NOTHING = { sugar: 0, protein: 0 };
const zone = (id: number, purpose: Zone['purpose']): Zone => ({
  ...{ id, purpose, x: 20 * id, y: 0, radiusX: 4, radiusY: 2 },
});
const BALANCE = { mgPerWorkerBioHour: 0.1, mostWorkers: 40 };

describe('the waste chamber (M8-24)', () => {
  it('gets the waste from beside the food, the same in one step or in many', () => {
    const apart = [1, 50].map((steps) => {
      const colony = testColony();
      colony.waste.add(1_000);
      const sorting = new WasteSorting([zone(0, 'store'), zone(1, 'waste')], BALANCE);
      for (let k = 0; k < steps; k++) sorting.apply(ruleContext(colony), bioMs((5 * HOUR) / steps));
      expect(colony.waste.apartMg).toBeCloseTo(5 * 0.1 * Math.min(40, colony.workers), 6);
      expect(colony.waste.nestMg).toBe(1_000);
      return colony.waste.apartMg;
    });
    expect(apart[0]).toBeCloseTo(apart[1] ?? 0, 6);
  });

  it('leaves it where it is without such a chamber', () => {
    const colony = testColony();
    colony.waste.add(10);
    new WasteSorting([zone(0, 'store')], BALANCE).apply(ruleContext(colony), bioMs(100 * HOUR));
    expect(colony.waste.apartMg).toBe(0);
  });

  it('keeps mould off the food, however much of it there is', () => {
    const mouldy = [false, true].map((apart) => {
      const colony = testColony();
      const mg = 2 * mouldyWasteFrom(colony.workers, MOULD_BALANCE);
      colony.waste.add(mg);
      if (apart) colony.waste.setApart(mg);
      new Mould(MOULD_BALANCE).apply(ruleContext(colony), bioMs(HOUR));
      return colony.waste.mouldMg > 0;
    });
    expect(mouldy).toEqual([true, false]);
  });

  it('is emptied before it becomes something else', () => {
    const zones = new NestZones([zone(0, 'store'), zone(1, 'waste')], []);
    const colony = testColony();
    colony.waste.add(3);
    colony.waste.setApart(3);
    zones.turn(1, 'rest', NOTHING);
    const sorting = new WasteSorting(zones.list, BALANCE);
    const turning = new ChamberTurning(zones);
    turning.apply(ruleContext(colony));
    expect(zones.list[1]?.turning).toBe('rest');
    sorting.apply(ruleContext(colony), bioMs(1_000 * HOUR));
    expect(colony.waste.looseMg).toBe(3);
    turning.apply(ruleContext(colony));
    expect(zones.list[1]?.purpose).toBe('rest');
  });
});
