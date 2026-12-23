import { APHID_BALANCE } from '@content/balance/aphids';
import { AphidColonies } from '@domain/world/AphidColony';
import { AphidEggMove, eggWay } from '@domain/world/AphidEggMove';
import { describe, expect, it } from 'vitest';
import { RecordingSink } from '../../support/testSimulation';

const SHARE = APHID_BALANCE.winter.nestHatchShare;

function herdOf(eggs: number) {
  const aphids = new AphidColonies([
    { plant: 0, count: 0, honeydewMg: 0, known: true, worldMs: 0, eggs, stored: 0 },
  ]);
  const herd = aphids.byPlant(0);
  if (!herd) throw new Error('a colony expected');
  return { aphids, herd, move: new AphidEggMove(SHARE), events: new RecordingSink() };
}

describe('the aphids’ eggs in the nest (M10-01)', () => {
  it('go in while they are laid and in winter, out after it', () => {
    expect(['autumn', 'winter', 'spring', 'summer'].map((s) => eggWay(s as never))).toEqual([
      'in',
      'in',
      'out',
      'out',
    ]);
    expect(eggWay(null)).toBeNull();
  });

  it('carries every egg in, part eggs and all, and tells of the first', () => {
    const { aphids, herd, move, events } = herdOf(3.4);
    let trips = 0;
    while (move.carry(aphids, 0, 'in', null, events)) trips++;
    expect(trips).toBe(3);
    expect([herd.eggs, herd.stored]).toEqual([0, 3.4]);
    expect(events.events).toEqual([{ type: 'AphidEggsStored', plant: 0 }]);
  });

  it('hatches more of those kept in the nest than of those left out', () => {
    const { aphids, herd, move, events } = herdOf(20);
    while (move.carry(aphids, 0, 'in', null, events));
    while (move.carry(aphids, 0, 'out', null, events));
    expect(herd.stored).toBe(0);
    expect(herd.count).toBeCloseTo(20 * SHARE, 9);
    expect(herd.count).toBeGreaterThan(20 * APHID_BALANCE.winter.hatchShare);
    expect(events.events.at(-1)).toEqual({ type: 'AphidsHatched', plant: 0, count: 15 });
  });
});
