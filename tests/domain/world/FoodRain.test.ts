import { FOOD_BALANCE } from '@content/balance/food';
import { WATER_BALANCE, WEATHER_BALANCE } from '@content/balance/weather';
import type { Weather, WeatherKind } from '@domain/climate/Weather';
import { SeededRng } from '@domain/core/SeededRng';
import { bioMs, epochMs, MS_PER_HOUR, simMs } from '@domain/core/units';
import type { SimState } from '@domain/sim/SimState';
import type { SystemContext } from '@domain/sim/SimSystem';
import type { FoodKind } from '@domain/world/FoodItem';
import {
  DRY_SLOT,
  FOOD_IDS_PER_SLOT,
  type FoodBalance,
  FoodSpawner,
} from '@domain/world/FoodSpawner';
import { FoodSystem } from '@domain/world/FoodSystem';
import { SurfaceFood } from '@domain/world/SurfaceFood';
import { describe, expect, it } from 'vitest';
import { newWeather } from '../../support/climateFixtures';
import { EVERY_SLOT, GROUND } from '../../support/foodFixtures';
import { createState, RecordingSink } from '../../support/testSimulation';

const HOUR = WEATHER_BALANCE.slotMs;
/** The start of a garden hour. */
const H0 = Math.ceil(1_800_000_000_000 / HOUR);
const RAIN = {
  ...WATER_BALANCE,
  weatherSlotMs: HOUR,
  afterRainHours: WATER_BALANCE.afterRain.hours,
};

/** A garden with food and weather; `script` gives each hour's weather. */
function garden(
  script: (hour: number) => WeatherKind,
  balance: FoodBalance = FOOD_BALANCE,
  seed = 5,
) {
  const spawner = new FoodSpawner(seed, GROUND, balance, WATER_BALANCE);
  const system = new FoodSystem(spawner, balance, RAIN);
  const food = new SurfaceFood();
  const weather: Weather = newWeather();
  const state: SimState = { ...createState(seed), food, weather };
  const sink = new RecordingSink();
  const context: SystemContext = {
    state,
    events: sink,
    tick: 0,
    simMs: simMs(0),
    bioMs: bioMs(0),
    wallMs: epochMs(0),
    dtSim: simMs(0),
    dtBio: bioMs(0),
  };
  const at = (t: number) => {
    const hour = Math.floor(t / HOUR);
    for (let h = (weather.slot ?? hour - 1) + 1; h <= hour; h++)
      weather.enter(h, script(h), h * HOUR);
    state.clock.advance(simMs(20), 1, epochMs(t));
    system.update(context);
  };
  return { spawner, food, sink, at };
}

describe('the rain and the garden’s food', () => {
  it('brings rain drops instead of food while it rains', () => {
    const rainy = (h: number) => (h >= H0 + 2 && h < H0 + 4 ? 'rain' : 'clear');
    const { sink, at } = garden(rainy, EVERY_SLOT);
    for (let t = H0 * HOUR; t <= (H0 + 6) * HOUR; t += 60_000) at(t);
    const appeared = sink.events.flatMap((e) => (e.type === 'FoodAppeared' ? [e] : []));
    const slotMs = EVERY_SLOT.slotMs;
    const hourOf = (id: number) => Math.floor((Math.floor(id / FOOD_IDS_PER_SLOT) * slotMs) / HOUR);
    const inRain = appeared.filter((e) => rainy(hourOf(e.id)) === 'rain');
    const dry = appeared.filter((e) => rainy(hourOf(e.id)) !== 'rain');
    expect(inRain.length).toBeGreaterThan(6);
    expect(inRain.every((e) => e.kind === 'water')).toBe(true);
    expect(dry.length).toBeGreaterThan(6);
    expect(dry.some((e) => e.kind === 'water')).toBe(false);
  });

  it('soaks a biscuit half an hour into the rain, and washes honeydew away sooner', () => {
    const { spawner, food, sink, at } = garden((h) => (h === H0 + 2 ? 'rain' : 'clear'));
    const start = H0 * HOUR + 60_000;
    at(start);
    const base = Math.floor(start / FOOD_BALANCE.slotMs) * FOOD_IDS_PER_SLOT;
    const rng = new SeededRng(1);
    const put = (kind: FoodKind, id: number) => {
      const item = spawner.drop(kind, id, start, rng);
      if (!item) throw new Error('a free spot expected');
      food.add(item);
      return item;
    };
    const biscuit = put('biscuit', base + 1);
    const honeydew = put('honeydew', base + 2);
    const rainAt = (H0 + 2) * HOUR;
    for (let t = start; t < rainAt + 0.2 * MS_PER_HOUR; t += 30_000) at(t);
    expect(food.byId(honeydew.id)).not.toBeNull();
    for (let t = rainAt + 0.2 * MS_PER_HOUR; t < rainAt + 0.45 * MS_PER_HOUR; t += 30_000) at(t);
    expect(food.byId(honeydew.id)).toBeNull();
    expect(biscuit.spoiled).toBe(false);
    for (let t = rainAt + 0.45 * MS_PER_HOUR; t < rainAt + 0.6 * MS_PER_HOUR; t += 30_000) at(t);
    expect(biscuit.spoiled).toBe(true);
    expect(sink.events).toContainEqual({ type: 'FoodSpoiled', id: biscuit.id, kind: 'biscuit' });
  });

  it('leaves food that came after the rain alone', () => {
    const { spawner, food, at } = garden((h) => (h === H0 ? 'rain' : 'clear'));
    const later = (H0 + 2) * HOUR + 60_000;
    at(H0 * HOUR + 1);
    at(later);
    const id = Math.floor(later / FOOD_BALANCE.slotMs) * FOOD_IDS_PER_SLOT + 1;
    const biscuit = spawner.drop('biscuit', id, later, new SeededRng(2));
    if (!biscuit) throw new Error('a free spot expected');
    food.add(biscuit);
    at(later + MS_PER_HOUR);
    expect(biscuit.spoiled).toBe(false);
  });

  it('brings more insects in the hours after rain', () => {
    const spawner = new FoodSpawner(9, GROUND, EVERY_SLOT, WATER_BALANCE);
    const share = (afterRain: boolean) => {
      let insects = 0;
      const n = 4_000;
      for (let slot = 0; slot < n; slot++) {
        const item = spawner.draw(
          2_000_000 + slot,
          afterRain ? { raining: false, afterRain } : DRY_SLOT,
        );
        if (item?.kind === 'insect') insects++;
      }
      return insects / n;
    };
    expect(share(true)).toBeGreaterThan(share(false) * 1.8);
    expect(spawner.draw(2_000_000, { raining: true, afterRain: false })).toBeNull();
  });

  it('gives rain drops the slot’s last ids, out of the debug drops’ way', () => {
    const spawner = new FoodSpawner(9, GROUND, EVERY_SLOT, WATER_BALANCE);
    const out = [] as ReturnType<FoodSpawner['draw']>[];
    let slot = 2_000_000;
    // A slot with both drops.
    for (; ; slot++) {
      out.length = 0;
      if (spawner.drops(slot, out as never) === WATER_BALANCE.drops.perSlot) break;
    }
    const ids = out.map((item) => item?.id);
    expect(ids).toEqual([slot * FOOD_IDS_PER_SLOT + 7, slot * FOOD_IDS_PER_SLOT + 6]);
  });
});
