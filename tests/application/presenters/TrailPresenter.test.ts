import { TrailController } from '@application/controllers/TrailController';
import type { TrailInfo } from '@application/gardenInfo';
import { TrailPresenter } from '@application/presenters/TrailPresenter';
import type { SimulationPort } from '@application/SimulationPort';
import type { DomainEvent } from '@domain/core/DomainEvent';
import type { Command } from '@domain/sim/Command';
import { describe, expect, it } from 'vitest';
import { fakePort } from '../../support/fakePort';

const TRAIL: TrailInfo = {
  slot: 1,
  points: [0, 0, 50, 50],
  strength: 0,
  laid: 0.42,
  layers: 3,
  roof: null,
};
const FOOD = { id: 4, kind: 'apple', x: 60, z: 50, left: 1 };

function setup(...trails: TrailInfo[]) {
  const answers = {
    Trails: { waiting: false, trails },
    Squads: { idle: 4 },
    Food: { items: [FOOD] },
    Aphids: { colonies: [{ plant: 0, known: true }] },
    Time: { wallMs: 0 },
  };
  const sent: Command[] = [];
  const listeners = new Map<string, (event: DomainEvent) => void>();
  const port = {
    ...fakePort(answers),
    send: (command: Command) => void sent.push(command),
    on: (type: string, listener: (event: DomainEvent) => void) => {
      listeners.set(type, listener);
      return () => {};
    },
  } as unknown as SimulationPort;
  const controller = new TrailController(port, {
    ...{ shortestMm: 60, mostDrawn: 5, entrance: { x: 0, z: 0 } },
  });
  const presenter = new TrailPresenter(port, controller, {
    ...{ most: 2, endReachMm: 60, grades: [0.3, 0.65], plants: [{ x: 90, z: 50 }], toldMs: 100 },
  });
  presenter.refresh();
  const emit = (event: DomainEvent) => {
    listeners.get(event.type)?.(event);
    presenter.refresh();
  };
  return { answers, sent, controller, presenter, emit, model: () => presenter.getSnapshot() };
}

describe('drawing a trail', () => {
  it('needs the tool, and sends the line drawn from the entrance on', () => {
    const { controller, sent, model } = setup();
    expect(controller.begin(20, 0)).toBe(false);
    controller.arm();
    expect(model().armed).toBe(true);
    expect(controller.begin(20, 0)).toBe(true);
    controller.drag(21, 0);
    controller.drag(60, 0);
    expect(controller.draft).toEqual([0, 0, 20, 0, 60, 0]);
    controller.finish();
    expect(sent).toEqual([{ type: 'DrawTrail', points: [20, 0, 60, 0] }]);
    expect([controller.draft, model().armed]).toEqual([null, false]);
  });

  it('throws a short line away and waits for another; takes no more points than it may', () => {
    const { controller, sent } = setup();
    controller.arm();
    controller.begin(20, 0);
    controller.finish();
    expect([sent, controller.armed, controller.draft]).toEqual([[], true, null]);
    controller.begin(20, 0);
    for (let x = 30; x < 200; x += 10) controller.drag(x, 0);
    expect(controller.draft).toHaveLength(10);
    controller.putAway();
    expect([controller.armed, controller.draft]).toEqual([false, null]);
  });
});

describe('the trails’ cards', () => {
  it('say where a trail leads and how far it is', () => {
    const { answers, presenter, model } = setup(TRAIL);
    expect(model().trails).toEqual([
      { slot: 1, target: 'apple', state: 'laying', percent: 40, roof: 'none', roofPercent: 0 },
    ]);
    const same = model().trails;
    presenter.refresh();
    expect(model().trails).toBe(same);
    answers.Trails = { ...answers.Trails, waiting: true };
    presenter.refresh();
    expect(model().trails[0]?.state).toBe('waiting');
    answers.Food.items = [];
    for (const [strength, state] of [
      [0.2, 'faint'],
      [0.5, 'medium'],
      [0.8, 'strong'],
    ] as const) {
      answers.Trails = { waiting: false, trails: [{ ...TRAIL, strength, laid: 1 }] };
      presenter.refresh();
      expect(model().trails[0]).toMatchObject({ state, target: 'aphids', percent: strength * 100 });
    }
    answers.Aphids.colonies = [{ plant: 0, known: false }];
    presenter.refresh();
    expect(model().trails[0]?.target).toBe('place');
  });

  it('tell the news for a while, but not what the player did', () => {
    const { answers, presenter, emit, model, controller } = setup(TRAIL, { ...TRAIL, slot: 2 });
    expect(model()).toMatchObject({ full: true, free: true, news: null });
    emit({ type: 'TrailLaid', slot: 1 });
    expect(model().news).toEqual({ slot: 1, kind: 'laid' });
    emit({ type: 'TrailEnded', slot: 2, reason: 'washed' });
    expect(model().news).toEqual({ slot: 2, kind: 'washed' });
    answers.Time = { wallMs: 100 };
    presenter.refresh();
    expect(model().news).toBeNull();
    emit({ type: 'TrailEnded', slot: 2, reason: 'cleared' });
    expect(model().news).toBeNull();
    emit({ type: 'CommandRejected', command: 'DrawTrail', reason: 'avoided' } as DomainEvent);
    expect(model().rejection).toBe('avoided');
    controller.arm();
    expect(model().rejection).toBeNull();
  });
});
