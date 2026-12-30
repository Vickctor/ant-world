import { ENTRANCE_BALANCE } from '@content/balance/entrance';
import { QUEEN_BALANCE } from '@content/balance/queen';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { bioMs, MS_PER_HOUR } from '@domain/core/units';
import { QueenRoaming } from '@domain/rules/QueenRoaming';
import type { ClimateNow } from '@domain/rules/Rule';
import { nestZones } from '@domain/world/Zone';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { ruleContext } from '../../support/ruleFixtures';

const ZONES = nestZones(NEST_SLICE);
const SOAKED = ENTRANCE_BALANCE.soaked.from;
const STAY = QUEEN_BALANCE.roam.stayBioHours * MS_PER_HOUR;
const SLOTS = 60;

const climate = (...moisture: number[]): ClimateNow => ({
  ...{ weather: 'clear', nestMoisture: 0.4, broodMoisture: 0.4 },
  zoneMoisture: Float64Array.from(moisture),
});

/** The chambers a queen is in over `SLOTS` stays, asked `steps` times in each. */
function walk(now: ClimateNow | null, steps = 1, seed = 1): number[] {
  const context = ruleContext(testColony(), now);
  const rule = new QueenRoaming(QUEEN_BALANCE, ZONES, SOAKED, seed);
  const seen: number[] = [];
  for (let k = 0; k < SLOTS * steps; k++) {
    context.bioMs = bioMs((k * STAY) / steps);
    rule.apply(context);
    if (k % steps === 0) seen.push(context.colony.queen?.chamber ?? -1);
  }
  return seen;
}

describe('QueenRoaming', () => {
  it('walks her through every chamber, the brood chambers more often', () => {
    const seen = walk(climate(0.4, 0.4, 0.4));
    const times = (zone: number) => seen.filter((z) => z === zone).length;
    expect(new Set(seen)).toEqual(new Set([0, 1, 2]));
    expect(times(1)).toBeGreaterThan(times(0));
    expect(times(2)).toBeGreaterThan(times(0));
  });

  it('is the same in any step size, and without a climate; another garden’s is another', () => {
    const seen = walk(climate(0.4, 0.4, 0.4));
    expect(walk(climate(0.4, 0.4, 0.4), 7)).toEqual(seen);
    expect(walk(null)).toEqual(seen);
    expect(walk(null, 1, 2)).not.toEqual(seen);
  });

  it('never stays in a waterlogged chamber while there is a dry one', () => {
    expect(new Set(walk(climate(0.9, 0.4, SOAKED)))).toEqual(new Set([1]));
    // All of them under water: the least wet.
    expect(new Set(walk(climate(0.95, 0.9, 0.8)))).toEqual(new Set([2]));
  });

  it('goes with the young rescued, and winters with the colony', () => {
    const context = ruleContext(testColony(), climate(0.4, 0.4, 0.4));
    const { colony } = context;
    const rule = new QueenRoaming(QUEEN_BALANCE, ZONES, SOAKED, 1);
    const at = (slot: number, rescueTo = -1) => {
      rule.apply({ ...context, bioMs: bioMs(slot * STAY), rescueTo });
      return colony.queen?.chamber;
    };
    colony.winterZone = 0;
    expect([at(1), at(2), at(3)]).toEqual([0, 0, 0]);
    colony.winterHome = 2;
    expect([at(4), at(5)]).toEqual([2, 2]);
    expect(at(6, 1)).toBe(1);
  });
});
