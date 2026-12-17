import { COLD_BALANCE } from '@content/balance/cold';
import { activityAt, appetiteAt } from '@domain/climate/Cold';
import { describe, expect, it } from 'vitest';

describe('the cold (M4-02)', () => {
  it('burns a summer’s food from 20 °C up, and about a seventh at 2 °C', () => {
    expect(appetiteAt(25, COLD_BALANCE)).toBe(1);
    expect(appetiteAt(20, COLD_BALANCE)).toBe(1);
    expect(appetiteAt(10, COLD_BALANCE)).toBeCloseTo(1 / 3, 9);
    expect(appetiteAt(2, COLD_BALANCE)).toBeGreaterThan(0.1);
    expect(appetiteAt(2, COLD_BALANCE)).toBeLessThan(0.16);
  });

  it('moves the ants at full pace when warm, slowest at rest, evenly between', () => {
    const { restC, fullC, slowestPace } = COLD_BALANCE.activity;
    expect(activityAt(fullC + 5, COLD_BALANCE)).toBe(1);
    expect(activityAt(restC - 5, COLD_BALANCE)).toBe(slowestPace);
    expect(activityAt((restC + fullC) / 2, COLD_BALANCE)).toBeCloseTo((1 + slowestPace) / 2, 9);
  });
});
