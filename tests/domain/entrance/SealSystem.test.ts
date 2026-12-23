import { ENTRANCE_BALANCE } from '@content/balance/entrance';
import { WEATHER_BALANCE } from '@content/balance/weather';
import { Weather, type WeatherKind } from '@domain/climate/Weather';
import type { DomainEvent } from '@domain/core/DomainEvent';
import { StateHasher } from '@domain/core/StateHasher';
import { EntranceSeal } from '@domain/entrance/EntranceSeal';
import { SealSystem } from '@domain/entrance/SealSystem';
import { SEAL_HANDLERS } from '@domain/entrance/sealCommandHandlers';
import { TemporaryDirectives } from '@domain/notes/TemporaryDirectives';
import type { SimState } from '@domain/sim/SimState';
import type { SystemContext } from '@domain/sim/SimSystem';
import { describe, expect, it } from 'vitest';

/** The nest entrance sealed and opened (MS-07, ADR-0073). */
const HOUR = WEATHER_BALANCE.slotMs;
const MIN = 60_000;
const T0 = 1000 * HOUR;
const AWAY_MS = 30_000;

function world(outside = 0) {
  const temporary = new TemporaryDirectives(null);
  const weather = new Weather(null, WEATHER_BALANCE.historySlots);
  const clock = { worldMs: T0 };
  const state = { temporary, weather, clock } as unknown as SimState;
  const events: DomainEvent[] = [];
  const crowd = { outside };
  const system = new SealSystem({
    times: ENTRANCE_BALANCE,
    hourMs: HOUR,
    awayStepMs: AWAY_MS,
    outside: () => crowd.outside,
  });
  const weatherAt = (ms: number, kind: WeatherKind) => {
    const slot = Math.floor(ms / HOUR);
    for (let s = (weather.slot ?? slot - 1) + 1; s <= slot; s++) weather.enter(s, kind, s * HOUR);
  };
  weatherAt(T0, 'clear');
  /** Runs to garden time `ms` in steps of `stepMs` (the weather stays as it is). */
  const runTo = (ms: number, stepMs = 1000) => {
    while (clock.worldMs < ms) {
      clock.worldMs = Math.min(ms, clock.worldMs + stepMs);
      weatherAt(clock.worldMs, weather.kind);
      const context = { state, events: { emit: (e: DomainEvent) => events.push(e) } };
      system.update({ ...context, dtSim: stepMs } as unknown as SystemContext);
    }
  };
  const send = (sealed: boolean) => {
    const command = { type: 'SealEntrance', sealed } as const;
    const refused = SEAL_HANDLERS.SealEntrance.validate(state, command);
    if (refused === null) SEAL_HANDLERS.SealEntrance.apply(state, command, { emit: () => {} });
    return refused;
  };
  return { seal: temporary.seal, clock, crowd, events, runTo, send, weatherAt, weather };
}

describe('SealSystem', () => {
  it('waits for those outside, fills the hole, then digs it open an hour after', () => {
    const w = world(3);
    expect(w.send(true)).toBeNull();
    expect(w.seal.phase).toBe('closing');
    expect(w.seal.keepsIn).toBe(true);
    w.runTo(T0 + 2 * MIN);
    expect(w.seal.fillFromMs).toBeNull();
    w.crowd.outside = 0;
    w.runTo(T0 + 3 * MIN);
    const from = w.seal.fillFromMs ?? 0;
    expect(from).toBeGreaterThan(T0 + 2 * MIN);
    w.runTo(from + ENTRANCE_BALANCE.fillMs + 1000);
    expect(w.seal.phase).toBe('sealed');
    expect(w.seal.shut).toBe(true);
    expect(w.events.map(({ type }) => type)).toEqual(['EntranceSealed']);
    const sealedAt = w.seal.sinceMs;
    w.runTo(sealedAt + ENTRANCE_BALANCE.autoOpenMs + 1000);
    expect(w.seal.phase).toBe('opening');
    w.runTo(sealedAt + ENTRANCE_BALANCE.autoOpenMs + ENTRANCE_BALANCE.openMs + 1000);
    expect(w.seal.phase).toBe('open');
    expect(w.events.map(({ type }) => type)).toEqual(['EntranceSealed', 'EntranceOpened']);
  });

  it('fills it anyway once those outside are waited for long enough', () => {
    const w = world(5);
    w.send(true);
    w.runTo(T0 + ENTRANCE_BALANCE.waitMs + ENTRANCE_BALANCE.fillMs + 1000);
    expect(w.seal.phase).toBe('sealed');
    expect(w.seal.sinceMs).toBe(T0 + ENTRANCE_BALANCE.waitMs + ENTRANCE_BALANCE.fillMs);
  });

  it('keeps it sealed while it rains, and opens it an hour after the last rain', () => {
    const w = world();
    w.send(true);
    w.runTo(T0 + 10 * MIN);
    expect(w.seal.phase).toBe('sealed');
    w.weatherAt(T0 + HOUR, 'rain');
    w.runTo(T0 + 3 * HOUR - 1000);
    expect(w.seal.phase).toBe('sealed');
    w.weatherAt(T0 + 3 * HOUR, 'clear');
    w.runTo(T0 + 3 * HOUR + ENTRANCE_BALANCE.autoOpenMs - MIN);
    expect(w.seal.phase).toBe('sealed');
    w.runTo(T0 + 3 * HOUR + ENTRANCE_BALANCE.autoOpenMs + MIN);
    expect(w.seal.phase).toBe('opening');
    expect(w.seal.sinceMs).toBe(T0 + 3 * HOUR + ENTRANCE_BALANCE.autoOpenMs);
  });

  it('ends where it would in short steps after one long step', () => {
    const short = world();
    const long = world();
    for (const w of [short, long]) w.send(true);
    short.runTo(T0 + 2 * HOUR);
    long.runTo(T0 + 2 * HOUR, 2 * HOUR);
    expect(long.seal.phase).toBe('open');
    expect(short.seal.phase).toBe('open');
    expect(Math.abs(long.seal.sinceMs - short.seal.sinceMs)).toBeLessThanOrEqual(1000);
  });

  it('lets the player open it, or call the closing off, and refuses what changes nothing', () => {
    const w = world(2);
    expect(w.send(false)).toBe('no-change');
    w.send(true);
    expect(w.send(true)).toBe('no-change');
    expect(w.send(false)).toBeNull();
    expect(w.seal.phase).toBe('open');
    w.crowd.outside = 0;
    w.send(true);
    w.runTo(T0 + 10 * MIN);
    expect(w.send(false)).toBeNull();
    expect(w.seal.phase).toBe('opening');
    expect(w.send(true)).toBeNull();
    expect(w.seal.phase).toBe('closing');
  });

  it('round-trips through its data, and hashes its phase', () => {
    const seal = new EntranceSeal();
    const hash = (s: EntranceSeal) => new StateHasher().add(s).digest();
    const open = hash(seal);
    seal.enter('closing', 5);
    seal.fillFrom(9);
    expect(hash(seal)).not.toBe(open);
    expect(new EntranceSeal(seal.data()).data()).toEqual({
      phase: 'closing',
      sinceMs: 5,
      fillFromMs: 9,
      byColony: false,
      autoOff: false,
      heldOff: false,
      rainSealed: false,
      forWinter: false,
    });
  });
});
