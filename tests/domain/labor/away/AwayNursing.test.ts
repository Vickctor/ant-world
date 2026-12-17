import { AWAY_BALANCE } from '@content/balance/away';
import { BROOD_BALANCE } from '@content/balance/brood';
import { LABOR_BALANCE } from '@content/balance/labor';
import { STAGE_EGG } from '@domain/colony/Brood';
import { BroodChambers } from '@domain/colony/BroodChambers';
import { AwayNursing } from '@domain/labor/away/AwayNursing';
import type { Zone } from '@domain/world/Zone';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../../support/colonyFixtures';

/** Nursing away: the carrying of the young, and their rescue (MS-07b). */
const BALANCE = {
  ...AWAY_BALANCE.nursing,
  carryShare: LABOR_BALANCE.nurse.carryShare,
  carry: BROOD_BALANCE.carry,
  queenNurses: LABOR_BALANCE.nurse.queenNurses,
};
const zone = (id: number, y: number): Zone => ({
  id,
  purpose: 'brood',
  x: 50,
  y,
  radiusX: 8,
  radiusY: 4,
});
const SCALE = { voxelMm: 2, depthVoxels: 6 };

function setup() {
  const colony = testColony(1, 0);
  const brood = colony.brood;
  brood.add(STAGE_EGG, 200, 0, 0);
  for (let stage = 0; stage < 3; stage++) brood.setSite(stage, 1);
  const chambers = new BroodChambers([zone(0, 80), zone(1, 40)], SCALE, BROOD_BALANCE.room);
  return { colony, brood, nursing: new AwayNursing(BALANCE, chambers) };
}

describe('AwayNursing', () => {
  it('carries the young faster with every worker in the nest while they are rescued', () => {
    const few = setup();
    few.nursing.nurse(few.colony, 4, 4, 60_000);
    const many = setup();
    many.nursing.nurse(many.colony, 4, 4, 60_000, 40);
    const moved = (b: typeof few.brood) => b.countIn(STAGE_EGG, 1);
    expect(moved(many.brood)).toBeGreaterThan(moved(few.brood));
    // Even with no nurse among them, the rescuers carry.
    const none = setup();
    none.nursing.nurse(none.colony, 0, 0, 60_000, 10);
    expect(moved(none.brood)).toBeGreaterThan(0);
  });
});
