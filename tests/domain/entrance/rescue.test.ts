import { ENTRANCE_BALANCE } from '@content/balance/entrance';
import { WEATHER_BALANCE } from '@content/balance/weather';
import { Weather, type WeatherKind } from '@domain/climate/Weather';
import { Brood, NO_SITE, STAGE_EGG, STAGE_LARVA, STAGE_PUPA } from '@domain/colony/Brood';
import type { DomainEvent } from '@domain/core/DomainEvent';
import { StateHasher } from '@domain/core/StateHasher';
import { BroodRescue } from '@domain/entrance/BroodRescue';
import { RescueDepth } from '@domain/entrance/RescueDepth';
import { RescueSystem } from '@domain/entrance/RescueSystem';
import { rescueCommandHandlers } from '@domain/entrance/rescueCommandHandlers';
import { TemporaryDirectives } from '@domain/notes/TemporaryDirectives';
import type { Command } from '@domain/sim/Command';
import type { SimState } from '@domain/sim/SimState';
import type { SystemContext } from '@domain/sim/SimSystem';
import type { Zone } from '@domain/world/Zone';
import { describe, expect, it } from 'vitest';

/** The rescue of the young (MS-07b, ADR-0075). */
const HOUR = WEATHER_BALANCE.slotMs;
const T0 = 1000 * HOUR;
/** A nest 100 voxels deep whose top 36 the rain running in reaches: y ≥ 63 is shallow. */
const DEPTH = new RescueDepth(100, 36);

const zone = (id: number, purpose: Zone['purpose'], y: number): Zone => ({
  id,
  purpose,
  x: 50,
  y,
  radiusX: 6,
  radiusY: 3,
});
const SHALLOW = zone(0, 'brood', 80);
const DEEP = zone(1, 'brood', 40);
const STORE = zone(2, 'store', 30);

describe('RescueDepth', () => {
  it('tells the chambers the rain reaches from the safe ones', () => {
    expect(DEPTH.shallow(SHALLOW)).toBe(true);
    expect(DEPTH.shallow(DEEP)).toBe(false);
  });

  it('chooses the deepest safe brood chamber, or else the deepest chamber of any purpose', () => {
    expect(DEPTH.target([SHALLOW, DEEP, STORE])).toBe(DEEP.id);
    expect(DEPTH.target([SHALLOW, STORE])).toBe(STORE.id);
    expect(DEPTH.target([SHALLOW])).toBe(SHALLOW.id);
    expect(DEPTH.target([])).toBe(NO_SITE);
  });

  it('sees young lying where the water reaches', () => {
    const brood = new Brood();
    brood.add(STAGE_EGG, 5, 0, DEEP.id);
    expect(DEPTH.inReach(brood, [SHALLOW, DEEP])).toBe(false);
    brood.add(STAGE_LARVA, 2, 0, SHALLOW.id);
    expect(DEPTH.inReach(brood, [SHALLOW, DEEP])).toBe(true);
  });
});

function world() {
  const temporary = new TemporaryDirectives(null);
  const weather = new Weather(null, WEATHER_BALANCE.historySlots);
  const clock = { worldMs: T0 };
  const brood = new Brood();
  brood.add(STAGE_EGG, 10, 0, SHALLOW.id);
  brood.add(STAGE_PUPA, 3, 0, SHALLOW.id);
  for (const stage of [STAGE_EGG, STAGE_LARVA, STAGE_PUPA]) brood.setSite(stage, SHALLOW.id);
  const zones = { list: [SHALLOW, DEEP, STORE] };
  const state = {
    temporary,
    weather,
    clock,
    colony: { brood },
    zones,
  } as unknown as SimState;
  const events: DomainEvent[] = [];
  const sink = { emit: (e: DomainEvent) => events.push(e) };
  const handlers = rescueCommandHandlers(DEPTH);
  const send = (on: boolean) => {
    const command = { type: 'RescueBrood', on } as Extract<Command, { type: 'RescueBrood' }>;
    const refused = handlers.RescueBrood.validate(state, command);
    if (refused === null) handlers.RescueBrood.apply(state, command, sink);
    return refused;
  };
  const rain = { ahead: false };
  const system = new RescueSystem({
    watch: { rainAhead: () => rain.ahead },
    times: ENTRANCE_BALANCE,
    hourMs: HOUR,
  });
  const weatherAt = (ms: number, kind: WeatherKind) => {
    const slot = Math.floor(ms / HOUR);
    for (let s = (weather.slot ?? slot - 1) + 1; s <= slot; s++) weather.enter(s, kind, s * HOUR);
  };
  weatherAt(T0, 'clear');
  const runTo = (ms: number, stepMs = 1000) => {
    while (clock.worldMs < ms) {
      clock.worldMs = Math.min(ms, clock.worldMs + stepMs);
      weatherAt(clock.worldMs, weather.kind);
      system.update({ state, events: sink, dtSim: stepMs } as unknown as SystemContext);
    }
  };
  return { temporary, brood, events, send, runTo, weatherAt, rain, zones };
}

