import { APHID_BALANCE } from '@content/balance/aphids';
import { bioMs, epochMs, MS_PER_HOUR, simMs } from '@domain/core/units';
import type { SimState } from '@domain/sim/SimState';
import type { SystemContext } from '@domain/sim/SimSystem';
import { type AphidBalance, AphidColonies } from '@domain/world/AphidColony';
import { type AphidSettling, AphidSystem, NO_TENDING } from '@domain/world/AphidSystem';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { createState, RecordingSink } from '../../support/testSimulation';

const SLOT = APHID_BALANCE.slotMs;
/** A garden time inside a slot, not on its edge. */
const T0 = 1_800_000_123_456;

function garden(tenders = 0, balance: AphidBalance = APHID_BALANCE) {
  const aphids = AphidColonies.fresh(1, balance);
  const state: SimState = { ...createState(3), aphids };
  const system = new AphidSystem(balance, { tendersAt: () => tenders });
  const context: SystemContext = {
    state,
    events: new RecordingSink(),
    tick: 0,
    simMs: simMs(0),
    bioMs: bioMs(0),
    wallMs: epochMs(0),
    dtSim: simMs(0),
    dtBio: bioMs(0),
  };
  const at = (t: number) => {
    state.clock.advance(simMs(20), 1, epochMs(t));
    system.update(context);
  };
  const colony = aphids.byPlant(0);
  if (!colony) throw new Error('a colony expected');
  return { aphids, colony, at };
}

describe('AphidSystem', () => {
  it('brings the aphids up to the start of the garden time slot it runs in', () => {
    const { colony, at } = garden();
    at(T0);
    expect(colony.worldMs).toBe(Math.floor(T0 / SLOT) * SLOT);
    // Within the same slot nothing changes; the next slot brings its honeydew.
    at(T0 + 1_000);
    expect(colony.honeydewMg).toBe(0);
    at(T0 + SLOT);
    expect(colony.honeydewMg).toBeGreaterThan(0);
  });

  it('counts the tenders against what the colony wants', () => {
    // A pool too large to fill.
    const open = { ...APHID_BALANCE, poolMaxMg: 1e9 };
    const alone = garden(0, open);
    const tended = garden(10, open);
    for (const g of [alone, tended]) {
      g.at(T0);
      g.at(T0 + MS_PER_HOUR);
    }
    expect(tended.colony.honeydewMg / alone.colony.honeydewMg).toBeCloseTo(
      APHID_BALANCE.tendedFactor,
      6,
    );
  });

  it('tells the view when a whole aphid more is to be seen', () => {
    const { aphids, at } = garden();
    at(T0);
    const version = aphids.version;
    at(T0 + SLOT);
    expect(aphids.version).toBe(version);
    at(T0 + 24 * MS_PER_HOUR);
    expect(aphids.version).toBeGreaterThan(version);
  });

  it('does nothing without a garden', () => {
    const state = createState(3);
    const system = new AphidSystem(APHID_BALANCE, NO_TENDING);
    expect(() =>
      system.update({
        state,
        events: new RecordingSink(),
        tick: 0,
        simMs: simMs(0),
        bioMs: bioMs(0),
        wallMs: epochMs(0),
        dtSim: simMs(0),
        dtBio: bioMs(0),
      }),
    ).not.toThrow();
  });

  describe('settles the new aphid colony (M2-08b)', () => {
    const SETTLING: AphidSettling = { plants: 2, moveAphids: 6, keepAphids: 4 };

    function twoPlants(start: number = APHID_BALANCE.start) {
      const balance: AphidBalance = { ...APHID_BALANCE, start };
      const aphids = AphidColonies.fresh(2, balance, 1);
      const state: SimState = { ...createState(3), aphids, colony: testColony() };
      const system = new AphidSystem(balance, NO_TENDING, SETTLING);
      const context: SystemContext = {
        state,
        events: new RecordingSink(),
        tick: 0,
        simMs: simMs(0),
        bioMs: bioMs(0),
        wallMs: epochMs(0),
        dtSim: simMs(0),
        dtBio: bioMs(0),
      };
      let t = T0;
      const run = (ms: number = SLOT) => {
        t += ms;
        state.clock.advance(simMs(20), 1, epochMs(t));
        system.update(context);
      };
      const make = () => {
        state.colony?.projects.start('aphidColony');
        state.colony?.projects.advance(1);
      };
      return { aphids, run, make };
    }

    it('starts the second plant empty, and settles nothing before the upgrade is made', () => {
      const { aphids, run } = twoPlants();
      expect(aphids.colonies.map((c) => c.plant)).toEqual([0]);
      run();
      run(24 * MS_PER_HOUR);
      expect(aphids.byPlant(1)).toBeNull();
    });

    it('carries six aphids over once it is made, known at once, and only once', () => {
      const { aphids, run, make } = twoPlants();
      run();
      const before = aphids.byPlant(0)?.count ?? 0;
      make();
      run();
      const settled = aphids.byPlant(1);
      expect(settled?.count).toBe(6);
      expect(settled?.known).toBe(true);
      // Six fewer, less the slot's growth before they went.
      expect(aphids.byPlant(0)?.count).toBeLessThan(before - 5.9);
      const version = aphids.version;
      run();
      expect(aphids.colonies).toHaveLength(2);
      expect(aphids.version).toBeGreaterThanOrEqual(version);
      // The new colony grows and gives honeydew like the first.
      run(6 * MS_PER_HOUR);
      expect(aphids.byPlant(1)?.count).toBeGreaterThan(6);
      expect(aphids.byPlant(1)?.honeydewMg).toBeGreaterThan(0);
    });

    it('waits while the first plant has too few aphids to give, then carries what it can', () => {
      const { aphids, run, make } = twoPlants(4);
      make();
      run();
      expect(aphids.byPlant(1)).toBeNull();
      // The first colony grows; once it holds 4 + 1, one goes over at least.
      for (let h = 0; h < 48 && !aphids.byPlant(1); h++) run(MS_PER_HOUR);
      expect(aphids.byPlant(1)?.count).toBeGreaterThanOrEqual(1);
      expect(aphids.byPlant(0)?.count).toBeGreaterThanOrEqual(4);
    });
  });
});
