import { APHID_BALANCE } from '@content/balance/aphids';
import { Weather } from '@domain/climate/Weather';
import { bioMs, epochMs, MS_PER_HOUR, simMs } from '@domain/core/units';
import type { SimState } from '@domain/sim/SimState';
import type { SystemContext } from '@domain/sim/SimSystem';
import { type AphidBalance, AphidColonies } from '@domain/world/AphidColony';
import { AphidSystem, NO_TENDING } from '@domain/world/AphidSystem';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { createState, RecordingSink } from '../../support/testSimulation';

const SLOT = APHID_BALANCE.slotMs;
/** A garden time inside a slot, not on its edge. */
const T0 = 1_800_000_123_456;

const QUIET = {
  events: new RecordingSink(),
  tick: 0,
  simMs: simMs(0),
  bioMs: bioMs(0),
  wallMs: epochMs(0),
  dtSim: simMs(0),
  dtBio: bioMs(0),
};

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

  describe('in rain', () => {
    const HOUR0 = Math.ceil(T0 / MS_PER_HOUR);
    /** A garden with two hours of rain after a fair one, its barn `share` built. */
    function showers(share: number, stepMs: number) {
      const open = { ...APHID_BALANCE, poolMaxMg: 1e9 };
      const aphids = new AphidColonies([
        {
          plant: 0,
          count: 40,
          honeydewMg: 0,
          known: true,
          worldMs: HOUR0 * MS_PER_HOUR,
          eggs: 0,
          stored: 0,
        },
      ]);
      const colony = testColony();
      if (share > 0) {
        colony.projects.start('aphidBarn');
        colony.projects.advance(share);
      }
      const weather = new Weather(null, 48);
      const state: SimState = { ...createState(3), aphids, colony, weather };
      const system = new AphidSystem(open, NO_TENDING);
      const end = (HOUR0 + 3) * MS_PER_HOUR;
      for (let t = HOUR0 * MS_PER_HOUR; t <= end; t += stepMs) {
        for (let h = weather.slot === null ? HOUR0 : weather.slot + 1; h * MS_PER_HOUR <= t; h++) {
          weather.enter(h, h === HOUR0 ? 'clear' : h < HOUR0 + 3 ? 'rain' : 'clear', t);
        }
        state.clock.advance(simMs(20), 1, epochMs(t));
        system.update({ ...QUIET, state });
      }
      const herd = aphids.byPlant(0);
      return { count: herd?.count ?? 0, honeydew: herd?.honeydewMg ?? 0 };
    }

    it('washes some off, far fewer under the finished barn, and the barn gives more honeydew', () => {
      const bare = showers(0, 60_000);
      const half = showers(0.5, 60_000);
      const under = showers(1, 60_000);
      // Two hours of 15% each.
      expect(bare.count / 40).toBeGreaterThan(0.68);
      expect(bare.count / 40).toBeLessThan(0.76);
      expect(under.count).toBeGreaterThan(38);
      expect(half.count).toBeGreaterThan(bare.count);
      expect(half.count).toBeLessThan(under.count);
      expect(under.honeydew).toBeGreaterThan(bare.honeydew * 1.2);
    });

    it('comes out the same however long the steps: each hour with its own weather', () => {
      const often = showers(0.5, 60_000);
      const once = showers(0.5, 3 * MS_PER_HOUR);
      expect(once.count).toBeCloseTo(often.count, 8);
      expect(once.honeydew).toBeCloseTo(often.honeydew, 6);
    });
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
});
