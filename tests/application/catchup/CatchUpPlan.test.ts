import { planCatchUp } from '@application/catchup/CatchUpPlan';
import { AWAY_BALANCE } from '@content/balance/away';
import { describe, expect, it } from 'vitest';

const HOUR = 3_600_000;
const STEPS = AWAY_BALANCE.steps;

describe('planCatchUp (M2-05)', () => {
  it('replays a short absence with live steps', () => {
    expect(planCatchUp(1_000, 61_010, 72 * HOUR, STEPS, 20)).toEqual({
      mode: 'replay',
      fromWall: 1_000,
      toWall: 61_010,
      liveFrom: 1_000,
      steps: 3_000,
      stepMs: 20,
    });
  });

  it('cuts a long absence into five-minute steps', () => {
    const plan = planCatchUp(0, 8 * HOUR, 72 * HOUR, STEPS, 20);
    expect(plan).toMatchObject({ mode: 'away', liveFrom: 0, steps: 96, stepMs: 300_000 });
  });

  it('takes at most 8640 steps, however long the absence', () => {
    const plan = planCatchUp(0, 60 * 24 * HOUR, null, STEPS, 20);
    expect(plan?.steps).toBe(8_640);
    expect(plan?.stepMs).toBe(600_000);
  });

  it('lets the colony rest beyond the mode’s cap: it lives the last part', () => {
    const plan = planCatchUp(0, 30 * HOUR, 24 * HOUR, STEPS, 20);
    expect(plan).toMatchObject({ mode: 'away', liveFrom: 6 * HOUR, steps: 288 });
  });

  it('has nothing to do for no time, or less than a step', () => {
    expect(planCatchUp(5_000, 5_000, null, STEPS, 20)).toBeNull();
    expect(planCatchUp(5_000, 5_010, null, STEPS, 20)).toBeNull();
  });
});