describe('the rescue of the young', () => {
  it('holds every stage in the deepest safe chamber, and puts them back when called off', () => {
    const w = world();
    expect(w.send(false)).toBe('no-change');
    expect(w.send(true)).toBeNull();
    expect(w.send(true)).toBe('no-change');
    expect(w.temporary.rescue?.to).toBe(DEEP.id);
    for (const stage of [STAGE_EGG, STAGE_LARVA, STAGE_PUPA]) {
      expect(w.brood.siteOf(stage)).toBe(DEEP.id);
    }
    expect(w.events).toContainEqual({ type: 'BroodRescueBegan', to: DEEP.id, byColony: false });
    expect(w.send(false)).toBeNull();
    expect(w.temporary.rescue).toBeNull();
    for (const stage of [STAGE_EGG, STAGE_LARVA, STAGE_PUPA]) {
      expect(w.brood.siteOf(stage)).toBe(SHALLOW.id);
    }
    expect(w.events.at(-1)).toEqual({ type: 'BroodRescueEnded' });
  });

  it('refuses a nest without chambers', () => {
    const w = world();
    w.zones.list = [];
    expect(w.send(true)).toBe('not-found');
  });

  it('ends by itself an hour after the rain, and holds while rain falls or comes', () => {
    const w = world();
    w.send(true);
    w.weatherAt(T0 + HOUR, 'rain');
    w.runTo(T0 + 3 * HOUR - 1000);
    expect(w.temporary.rescue).not.toBeNull();
    w.weatherAt(T0 + 3 * HOUR, 'clear');
    w.rain.ahead = true;
    w.runTo(T0 + 4.5 * HOUR);
    expect(w.temporary.rescue).not.toBeNull();
    w.rain.ahead = false;
    w.runTo(T0 + 4.5 * HOUR + 1000);
    expect(w.temporary.rescue).toBeNull();
    expect(w.brood.siteOf(STAGE_EGG)).toBe(SHALLOW.id);
  });

  it('ends an hour after it began when no rain came, the same in one long step', () => {
    const short = world();
    short.send(true);
    short.runTo(T0 + HOUR - 1000);
    expect(short.temporary.rescue).not.toBeNull();
    short.runTo(T0 + HOUR);
    expect(short.temporary.rescue).toBeNull();
    const long = world();
    long.send(true);
    long.runTo(T0 + HOUR, HOUR);
    expect(long.temporary.rescue).toBeNull();
  });

  it('round-trips through its data, and hashes what it holds', () => {
    const brood = new Brood();
    brood.setSite(STAGE_EGG, 2);
    const rescue = BroodRescue.of(brood, 1, T0, true);
    expect(new BroodRescue(rescue.data()).data()).toEqual({
      sinceMs: T0,
      to: 1,
      sites: { egg: 2, larva: NO_SITE, pupa: NO_SITE },
      byColony: true,
    });
    const hash = (r: BroodRescue) => new StateHasher().add(r).digest();
    expect(hash(rescue)).not.toBe(hash(BroodRescue.of(brood, 0, T0, true)));
  });
});
