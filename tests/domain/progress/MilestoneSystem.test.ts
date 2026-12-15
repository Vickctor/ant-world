import { APHID_BALANCE } from '@content/balance/aphids';
import { STAMP_BOOK } from '@content/balance/stamps';
import { WEATHER_BALANCE } from '@content/balance/weather';
import { Weather, type WeatherKind } from '@domain/climate/Weather';
import { STAGE_PUPA } from '@domain/colony/Brood';
import { bioMs, epochMs, MS_PER_DAY, simMs } from '@domain/core/units';
import { MilestoneSystem } from '@domain/progress/MilestoneSystem';
import { MilestoneTracker } from '@domain/progress/MilestoneTracker';
import { ObservationLog } from '@domain/progress/ObservationLog';
import { STAMP_IDS, type StampId } from '@domain/progress/Stamp';
import type { SimState } from '@domain/sim/SimState';
import type { SystemContext } from '@domain/sim/SimSystem';
import { AphidColonies } from '@domain/world/AphidColony';
import { describe, expect, it } from 'vitest';
import { at, noteState } from '../../support/noteFixtures';
import { RecordingSink } from '../../support/testSimulation';

/** The starting colony in a garden with one plant's aphids, its journal not begun. */
function setup(options: { kind?: WeatherKind; workers?: number } = {}) {
  const state: SimState = {
    ...noteState(options),
    aphids: AphidColonies.fresh(1, APHID_BALANCE),
    progress: new MilestoneTracker(),
  };
  const system = new MilestoneSystem(STAMP_BOOK);
  const sink = new RecordingSink();
  const run = () =>
    system.update({
      state,
      events: sink,
      tick: 0,
      simMs: simMs(0),
      bioMs: bioMs(0),
      wallMs: epochMs(state.clock.wallMs),
      dtSim: simMs(0),
      dtBio: bioMs(0),
    } satisfies SystemContext);
  const earned = () => state.progress?.earned.map((stamp) => stamp.id) ?? [];
  const colony = state.colony;
  if (!colony) throw new Error('a colony');
  return { state, colony, run, earned, sink };
}

/** Sets the weather now to `kind`. */
function weather(state: SimState, kind: WeatherKind): void {
  const saved = state.weather?.save();
  if (!saved) throw new Error('weather');
  (state as { weather: Weather }).weather = new Weather(
    { ...saved, kind },
    WEATHER_BALANCE.historySlots,
  );
}

describe('MilestoneSystem', () => {
  it('has a stamp for every id, in the journal’s order', () => {
    expect(STAMP_BOOK.map((stamp) => stamp.id)).toEqual([...STAMP_IDS]);
  });

  it('begins the journal at the first step, and a new colony has no stamp yet', () => {
    const { state, run, earned } = setup();
    run();
    expect(state.progress?.sinceWorldMs).toBe(state.clock.worldMs);
    expect(earned()).toEqual([]);
  });

  it('stamps the young: the first egg, the first pupa, the first worker hatched', () => {
    const { colony, run, earned, sink } = setup();
    colony.brood.lay(3, 0, 1, 1);
    run();
    expect(earned()).toEqual(['firstEgg']);
    colony.brood.add(STAGE_PUPA, 1, 0, 1);
    run();
    colony.record.hatch(13);
    run();
    expect(earned()).toEqual(['firstEgg', 'firstPupa', 'firstWorker']);
    expect(sink.events.map((event) => event.type)).toEqual([
      'StampEarned',
      'StampEarned',
      'StampEarned',
    ]);
  });

  it('counts a hatched worker as proof of the egg and the pupa before it', () => {
    const { colony, run, earned } = setup();
    colony.record.hatch(13);
    run();
    expect(earned()).toEqual(['firstEgg', 'firstPupa', 'firstWorker']);
  });

  it('stamps the colony’s size by the most workers it had', () => {
    const { run, earned } = setup({ workers: 60 });
    run();
    expect(earned()).toEqual(['workers25', 'workers50']);
  });

  it('stamps the garden: aphids the scouts found, and the foods the colony tasted', () => {
    const { state, run, earned } = setup();
    state.aphids?.byPlant(0)?.discover();
    state.progress?.taste('apple');
    state.progress?.taste('water');
    run();
    expect(earned()).toEqual(['aphids', 'apple']);
  });

  it('stamps a rain once it is over, not while it falls', () => {
    const { state, run, earned } = setup({ kind: 'rain' });
    run();
    expect(state.progress?.raining).toBe(true);
    expect(earned()).toEqual([]);
    weather(state, 'overcast');
    run();
    expect(earned()).toEqual(['rain']);
    expect(state.progress?.raining).toBe(false);
  });

  it('stamps a day, a week and a month of the garden’s time', () => {
    const { state, run, earned } = setup();
    run();
    const since = state.clock.worldMs;
    at(state, since + MS_PER_DAY - 1);
    run();
    expect(earned()).toEqual([]);
    at(state, since + 7 * MS_PER_DAY);
    run();
    expect(earned()).toEqual(['day', 'week']);
    at(state, since + 30 * MS_PER_DAY);
    run();
    expect(earned()).toEqual(['day', 'week', 'month']);
  });

  it('gives nothing to a colony with no ant left', () => {
    const { state, colony, run, earned } = setup();
    for (const ant of [...colony.population.agents]) colony.population.remove(ant.id);
    colony.record.hatch(1);
    run();
    expect(earned()).toEqual([]);
    expect(state.progress?.sinceWorldMs).toBeNull();
  });

  it('keeps each stamp’s earning time', () => {
    const { state, run } = setup();
    run();
    state.progress?.taste('seeds');
    at(state, state.clock.worldMs + 3 * 60_000);
    run();
    const seeds = state.progress?.earned.find((stamp) => stamp.id === ('seeds' as StampId));
    expect(seeds?.worldMs).toBe(Math.floor(state.clock.worldMs / 60_000) * 60_000);
  });

  it('stamps the player’s first, fifth and fifteenth observation (M2-07b)', () => {
    const { state, run, earned } = setup();
    const log = new ObservationLog(null, 3);
    (state as { observations: ObservationLog | null }).observations = log;
    run();
    expect(earned()).not.toContain('observed1');
    const ids = ['rest', 'doze', 'scout', 'feedQueen', 'tendAphids'] as const;
    ids.forEach((id, k) => {
      log.open(0, id);
      log.make(0, k * 60_000, 0, new RecordingSink(), 1);
      run();
      if (k === 0) expect(earned()).toContain('observed1');
    });
    expect(earned()).toContain('observed5');
    expect(earned()).not.toContain('observed15');
  });
});
