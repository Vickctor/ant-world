import { GameContainer } from '@app/GameContainer';
import { BROOD_BALANCE } from '@content/balance/brood';
import { COLONY_ROOM } from '@content/balance/colony';
import { NEEDS_BALANCE } from '@content/balance/needs';
import { SEASON_BALANCE } from '@content/balance/seasons';
import { TIME_BALANCE } from '@content/balance/time';
import { WEATHER_BALANCE } from '@content/balance/weather';
import { ANT_NAMES_HU } from '@content/names/antNames';
import { LASIUS_NIGER } from '@content/species/lasiusNiger';
import { WEATHER_KINDS, type WeatherKind } from '@domain/climate/Weather';
import { WeatherChain } from '@domain/climate/WeatherChain';
import type { Colony } from '@domain/colony/Colony';
import { ColonyHatchery } from '@domain/colony/Hatchery';
import { NameGenerator } from '@domain/colony/NameGenerator';
import { NeedsEvaluator } from '@domain/colony/NeedsEvaluator';
import { NestRoom } from '@domain/colony/NestRoom';
import { SeededRng } from '@domain/core/SeededRng';
import { bioMs, MS_PER_DAY, mg } from '@domain/core/units';
import { BroodDevelopment } from '@domain/rules/BroodDevelopment';
import { Metabolism } from '@domain/rules/Metabolism';
import { QueenLaying } from '@domain/rules/QueenLaying';
import { ANT_CASTE_QUEEN, ANT_CLIP_LAY, SNAPSHOT_VISUAL_BYTES } from '@domain/sim/RenderSnapshot';
import { REGION_NEST } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { testColony } from '../support/colonyFixtures';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { ruleContext, SPECIES } from '../support/ruleFixtures';

/**
 * The young, end to end (M2-01, ADR-0031). From egg to worker takes 2–3 real days at the
 * normal tempo: the colony's rules run in real minutes under the garden's weather, as the
 * weather chain draws it hour by hour, the stores kept up as the foragers would. Live, a pupa
 * hatches into a worker with a name of its own, who joins the work.
 */
const BIO_SCALE = TIME_BALANCE.phases.established.bioScale;
const STAGE_DAYS = LASIUS_NIGER.brood.stageDays;
const TOTAL_BIO_DAYS = STAGE_DAYS.egg + STAGE_DAYS.larva + STAGE_DAYS.pupa;
const FULL_DAYS = NEEDS_BALANCE.fullBioDays;
const FPS = 60;
const SLOW_MS = 120_000;

/** Real days from the first egg to the first worker under weather seed `seed`. */
function eggToWorker(seed: number): number {
  const colony: Colony = testColony(seed);
  const needs = new NeedsEvaluator(SPECIES, NEEDS_BALANCE);
  const rules = [
    new Metabolism(),
    new QueenLaying(BROOD_BALANCE, new NestRoom(null, COLONY_ROOM), needs),
    new BroodDevelopment(
      new ColonyHatchery(new NameGenerator(ANT_NAMES_HU, new SeededRng(seed)), 1000),
    ),
  ];
  const context = ruleContext(colony, {
    weather: 'clear',
    nestMoisture: 0.6,
    broodMoisture: 0.6,
    zoneMoisture: new Float64Array(0),
  });
  const climate = context.climate as { weather: WeatherKind };
  const chain = new WeatherChain(seed, WEATHER_BALANCE);
  const step = bioMs(60_000 * BIO_SCALE);
  let firstEgg = -1;
  for (let minute = 0; minute < 6 * 24 * 60; minute++) {
    if (minute % 60 === 0) {
      const slot = minute / 60;
      climate.weather = slot === 0 ? chain.first(0) : chain.next(climate.weather, slot);
      // The foragers keep the stores full (M1-06): the colony's and the larvae's food.
      for (const resource of ['sugar', 'protein', 'water'] as const) {
        const full = SPECIES.dailyUse(colony.population, colony.brood, resource) * FULL_DAYS;
        const missing = full - colony.stores.amount(resource);
        if (missing > 0) colony.stores.deposit(resource, mg(missing));
      }
    }
    context.bioMs = bioMs(context.bioMs + step);
    for (const rule of rules) rule.apply(context, step);
    if (firstEgg < 0 && colony.brood.size > 0) firstEgg = colony.brood.laidAtOf(0);
    if (context.told.length > 0) {
      const born = colony.population.byId((context.told[0] as { antId: number }).antId)?.bornAt;
      return ((born ?? 0) - firstEgg) / BIO_SCALE / MS_PER_DAY;
    }
  }
  return Number.POSITIVE_INFINITY;
}

