import { AlarmPresenter } from '@application/presenters/AlarmPresenter';
import type { SimulationPort } from '@application/SimulationPort';
import type { DomainEvent } from '@domain/core/DomainEvent';
import type { Command } from '@domain/sim/Command';
import { describe, expect, it } from 'vitest';
import { fakePort } from '../../support/fakePort';

function setup(difficulty = 'normal') {
  const answers = {
    Alarm: { leftMs: null as number | null, spider: null as object | null } as object | null,
    Game: { difficulty },
    Time: { wallMs: 0 },
  };
  const sent: Command[] = [];
  const listeners = new Map<string, (event: DomainEvent) => void>();
  const port = {
    ...fakePort(answers),
    send: (command: Command) => void sent.push(command),
    on: (type: string, listener: (event: DomainEvent) => void) => {
      listeners.set(type, listener);
      return () => void listeners.delete(type);
    },
  } as unknown as SimulationPort;
  const alarm = new AlarmPresenter(port, 15_000);
  const model = () => {
    alarm.refresh();
    return alarm.getSnapshot();
  };
  const emit = (event: DomainEvent) => listeners.get(event.type)?.(event);
  return { answers, sent, alarm, model, emit, listeners };
}

describe('AlarmPresenter', () => {
  it('calls everyone home and off again', () => {
    const { answers, sent, alarm, model } = setup();
    expect(model()).toMatchObject({ available: true, minutesLeft: null, spiderId: null });
    alarm.toggle();
    answers.Alarm = { leftMs: 61_000, spider: null };
    expect(model().minutesLeft).toBe(2);
    alarm.toggle();
    expect(sent).toEqual([
      { type: 'SetAlarm', on: true },
      { type: 'SetAlarm', on: false },
    ]);
  });

  it('tells of the spider, then for a while what its visit came to', () => {
    const { answers, model, emit } = setup('kid');
    answers.Alarm = { leftMs: null, spider: { id: 31, caught: 2 } };
    expect(model()).toMatchObject({ spiderId: 31, caught: 2, kills: false });
    answers.Alarm = { leftMs: null, spider: null };
    emit({ type: 'SpiderLeft', caught: 2, killed: false, driven: false });
    expect(model().news).toEqual({ kind: 'scared', count: 2 });
    answers.Time = { wallMs: 15_000 };
    expect(model().news).toBeNull();
    emit({ type: 'SpiderLeft', caught: 1, killed: true, driven: true });
    expect(model().news?.kind).toBe('driven');
    emit({ type: 'SpiderLeft', caught: 0, killed: true, driven: false });
    expect(model().news?.kind).toBe('none');
    emit({ type: 'AlarmOver' });
    expect(model().news?.kind).toBe('over');
    emit({ type: 'SpiderCame', id: 47 });
    expect(model().news).toBeNull();
  });

  it('warns of a spider until the player has read it, and of the next one again', () => {
    const { answers, alarm, model } = setup();
    const spider = { id: 31, caught: 0, fleeing: false };
    expect(model().warning).toBe(false);
    answers.Alarm = { leftMs: null, spider };
    expect(model().warning).toBe(true);
    alarm.dismissWarning();
    expect(alarm.getSnapshot()).toMatchObject({ spiderId: 31, warning: false });
    answers.Alarm = { leftMs: null, spider: { ...spider, caught: 1 } };
    expect(model().warning).toBe(false);
    answers.Alarm = { leftMs: null, spider: { ...spider, id: 47 } };
    expect(model().warning).toBe(true);
    answers.Alarm = { leftMs: null, spider: { ...spider, id: 47, fleeing: true } };
    expect(model().warning).toBe(false);
  });

  it('warns of the hungry bird until it is closed, and tells what it took (MV-02)', () => {
    const { answers, alarm, model, emit } = setup();
    const bird = { id: 12, landed: false };
    answers.Alarm = { leftMs: null, spider: null, bird };
    expect(model().bird).toEqual(bird);
    alarm.dismissBird();
    expect(alarm.getSnapshot().bird).toBeNull();
    answers.Alarm = { leftMs: null, spider: null, bird: { id: 13, landed: true } };
    expect(model().bird?.id).toBe(13);
    answers.Alarm = { leftMs: null, spider: null, bird: null };
    emit({ type: 'BirdLeft', id: 13, caught: 3 });
    expect(model()).toMatchObject({ bird: null, news: { kind: 'birdCaught', count: 3 } });
    emit({ type: 'BirdLeft', id: 13, caught: 0 });
    expect(model().news?.kind).toBe('birdNone');
  });

  it('stays away without a colony, and lets go of the port', () => {
    const { answers, alarm, model, listeners } = setup();
    answers.Alarm = null;
    expect(model().available).toBe(false);
    alarm.dispose();
    expect(listeners.size).toBe(0);
  });
});
