import type { ChamberInfo, ChambersInfo } from '@application/chamberInfo';
import { ChamberController } from '@application/controllers/ChamberController';
import { ChamberPresenter } from '@application/presenters/ChamberPresenter';
import type { SimulationPort } from '@application/SimulationPort';
import { describe, expect, it } from 'vitest';

const chamber = (id: number, x: number, changes: Partial<ChamberInfo> = {}): ChamberInfo => ({
  id,
  use: 'rest',
  sunny: false,
  x,
  y: 10,
  radiusX: 5,
  radiusY: 2,
  depthMm: 98,
  queen: false,
  young: null,
  food: null,
  moisture: 0.404,
  tempC: 23,
  state: 'ok',
  winter: null,
  ...changes,
});

function setup() {
  const food = { sugar: { mg: 60.4, roomMg: 119.3 }, protein: { mg: 8, roomMg: 47.7 } };
  const info: ChambersInfo = {
    chambers: [chamber(0, 10, { use: 'store', food }), chamber(-1, 40)],
    young: 0,
    youngRoom: 0,
    crowded: false,
    full: { sugar: false, protein: false },
    treasury: null,
  };
  const port = { query: () => info } as unknown as SimulationPort;
  const controller = new ChamberController(port);
  return { food, controller, presenter: new ChamberPresenter(port, controller) };
}

describe('the chamber card', () => {
  it('opens on the clicked chamber in whole numbers, and closes on a click beside them', () => {
    const { controller, presenter } = setup();
    controller.openAt(12, 11);
    expect(presenter.getSnapshot().card).toMatchObject({
      use: 'store',
      depthCm: 10,
      moisturePercent: 40,
      food: { sugarMg: 60, sugarRoomMg: 119, proteinMg: 8, proteinRoomMg: 48 },
    });
    controller.openAt(40, 10);
    expect(presenter.getSnapshot().card).toMatchObject({ id: -1, use: 'rest' });
    controller.openAt(25, 10);
    expect(presenter.getSnapshot().card).toBeNull();
  });

  it('keeps the same model while its numbers do not change', () => {
    const { food, controller, presenter } = setup();
    controller.openAt(10, 10);
    const first = presenter.getSnapshot();
    food.sugar.mg = 60.3;
    presenter.refresh();
    expect(presenter.getSnapshot()).toBe(first);
    food.sugar.mg = 62;
    presenter.refresh();
    expect(presenter.getSnapshot().card?.food?.sugarMg).toBe(62);
  });
});