describe('brood', () => {
  it('takes an egg to a worker in 2–3 real days at the normal tempo', () => {
    // Under the weather's long-run mix: the mean warmth of the brood chamber.
    let rate = 0;
    const chain = new WeatherChain(1, WEATHER_BALANCE);
    for (const kind of WEATHER_KINDS) {
      rate += chain.share(kind) * SPECIES.thermalRate(SEASON_BALANCE.summerSoilC[kind]);
    }
    const mixDays = TOTAL_BIO_DAYS / rate / BIO_SCALE;
    expect(mixDays).toBeGreaterThan(2);
    expect(mixDays).toBeLessThan(3);
    // And in the garden's weather as it comes, hour by hour.
    const days = [1, 2, 3, 4, 5].map(eggToWorker);
    for (const d of days) {
      expect(d).toBeGreaterThan(2);
      expect(d).toBeLessThan(3);
    }
  });

  it(
    'hatches a worker with a name of its own, who joins the colony’s work',
    () => {
      const clock = new FakeClock();
      const frames = new ManualFrames(clock);
      const game = new GameContainer(
        { seed: 3, phase: 'established', debug: true },
        { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
      );
      game.start();
      frames.frame(0);
      frames.frames(2 * FPS);
      game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
      const hatched: number[] = [];
      game.port.on('AntHatched', (event) => hatched.push(event.antId));
      const before = game.port.query({ type: 'Colony' })?.ants ?? [];
      // A new nest has young of its own (M2-09); three more pupae join them.
      const pupae = game.port.query({ type: 'Brood' })?.pupae ?? 0;
      game.port.send({ type: 'DebugAddBrood', stage: 'pupa', count: 3 });
      game.port.send({ type: 'DebugSetBioScale', scale: TIME_BALANCE.debug.maxBioScale });
      frames.frames(5);
      expect(game.port.query({ type: 'Brood' })?.pupae).toBe(pupae + 3);
      // A pupa's 14 days at the clear sky's warmth, at ×10 000: a little over two minutes.
      for (let s = 0; s < 6 * 60 && hatched.length < 3; s++) frames.frames(FPS);
      expect(hatched).toHaveLength(3);
      game.port.send({ type: 'DebugSetBioScale', scale: null });
      frames.frames(FPS);

      const ants = game.port.query({ type: 'Colony' })?.ants ?? [];
      expect(ants).toHaveLength(before.length + hatched.length);
      const names = new Set(ants.map((ant) => ant.name));
      expect(names.size).toBe(ants.length);
      const newcomers = ants.filter((ant) => hatched.includes(ant.id));
      expect(newcomers).toHaveLength(hatched.length);
      expect(newcomers.every((ant) => ant.caste === 'worker')).toBe(true);

      // The work took them up: each has a slot, starts in the nest, and is drawn.
      const { agents, moves } = game.work.labor;
      expect(agents.count).toBe(ants.length);
      const slots = hatched.map((id) => agents.ids.indexOf(id));
      expect(slots.every((i) => i >= before.length)).toBe(true);
      const start = slots.map((i) => moves.cell[i]);
      expect(slots.every((i) => moves.region[i] === REGION_NEST)).toBe(true);
      expect(game.snapshots.current.antCount).toBe(ants.length);
      for (const id of hatched) {
        expect(game.port.query({ type: 'Ant', id })?.activity).not.toBeNull();
      }
      frames.frames(60 * FPS);
      expect(slots.some((i, k) => moves.cell[i] !== start[k])).toBe(true);
      game.dispose();
    },
    SLOW_MS,
  );

  it('draws the queen laying for a while after she lays, and no worker ever', () => {
    const clock = new FakeClock();
    const frames = new ManualFrames(clock);
    const game = new GameContainer(
      { seed: 5, phase: 'established', debug: true },
      { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
    );
    game.start();
    frames.frame(0);
    frames.frames(FPS);
    const eggs = () => game.port.query({ type: 'Brood' })?.eggs ?? 0;
    const laying = () => {
      const snapshot = game.snapshots.current;
      let queen = false;
      for (let i = 0; i < snapshot.antCount; i++) {
        const v = i * SNAPSHOT_VISUAL_BYTES;
        if (snapshot.antVisual[v + 2] !== ANT_CLIP_LAY) continue;
        expect(snapshot.antVisual[v + 1]).toBe(ANT_CASTE_QUEEN);
        queen = true;
      }
      return queen;
    };
    const before = eggs();
    game.port.send({ type: 'DebugSetBioScale', scale: TIME_BALANCE.debug.maxBioScale });
    let seen = false;
    for (let f = 0; f < 10 * FPS && !seen; f++) {
      frames.frames(1);
      seen = laying();
    }
    expect(eggs()).toBeGreaterThan(before);
    expect(seen).toBe(true);
    game.dispose();
  });
});
