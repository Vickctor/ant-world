import type { LoopSpeed } from '@application/loop/loopTiming';
import type { ChamberSuggestionViewModel } from '@application/presenters/ChamberSuggestionPresenter';
import type { DecisionNoteViewModel } from '@application/presenters/DecisionNotePresenter';
import type { GaugeLevel, GaugesViewModel } from '@application/presenters/GaugesPresenter';
import { type SpeedLoop, SpeedPresenter } from '@application/presenters/SpeedPresenter';
import type { SimulationPort } from '@application/SimulationPort';
import type { DomainEvent } from '@domain/core/DomainEvent';
import { describe, expect, it } from 'vitest';

const RULES = { toldMs: 12_000, famineOverMs: 86_400_000 };

function setup() {
  const time = { wallMs: 1_000, worldMs: 125_000 };
  const loop = {
    paused: false,
    speed: 1 as LoopSpeed,
    setPaused: (paused: boolean) => {
      loop.paused = paused;
    },
    setSpeed: (speed: LoopSpeed) => {
      loop.speed = speed;
    },
  };
  const handlers = new Map<string, (event: DomainEvent) => void>();
  const port = {
    query: () => time,
    on: (type: string, handler: (event: DomainEvent) => void) => {
      handlers.set(type, handler);
      return () => handlers.delete(type);
    },
  } as unknown as SimulationPort;
  const now = { water: 'fine' as GaugeLevel, note: null as number | null, room: false };
  const sources = {
    gauges: {
      getSnapshot: () =>
        ({ notes: [{ kind: 'water', level: now.water }] }) as unknown as GaugesViewModel,
    },
    notes: {
      getSnapshot: () =>
        ({ note: now.note === null ? null : { key: now.note } }) as DecisionNoteViewModel,
    },
    suggestion: {
      getSnapshot: (): ChamberSuggestionViewModel => ({
        suggestion: now.room ? { purpose: 'brood', reason: 'brood' } : null,
      }),
    },
  };
  const speed = new SpeedPresenter(port, loop as SpeedLoop, sources, RULES);
  const emit = (event: DomainEvent) => handlers.get(event.type)?.(event);
  /** Plays at 20×, lets `change` happen, and tells what came of it. */
  const playing = (change: () => void) => {
    speed.setSpeed(20);
    change();
    speed.refresh();
    return [loop.speed, speed.getSnapshot().slowed];
  };
  return { speed, loop, time, now, emit, playing, handlers };
}

const starved = {
  type: 'AntDeparted',
  antId: 1,
  caste: 'worker',
  cause: 'hunger',
  familiar: false,
  favourite: false,
} as const;

describe('the game speed on the HUD', () => {
  it('sets the speed, pauses, plays on from a pause, and tells the garden’s minute', () => {
    const { speed } = setup();
    speed.refresh();
    expect(speed.getSnapshot()).toEqual({
      paused: false,
      speed: 1,
      slowed: null,
      gardenMs: 120_000,
    });
    speed.togglePause();
    expect(speed.getSnapshot().paused).toBe(true);
    speed.setSpeed(5);
    expect(speed.getSnapshot()).toMatchObject({ paused: false, speed: 5 });
  });

  it('slows down once for each thing that wants the player, and says why', () => {
    const { now, emit, playing } = setup();
    expect(playing(() => {})).toEqual([20, null]);
    expect(playing(() => Object.assign(now, { water: 'trouble' }))).toEqual([20, null]);
    expect(playing(() => Object.assign(now, { water: 'urgent' }))).toEqual([1, 'gauge']);
    // Still urgent: the player has been told.
    expect(playing(() => {})).toEqual([20, null]);
    expect(playing(() => Object.assign(now, { note: 1 }))).toEqual([1, 'note']);
    expect(playing(() => Object.assign(now, { note: null }))).toEqual([20, null]);
    expect(playing(() => Object.assign(now, { room: true }))).toEqual([1, 'room']);
    expect(playing(() => emit({ type: 'DigMarkDone', purpose: 'brood', x: 0, y: 0 }))).toEqual([
      1,
      'dug',
    ]);
    // Better, then urgent again: news again.
    expect(playing(() => Object.assign(now, { water: 'fine' }))).toEqual([20, null]);
    expect(playing(() => Object.assign(now, { water: 'urgent' }))).toEqual([1, 'gauge']);
  });

  it('slows down for the first ant that starves, not for each, nor for old age', () => {
    const { time, emit, playing } = setup();
    expect(playing(() => emit({ ...starved, cause: 'age' }))).toEqual([20, null]);
    expect(playing(() => emit(starved))).toEqual([1, 'famine']);
    time.worldMs += 80_000_000;
    expect(playing(() => emit(starved))).toEqual([20, null]);
    time.worldMs += 80_000_000;
    expect(playing(() => emit(starved))).toEqual([20, null]);
    time.worldMs += RULES.famineOverMs;
    expect(playing(() => emit(starved))).toEqual([1, 'famine']);
  });

  it('slows down when the spider comes (MS-11)', () => {
    const { emit, playing } = setup();
    expect(playing(() => emit({ type: 'SpiderCame', id: 47 }))).toEqual([1, 'spider']);
  });

  it('slows down when a hungry bird comes (MV-02)', () => {
    const { emit, playing } = setup();
    expect(playing(() => emit({ type: 'BirdComing', id: 4 }))).toEqual([1, 'bird']);
  });

  it('counts what came at the normal speed as told, and lets the reason go in time', () => {
    const { speed, loop, time, now, playing } = setup();
    Object.assign(now, { water: 'urgent' });
    speed.refresh();
    expect(speed.getSnapshot().slowed).toBeNull();
    expect(playing(() => {})).toEqual([20, null]);
    expect(playing(() => Object.assign(now, { note: 1 }))).toEqual([1, 'note']);
    time.wallMs += RULES.toldMs;
    speed.refresh();
    expect([loop.speed, speed.getSnapshot().slowed]).toEqual([1, null]);
    speed.dispose();
  });
});
