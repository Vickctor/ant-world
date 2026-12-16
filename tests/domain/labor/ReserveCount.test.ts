import { LABOR_BALANCE } from '@content/balance/labor';
import { NEED_KINDS } from '@domain/colony/NeedsEvaluator';
import { GaugeWatch } from '@domain/journal/GaugeWatch';
import type { DirectiveView } from '@domain/labor/LaborSystems';
import { ReserveCount } from '@domain/labor/ReserveCount';
import { WorkShares } from '@domain/labor/WorkShares';
import type { SimState } from '@domain/sim/SimState';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';

const CREW = new WorkShares(LABOR_BALANCE.crew);

/** The starting colony (twelve workers) with `shares` and the gauges at `urgent`. */
function state(shares: WorkShares | null, urgent: (typeof NEED_KINDS)[number] | null = null) {
  const gauges = new GaugeWatch(
    NEED_KINDS.map((kind) => ({
      kind,
      level: kind === urgent ? 'urgent' : 'fine',
      since: 0,
      worse: false,
    })),
  );
  return { colony: testColony(), shares, chronicle: { gauges } } as unknown as SimState;
}

function lens(rally: boolean, shares: WorkShares | null = null): DirectiveView {
  return { shares: (s) => shares ?? s.shares, rally: () => rally, stayIn: () => false };
}

describe('ReserveCount', () => {
  it('counts the reserve’s share of the workers by the split', () => {
    // Twelve workers, 30% reserve: 3 (the split's whole workers, as the crew plan has them).
    expect(new ReserveCount(null, CREW).of(state(CREW))).toBe(3);
    const half = new WorkShares({
      forage: 20,
      tend: 0,
      clean: 0,
      dig: 0,
      scout: 5,
      nurse: 25,
      guard: 0,
      reserve: 50,
    });
    expect(new ReserveCount(null, CREW).of(state(half))).toBe(6);
    // Without directives, the default split.
    expect(new ReserveCount(null, CREW).of(state(null))).toBe(3);
  });

  it('reads the split the colony works to, a note’s shift too', () => {
    const shifted = new WorkShares({
      forage: 70,
      tend: 5,
      clean: 5,
      dig: 0,
      scout: 5,
      nurse: 15,
      guard: 0,
      reserve: 0,
    });
    expect(new ReserveCount(lens(false, shifted), CREW).of(state(CREW))).toBe(0);
  });

  it('does not count the ants in the player’s squads', () => {
    const withSquads = { ...state(CREW), squads: { size: 2 } } as unknown as SimState;
    expect(new ReserveCount(null, CREW).of(withSquads)).toBe(1);
  });

  it('counts none while the reserve is out on an urgent meter or a rally', () => {
    expect(new ReserveCount(null, CREW).of(state(CREW, 'sugar'))).toBe(0);
    expect(new ReserveCount(null, CREW).of(state(CREW, 'cleanliness'))).toBe(0);
    expect(new ReserveCount(lens(true), CREW).of(state(CREW))).toBe(0);
    // A dry nest has no work to help with: the reserve rests.
    expect(new ReserveCount(null, CREW).of(state(CREW, 'humidity'))).toBe(3);
  });
});
