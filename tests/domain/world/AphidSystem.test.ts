import { APHID_BALANCE } from '@content/balance/aphids';
import { bioMs, epochMs, MS_PER_HOUR, simMs } from '@domain/core/units';
import type { SimState } from '@domain/sim/SimState';
import type { SystemContext } from '@domain/sim/SimSystem';
import { type AphidBalance, AphidColonies } from '@domain/world/AphidColony';
import { AphidSystem, NO_TENDING } from '@domain/world/AphidSystem';
import { describe, expect, it } from 'vitest';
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
});
