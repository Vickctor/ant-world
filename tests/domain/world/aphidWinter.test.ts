import { APHID_BALANCE } from '@content/balance/aphids';
import { SEASON_BALANCE } from '@content/balance/seasons';
import { bioMs, epochMs, MS_PER_DAY, MS_PER_HOUR, simMs } from '@domain/core/units';
import type { SimState } from '@domain/sim/SimState';
import type { SystemContext } from '@domain/sim/SimSystem';
import { FixedOffsetCalendar } from '@domain/time/Calendar';
import { SeasonClock } from '@domain/time/SeasonClock';
import { AphidCold } from '@domain/world/AphidCold';
import { AphidColonies, type AphidLot } from '@domain/world/AphidColony';
import { AphidSystem } from '@domain/world/AphidSystem';
import { describe, expect, it } from 'vitest';
import { createState, RecordingSink } from '../../support/testSimulation';

const WINTER = APHID_BALANCE.winter;
const OCTOBER_20 = Date.UTC(2027, 9, 20);
const APRIL_1 = Date.UTC(2027, 3, 1);

/** The garden's aphids on the player's real calendar, from `startMs` on, with what it told. */
function garden(
  startMs: number,
  saved: { count: number; eggs: number; stored?: number } = { count: 30, eggs: 0 },
) {
  const aphids = new AphidColonies([
    { plant: 0, honeydewMg: 0, known: true, worldMs: startMs, stored: 0, ...saved },
  ]);
  const real = new SeasonClock(
    new FixedOffsetCalendar(),
    { mode: 'real', originMs: 0 },
    null,
    SEASON_BALANCE,
  );
  const state: SimState = { ...createState(3), aphids, season: real };
  const system = new AphidSystem(APHID_BALANCE, { tendersAt: () => 0 });
  const events = new RecordingSink();
  const context: SystemContext = {
    state,
    events,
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
  return { colony, at, events: events.events };
}

describe('the aphids’ winter (M4-02b)', () => {
  it('grows them only from 5 °C, lays eggs in the autumn cold, hatches them in the spring', () => {
    const cold = new AphidCold(WINTER);
    const lot: AphidLot = { lossPerMs: 0, honeydewFactor: 1 };
    cold.fill(lot, 3, 300);
    expect(lot.growth).toBe(0);
    expect(lot.layPerMs).toBeCloseTo(WINTER.layPerDay / MS_PER_DAY, 15);
    expect(lot.lossPerMs).toBe(lot.layPerMs);
    // The same cold in the spring only stops their growth.
    const spring: AphidLot = { lossPerMs: 0, honeydewFactor: 1 };
    cold.fill(spring, 3, 80);
    expect([spring.growth, spring.layPerMs, spring.lossPerMs]).toEqual([0, 0, 0]);
    cold.fill(spring, 20, 80);
    expect(spring.growth).toBe(1);
    expect(cold.hatches(15, 100)).toBe(true);
    expect(cold.hatches(10, 100)).toBe(false);
    // A mild autumn day hatches nothing.
    expect(cold.hatches(15, 290)).toBe(false);
  });

  it('turns a colony into its eggs by the end of October', () => {
    const { colony, at, events } = garden(OCTOBER_20);
    for (let day = 1; day <= 14; day++) at(OCTOBER_20 + day * MS_PER_DAY);
    expect(colony.count).toBe(0);
    expect(colony.eggs).toBeGreaterThan(5);
    expect(events).toContainEqual({
      type: 'AphidEggsLaid',
      plant: 0,
      eggs: Math.round(colony.eggs),
    });
  });

  it('lays as many eggs in one long step as hour by hour', () => {
    const long = garden(OCTOBER_20);
    long.at(OCTOBER_20 + 5 * MS_PER_DAY);
    const short = garden(OCTOBER_20);
    for (let hour = 1; hour <= 5 * 24; hour++) short.at(OCTOBER_20 + hour * MS_PER_HOUR);
    expect(long.colony.eggs).toBeGreaterThan(0);
    expect(long.colony.eggs).toBeCloseTo(short.colony.eggs, 6);
    expect(long.colony.count).toBeCloseTo(short.colony.count, 6);
  });

  it('hatches the surviving eggs on the first warm spring day', () => {
    const { colony, at, events } = garden(APRIL_1, { count: 0, eggs: 30 });
    at(APRIL_1 + 30 * MS_PER_DAY);
    expect(colony.eggs).toBe(0);
    expect(colony.count).toBeGreaterThan(30 * WINTER.hatchShare);
    expect(events.filter((event) => event.type === 'AphidsHatched')).toEqual([
      { type: 'AphidsHatched', plant: 0, count: 15 },
    ]);
  });
});
