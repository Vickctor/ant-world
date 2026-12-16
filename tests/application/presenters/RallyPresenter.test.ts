import { RallyController } from '@application/controllers/RallyController';
import { RallyPresenter } from '@application/presenters/RallyPresenter';
import type { SimulationPort } from '@application/SimulationPort';
import type { DomainEvent } from '@domain/core/DomainEvent';
import type { Command } from '@domain/sim/Command';
import { describe, expect, it } from 'vitest';
import { fakePort } from '../../support/fakePort';

const AIM = { radiusMm: 25, foodReachMm: 12, startCount: 15 };
const APPLE = { id: 4, kind: 'apple', x: 50, z: 50, spoiled: false, left: 1 };

function setup(free = 20) {
  const answers = {
    Rally: { free, sheltering: false, running: null as object | null },
    Food: { items: [APPLE, { ...APPLE, id: 5, x: 0, spoiled: true }] },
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
  const controller = new RallyController(port, AIM);
  const presenter = new RallyPresenter(port, controller, 15_000);
  presenter.refresh();
  const emit = (event: DomainEvent) => {
    listeners.get(event.type)?.(event);
    presenter.refresh();
  };
  return { answers, sent, controller, presenter, emit, model: () => presenter.getSnapshot() };
}

describe('calling a rally', () => {
  it('plans one to the food clicked, and sends as many ants as the player said', () => {
    const { controller, sent, model } = setup();
    expect(controller.aimAtFood(0, 50)).toBe(false);
    expect(controller.aimAtFood(58, 50)).toBe(true);
    expect(model()).toMatchObject({ planned: 'apple', free: 20, count: 15 });
    controller.setCount(7);
    controller.send(model().count);
    expect(sent).toEqual([{ type: 'CallRally', x: 50, z: 50, foodId: 4, count: 7 }]);
    expect(model().planned).toBeNull();
  });

  it('plans one to a bare place with the tool, and can be given up', () => {
    const { controller, sent, model } = setup();
    controller.arm();
    expect(model().armed).toBe(true);
    controller.aimAt(-30, 10);
    expect(model()).toMatchObject({ armed: false, planned: 'place' });
    expect(controller.circle).toMatchObject({ x: -30, z: 10, radiusMm: 25 });
    controller.cancel();
    expect(model().planned).toBeNull();
    expect(sent).toEqual([]);
  });

  it('never offers more ants than are free', () => {
    const { controller, model } = setup(3);
    controller.aimAtFood(50, 50);
    expect(model().count).toBe(3);
  });

  it('shows the running rally, tells how it ended for a while, then goes quiet', () => {
    const { answers, emit, presenter, model } = setup();
    answers.Rally.running = {
      x: 1,
      z: 2,
      radiusMm: 25,
      food: 'apple',
      ants: 9,
      loads: 4,
      leftMs: 90_000,
    };
    presenter.refresh();
    expect(model()).toMatchObject({ running: 'apple', ants: 9, loads: 4, minutesLeft: 2 });
    answers.Rally.running = null;
    emit({ type: 'RallyEnded', reason: 'done', loads: 12 });
    expect(model()).toMatchObject({ running: null, ended: 'done', endedLoads: 12 });
    answers.Time.wallMs = 15_000;
    presenter.refresh();
    expect(model().ended).toBeNull();
  });

  it('says why a call was refused, until the next plan', () => {
    const { emit, controller, model } = setup();
    emit({ type: 'CommandRejected', command: 'CallRally', reason: 'avoided' } as DomainEvent);
    expect(model().rejection).toBe('avoided');
    controller.aimAtFood(50, 50);
    expect(model().rejection).toBeNull();
  });
});
