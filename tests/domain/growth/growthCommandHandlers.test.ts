import { DIFFICULTIES } from '@content/balance/difficulty';
import { GROUNDS_BALANCE } from '@content/balance/grounds';
import { GROWTH_BALANCE } from '@content/balance/growth';
import { growthCommandHandlers } from '@domain/growth/growthCommandHandlers';
import { haveOf } from '@domain/growth/growthNeeds';
import { MissionLog, NO_MISSIONS } from '@domain/missions/MissionLog';
import type { SimState } from '@domain/sim/SimState';
import { ForageGrounds } from '@domain/world/ForageGrounds';
import type { ChamberPurpose } from '@domain/world/Zone';
import { describe, expect, it } from 'vitest';
import { colonyOfAges } from '../../support/mortalityFixtures';
import { createState } from '../../support/testSimulation';

const { GrowUp, DebugGrowUp } = growthCommandHandlers(GROWTH_BALANCE);
const SINK = { emit: () => {} };

function game(workers: number, purposes: readonly ChamberPurpose[], points: number) {
  const colony = colonyOfAges(new Array<number>(workers).fill(10), 10);
  const missions = new MissionLog(NO_MISSIONS, 12);
  if (points > 0) missions.earn(points);
  const zones = { list: purposes.map((purpose) => ({ purpose })) } as unknown as SimState['zones'];
  return { ...createState(1), colony, missions, zones } as SimState;
}

describe('GrowUp', () => {
  it('waits for the size, the needs and the points, in this order', () => {
    const check = (state: SimState) => GrowUp.validate(state, { type: 'GrowUp' });
    expect(check(game(20, ['brood', 'store'], 5))).toBe('no-change');
    expect(check(game(40, ['brood'], 5))).toBe('locked');
    expect(check(game(40, ['brood', 'store'], 1))).toBe('too-few-points');
    expect(check(game(40, ['brood', 'store'], 2))).toBeNull();
  });

  it('counts the young too, as the laying does: a queen held back can always be helped', () => {
    const state = game(28, ['brood', 'store'], 2);
    Object.defineProperty(state.colony?.brood, 'total', { value: 20 });
    expect(state.colony?.growth.layingFactor(48, GROWTH_BALANCE)).toBe(0);
    expect(GrowUp.validate(state, { type: 'GrowUp' })).toBeNull();
  });

  it('reaches the level for its points, and the queen lays again', () => {
    const state = game(60, ['brood', 'store'], 3);
    const growth = state.colony?.growth;
    expect(growth?.layingFactor(60, GROWTH_BALANCE)).toBe(0);
    GrowUp.apply(state, { type: 'GrowUp' }, SINK);
    expect(growth?.level).toBe(1);
    expect(state.missions?.points).toBe(1);
    expect(growth?.layingFactor(60, GROWTH_BALANCE)).toBe(1);
  });

  it('is nothing in a mode without levels', () => {
    const none = growthCommandHandlers(null);
    expect(none.GrowUp.validate(game(60, ['brood', 'store'], 3), { type: 'GrowUp' })).toBe(
      'no-change',
    );
    expect(DIFFICULTIES.kid.growthLevels).toBe(false);
  });

  it('reaches every level at once for the debug panel', () => {
    const state = game(5, [], 0);
    DebugGrowUp.apply(state, { type: 'DebugGrowUp' }, SINK);
    expect(state.colony?.growth.level).toBe(GROWTH_BALANCE.levels.length);
    expect(DebugGrowUp.validate(state, { type: 'DebugGrowUp' })).toBe('no-change');
  });
});

describe('haveOf', () => {
  it('counts an area away from the nest', () => {
    const grounds = new ForageGrounds(GROUNDS_BALANCE, DIFFICULTIES.normal.foraging, 1);
    const need = { kind: 'grounds', count: 1 } as const;
    const facts = { zones: null, squads: null, grounds };
    expect(haveOf(facts, need)).toBe(0);
    grounds.choose(grounds.home + 1);
    expect(haveOf(facts, need)).toBe(1);
  });

  it('counts no guards where there are no squads', () => {
    expect(haveOf({ zones: null, squads: null, grounds: null }, { kind: 'guards', count: 4 })).toBe(
      0,
    );
  });
});
