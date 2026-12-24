import { ENTRANCE_BALANCE } from '@content/balance/entrance';
import { WEATHER_BALANCE } from '@content/balance/weather';
import { Weather, type WeatherKind } from '@domain/climate/Weather';
import { WeatherChain } from '@domain/climate/WeatherChain';
import { Brood, STAGE_EGG } from '@domain/colony/Brood';
import { COLONY_RULE_HANDLERS } from '@domain/colonyRules/colonyRuleCommandHandlers';
import type { DomainEvent } from '@domain/core/DomainEvent';
import { AutoSealSystem } from '@domain/entrance/AutoSealSystem';
import { EntranceWatch } from '@domain/entrance/EntranceWatch';
import { RescueDepth } from '@domain/entrance/RescueDepth';
import { rescueCommandHandlers } from '@domain/entrance/rescueCommandHandlers';
import { SealSystem } from '@domain/entrance/SealSystem';
import { SEAL_HANDLERS } from '@domain/entrance/sealCommandHandlers';
import { TemporaryDirectives } from '@domain/notes/TemporaryDirectives';
import type { Command } from '@domain/sim/Command';
import type { SimState } from '@domain/sim/SimState';
import type { SystemContext } from '@domain/sim/SimSystem';
import type { Zone } from '@domain/world/Zone';
import { describe, expect, it } from 'vitest';

/** The self-closing entrance (MS-07b, ADR-0075). */
const HOUR = WEATHER_BALANCE.slotMs;
const MIN = 60_000;
const T0 = 1000 * HOUR;
const AWAY_MS = 30_000;
const DEPTH = new RescueDepth(100, 36);
const zone = (id: number, y: number): Zone => ({
  id,
  purpose: 'brood',
  x: 50,
  y,
  radiusX: 6,
  radiusY: 3,
});

function world({ built = true, youngShallow = true } = {}) {
  const temporary = new TemporaryDirectives(null);
  const weather = new Weather(null, WEATHER_BALANCE.historySlots);
  const clock = { worldMs: T0 };
  const brood = new Brood();
  brood.add(STAGE_EGG, 8, 0, youngShallow ? 0 : 1);
  const projects = { done: (id: string) => built && id === 'autoSeal' };
  const state = {
    temporary,
    weather,
    clock,
    colony: { brood, projects },
    zones: { list: [zone(0, 80), zone(1, 40)] },
  } as unknown as SimState;
  const danger = { rain: false, spider: false };
  const watch = {
    rainAhead: () => danger.rain || weather.kind === 'rain',
    spiderNear: () => danger.spider,
  } as unknown as EntranceWatch;
  const parts = { autoOpenMs: ENTRANCE_BALANCE.autoOpenMs, hourMs: HOUR, awayStepMs: AWAY_MS };
  const auto = new AutoSealSystem({ watch, depth: DEPTH, ...parts });
  const seal = new SealSystem({ times: ENTRANCE_BALANCE, ...parts, outside: () => 0 });
  const events: DomainEvent[] = [];
  const sink = { emit: (e: DomainEvent) => events.push(e) };
  const weatherAt = (ms: number, kind: WeatherKind) => {
    const slot = Math.floor(ms / HOUR);
    for (let s = (weather.slot ?? slot - 1) + 1; s <= slot; s++) weather.enter(s, kind, s * HOUR);
  };
  weatherAt(T0, 'clear');
  const runTo = (ms: number, stepMs = 1000) => {
    while (clock.worldMs < ms) {
      clock.worldMs = Math.min(ms, clock.worldMs + stepMs);
      weatherAt(clock.worldMs, weather.kind);
      const context = { state, events: sink, dtSim: stepMs } as unknown as SystemContext;
      auto.update(context);
      seal.update(context);
    }
  };
  const handlers = { ...SEAL_HANDLERS, ...COLONY_RULE_HANDLERS, ...rescueCommandHandlers(DEPTH) };
  const send = (command: Command) => {
    const handler = handlers[command.type as keyof typeof handlers] as {
      validate(state: SimState, command: Command): string | null;
      apply(state: SimState, command: Command, events: typeof sink): void;
    };
    const refused = handler.validate(state, command);
    if (refused === null) handler.apply(state, command, sink);
    return refused;
  };
  return { entrance: temporary.seal, temporary, danger, events, runTo, weatherAt, send };
}

