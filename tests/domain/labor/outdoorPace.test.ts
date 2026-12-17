import { MOISTURE_BALANCE } from '@content/balance/weather';
import { outdoorPace } from '@domain/labor/LaborSystems';
import type { SimState } from '@domain/sim/SimState';
import { describe, expect, it } from 'vitest';
import { gameMoistureRules } from '../../support/climateFixtures';
import { createState } from '../../support/testSimulation';

describe('outdoorPace (M4-01b)', () => {
  const SNOW = MOISTURE_BALANCE.snow;
  const withSnow = (snowMm: number): SimState => {
    const moisture = gameMoistureRules().fresh();
    moisture.snowMm = snowMm;
    return { ...createState(1), moisture };
  };

  it('is full on bare ground, without a garden or without the snow’s numbers', () => {
    expect(outdoorPace(withSnow(0), SNOW)).toBe(1);
    expect(outdoorPace(createState(1), SNOW)).toBe(1);
    expect(outdoorPace(withSnow(50), null)).toBe(1);
  });

  it('slows the ants outside on snow', () => {
    expect(outdoorPace(withSnow(10), SNOW)).toBeLessThan(1);
    expect(outdoorPace(withSnow(50), SNOW)).toBeCloseTo(SNOW.slowestPace, 12);
  });
});
