import type { EntranceInfo } from '@application/entranceInfo';
import { EntrancePresenter } from '@application/presenters/EntrancePresenter';
import type { SimulationPort } from '@application/SimulationPort';
import type { DomainEvent } from '@domain/core/DomainEvent';
import type { Command } from '@domain/sim/Command';
import { describe, expect, it } from 'vitest';
import { fakePort } from '../../support/fakePort';

const T = 1_000_000;
const OPEN: EntranceInfo = {
  phase: 'open',
  endsAtMs: null,
  filled: 0,
  flooding: false,
  burst: false,
  worldMs: T,
  rescue: null,
  rescueTo: { purpose: 'brood', safe: true },
  auto: 'locked',
  byColony: false,
};

function setup() {
  const answers = { Entrance: OPEN as EntranceInfo | null, Time: { wallMs: 0 } };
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
  const entrance = new EntrancePresenter(port, 15_000);
  const model = () => {
    entrance.refresh();
    return entrance.getSnapshot();
  };
  const emit = (event: DomainEvent) => listeners.get(event.type)?.(event);
  return { answers, sent, entrance, model, emit, listeners };
}

describe('EntrancePresenter', () => {
  it('seals the open entrance, and opens a closed one', () => {
    const { answers, sent, entrance, model } = setup();
    expect(model()).toMatchObject({ available: true, phase: 'open', minutesLeft: null });
    entrance.toggle();
    answers.Entrance = { ...OPEN, phase: 'closing', endsAtMs: T + 90_000, filled: 0.5 };
    expect(model()).toMatchObject({ phase: 'closing', minutesLeft: 2, filled: 50 });
    entrance.toggle();
    answers.Entrance = { ...OPEN, phase: 'opening', endsAtMs: T + 60_000, filled: 0.9 };
    entrance.toggle();
    expect(sent).toEqual([
      { type: 'SealEntrance', sealed: true },
      { type: 'SealEntrance', sealed: false },
      { type: 'SealEntrance', sealed: true },
    ]);
  });

  it('warns while rain runs in, and tells for a while what became of the entrance and the young', () => {
    const { answers, model, emit } = setup();
    answers.Entrance = { ...OPEN, flooding: true };
    expect(model().flooding).toBe(true);
    emit({ type: 'BroodDrowned', count: 2 });
    emit({ type: 'BroodDrowned', count: 3 });
    expect(model().news).toEqual({ kind: 'drowned', count: 5 });
    emit({ type: 'EntranceSealed' });
    expect(model().news?.kind).toBe('sealed');
    answers.Time = { wallMs: 15_000 };
    expect(model().news).toBeNull();
    emit({ type: 'EntranceOpened' });
    expect(model().news?.kind).toBe('opened');
  });

  it('stays away without a colony, and lets go of the port', () => {
    const { answers, model, entrance, listeners } = setup();
    answers.Entrance = null;
    expect(model().available).toBe(false);
    entrance.dispose();
    expect(listeners.size).toBe(0);
  });

  it('has the young rescued and back, and tells how many are still up (MS-07b)', () => {
    const { answers, sent, entrance, model, emit } = setup();
    entrance.toggleRescue();
    const rescue = { left: 4, endsAtMs: T + 61_000, byColony: false };
    answers.Entrance = { ...OPEN, rescue };
    expect(model().rescue).toEqual({ left: 4, minutesLeft: 2, byColony: false });
    entrance.toggleRescue();
    expect(sent).toEqual([
      { type: 'RescueBrood', on: true },
      { type: 'RescueBrood', on: false },
    ]);
    emit({ type: 'BroodRescueBegan', to: 1, byColony: true });
    expect(model().news?.kind).toBe('rescued');
    emit({ type: 'EntranceClosingByItself', reason: 'spider' });
    expect(model().news?.kind).toBe('closingSpider');
    emit({ type: 'BroodRescueEnded' });
    expect(model().news?.kind).toBe('rescueOver');
  });

  it('switches the self-closing entrance only once it is built (MS-07b)', () => {
    const { answers, sent, entrance } = setup();
    entrance.toggleAuto();
    answers.Entrance = { ...OPEN, auto: 'on' };
    entrance.toggleAuto();
    answers.Entrance = { ...OPEN, auto: 'off' };
    entrance.toggleAuto();
    expect(sent).toEqual([
      { type: 'SetAutoSeal', on: false },
      { type: 'SetAutoSeal', on: true },
    ]);
  });
});