describe('AutoSealSystem', () => {
  it('does nothing until the upgrade is built', () => {
    const w = world({ built: false });
    w.danger.rain = true;
    w.runTo(T0 + 5 * MIN);
    expect(w.entrance.phase).toBe('open');
    expect(w.send({ type: 'SetAutoSeal', on: false })).toBe('locked');
  });

  it('closes before forecast rain, rescues the shallow young, and opens an hour after it', () => {
    const w = world();
    w.danger.rain = true;
    w.runTo(T0 + 5 * MIN);
    expect(w.entrance.phase).toBe('sealed');
    expect(w.entrance.byColony).toBe(true);
    expect(w.entrance.rainSealed).toBe(true);
    expect(w.temporary.rescue).toMatchObject({ to: 1, byColony: true });
    expect(w.events).toContainEqual({ type: 'EntranceClosingByItself', reason: 'rain' });
    w.danger.rain = false;
    w.weatherAt(T0 + HOUR, 'rain');
    w.runTo(T0 + 2 * HOUR - 1000);
    w.weatherAt(T0 + 2 * HOUR, 'clear');
    w.runTo(T0 + 3 * HOUR - 1000);
    expect(w.entrance.phase).toBe('sealed');
    w.runTo(T0 + 3 * HOUR + ENTRANCE_BALANCE.openMs + 1000);
    expect(w.entrance.phase).toBe('open');
  });

  it('leaves the young where they are when none lie where the water reaches', () => {
    const w = world({ youngShallow: false });
    w.danger.rain = true;
    w.runTo(T0 + MIN);
    expect(w.entrance.keepsIn).toBe(true);
    expect(w.temporary.rescue).toBeNull();
  });

  it('closes against the spider without the young, and opens as soon as it is gone', () => {
    const w = world();
    w.danger.spider = true;
    w.runTo(T0 + 10 * MIN);
    expect(w.entrance.phase).toBe('sealed');
    expect(w.temporary.rescue).toBeNull();
    expect(w.events).toContainEqual({ type: 'EntranceClosingByItself', reason: 'spider' });
    w.danger.spider = false;
    w.runTo(T0 + 10 * MIN + ENTRANCE_BALANCE.openMs + 2000);
    expect(w.entrance.phase).toBe('open');
  });

  it('leaves open what the player opened until the danger is over, then guards again', () => {
    const w = world();
    w.danger.spider = true;
    w.runTo(T0 + 10 * MIN);
    expect(w.send({ type: 'SealEntrance', sealed: false })).toBeNull();
    w.runTo(T0 + 20 * MIN);
    expect(w.entrance.phase).toBe('open');
    w.danger.spider = false;
    w.runTo(T0 + 21 * MIN);
    w.danger.spider = true;
    w.runTo(T0 + 22 * MIN);
    expect(w.entrance.keepsIn).toBe(true);
  });

  it('switched off, hands what it closed over to the player and closes no more', () => {
    const w = world();
    w.danger.spider = true;
    w.runTo(T0 + 10 * MIN);
    expect(w.send({ type: 'SetAutoSeal', on: false })).toBeNull();
    expect(w.send({ type: 'SetAutoSeal', on: false })).toBe('no-change');
    expect(w.entrance.byColony).toBe(false);
    w.danger.spider = false;
    // The player's rule now: an hour after it was sealed.
    w.runTo(T0 + 30 * MIN);
    expect(w.entrance.phase).toBe('sealed');
    w.send({ type: 'SealEntrance', sealed: false });
    w.runTo(T0 + 40 * MIN);
    w.danger.spider = true;
    w.runTo(T0 + 45 * MIN);
    expect(w.entrance.phase).toBe('open');
  });

  it('notes the sealing against rain even before the upgrade, which opens it', () => {
    const w = world({ built: false });
    w.send({ type: 'SealEntrance', sealed: true });
    w.runTo(T0 + 5 * MIN);
    expect(w.entrance.rainSealed).toBe(false);
    w.danger.rain = true;
    w.runTo(T0 + 6 * MIN);
    expect(w.entrance.rainSealed).toBe(true);
  });
});

describe('EntranceWatch', () => {
  it('sees the rain the forecast brings within the hour', () => {
    const chain = new WeatherChain(7, WEATHER_BALANCE);
    const watch = new EntranceWatch({
      chain,
      awayMm: (x, z) => Math.hypot(x, z),
      spiderNearMm: 70,
      gone: () => false,
    });
    const weather = new Weather(null, WEATHER_BALANCE.historySlots);
    const state = { weather, prey: null, clock: { worldMs: 0 } } as unknown as SimState;
    let seen = 0;
    const kinds = ['clear', 'overcast', 'rain', 'overcast'] as const;
    for (let slot = 0; slot < 400; slot++) {
      weather.enter(slot, kinds[slot % kinds.length] ?? 'clear', slot * HOUR);
      const next: WeatherKind[] = ['clear'];
      chain.forecast(weather, next);
      const now = weather.kind === 'rain';
      expect(watch.rainAhead(state)).toBe(now || next[0] === 'rain');
      if (!now && next[0] === 'rain') seen++;
    }
    expect(seen).toBeGreaterThan(0);
    expect(watch.spiderNear(state, true)).toBe(false);
  });
});
