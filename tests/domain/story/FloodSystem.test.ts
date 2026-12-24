import { STORY_BALANCE } from '@content/balance/story';
import { MOISTURE_BALANCE, WEATHER_BALANCE } from '@content/balance/weather';
import { WORKS_BALANCE } from '@content/balance/works';
import { newStorm, Storm } from '@domain/climate/Storm';
import { bioMs, epochMs, mg, simMs } from '@domain/core/units';
import type { DifficultyId } from '@domain/difficulty/DifficultyPolicy';
import { TemporaryDirectives } from '@domain/notes/TemporaryDirectives';
import type { SimState } from '@domain/sim/SimState';
import { FloodSystem } from '@domain/story/FloodSystem';
import { Earthworks } from '@domain/works/Earthworks';
import { NestZones } from '@domain/world/NestZones';
import type { Zone } from '@domain/world/Zone';
import { describe, expect, it } from 'vitest';
import { newWeather } from '../../support/climateFixtures';
import { testColony } from '../../support/colonyFixtures';
import { POLICIES } from '../../support/ruleFixtures';
import { createState, RecordingSink } from '../../support/testSimulation';

const HOUR = WEATHER_BALANCE.slotMs;
const FROM = 1_000;
const STORE: Zone = { id: 0, purpose: 'store', x: 10, y: 80, radiusX: 7, radiusY: 3 };

/** A cloudburst over a colony of `workers`; `play` runs it through in steps of `stepMs`. */
function flood(
  options: {
    mode?: DifficultyId;
    mild?: boolean;
    sealed?: boolean;
    workers?: number;
    rampart?: number;
  } = {},
) {
  const { mode = 'normal', mild = false, sealed = false, workers = 200 } = options;
  const system = new FloodSystem({
    ...{ seed: 3, difficulty: POLICIES[mode], balance: STORY_BALANCE.cloudburst },
    ...{ hourMs: HOUR, slotMs: MOISTURE_BALANCE.slotMs, bodyMg: 1, reaches: () => true },
  });
  const weather = newWeather();
  const colony = testColony(1, 1, workers);
  const works = new Earthworks(null, WORKS_BALANCE, { x: 0, z: 0 });
  const state: SimState = {
    ...createState(3),
    ...{
      weather,
      colony,
      works,
      temporary: new TemporaryDirectives(null),
      zones: new NestZones([STORE], []),
    },
  };
  const { rampart = 0 } = options;
  if (rampart > 0) works.buildRampart(rampart);
  if (sealed) state.temporary?.seal.enter('sealed', 0);
  weather.storm = new Storm(newStorm(FROM, FROM + 1, mild));
  for (let slot = FROM - 1; slot <= FROM + 2; slot++) weather.enter(slot, 'rain', slot * HOUR);
  colony.stores.deposit('sugar', mg(100));
  const sugar = colony.stores.amount('sugar');
  const sink = new RecordingSink();
  const play = (stepMs: number) => {
    for (let t = FROM * HOUR; t <= (FROM + 2) * HOUR; t += stepMs) {
      state.clock.restore({ tick: 1, simMs: 0, bioMs: 0, wallMs: 0, worldMs: t });
      system.update({
        ...{ state, events: sink, tick: 1, simMs: simMs(0), bioMs: bioMs(0) },
        ...{ wallMs: epochMs(0), dtSim: simMs(1_000), dtBio: bioMs(0) },
      });
    }
    return weather.storm?.data();
  };
  return { play, sink, colony, sugar };
}

describe('FloodSystem', () => {
  it('drowns a few workers and spoils some of the food, never the queen', () => {
    const run = flood();
    const cost = run.play(60_000);
    expect(cost?.over).toBe(true);
    expect(cost?.ants).toBeGreaterThanOrEqual(3);
    expect(cost?.ants).toBeLessThanOrEqual(14);
    expect(run.colony.workers).toBe(200 - (cost?.ants ?? 0));
    expect(run.colony.population.agents.some(({ caste }) => caste === 'queen')).toBe(true);
    const share = 1 - run.colony.stores.amount('sugar') / run.sugar;
    expect(share).toBeCloseTo(STORY_BALANCE.cloudburst.storeShare, 5);
    expect(run.sink.events.at(-1)).toMatchObject({ type: 'CloudburstOver', flooded: true });
  });

  it('costs the same in many short steps and in one long one', () => {
    const short = flood().play(30_000);
    const long = flood().play(2 * HOUR);
    expect(long).toEqual(short);
  });

  it('costs less behind a whole rampart (M8-03)', () => {
    const [bare, walled] = [flood(), flood({ rampart: WORKS_BALANCE.rampart.pellets })];
    bare.play(HOUR / 6);
    walled.play(HOUR / 6);
    expect(walled.colony.workers).toBeGreaterThan(bare.colony.workers);
  });

  it('costs nothing behind a sealed entrance', () => {
    const run = flood({ sealed: true });
    expect(run.play(60_000)).toMatchObject({ floodedSlots: 0, ants: 0, sugarMg: 0, over: true });
    expect(run.sink.events).toEqual([
      { type: 'CloudburstOver', flooded: false, ants: 0, sugarMg: 0, proteinMg: 0 },
    ]);
  });

  it('kills nobody in kid mode, and takes less of the food', () => {
    const kid = flood({ mode: 'kid' }).play(60_000);
    expect(kid?.ants).toBe(0);
    expect(kid?.sugarMg).toBeGreaterThan(0);
    expect(kid?.sugarMg).toBeLessThan(flood().play(60_000)?.sugarMg ?? 0);
  });

  it('is milder when nobody was there, and spares the last workers', () => {
    const mild = flood({ mild: true }).play(60_000);
    const full = flood().play(60_000);
    expect(mild?.ants).toBeLessThan(full?.ants ?? 0);
    expect(mild?.sugarMg).toBeLessThan(full?.sugarMg ?? 0);
    const few = flood({ workers: 3 });
    few.play(60_000);
    expect(few.colony.workers).toBe(3);
  });
});
