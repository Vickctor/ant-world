import type { ChamberInfo, ChambersInfo } from '@application/chamberInfo';
import { ChamberController } from '@application/controllers/ChamberController';
import { SettingsController } from '@application/controllers/SettingsController';
import type { DigMarkInfo } from '@application/diggingInfo';
import { ChamberPresenter } from '@application/presenters/ChamberPresenter';
import type { SimulationPort } from '@application/SimulationPort';
import { describe, expect, it } from 'vitest';

const chamber = (id: number, x: number, changes: Partial<ChamberInfo> = {}): ChamberInfo => ({
  id,
  use: 'hollow',
  sunny: false,
  x,
  y: 10,
  radiusX: 5,
  radiusY: 2,
  depthMm: 98,
  queen: false,
  young: null,
  food: null,
  ...{ plan: null, turning: null, turns: [], stuck: false, wasteMg: null, restRoom: null },
  moisture: 0.404,
  tempC: 23,
  state: 'ok',
  winter: null,
  chosen: false,
  pickable: false,
  mouldy: false,
  ...changes,
});

function setup() {
  const food = {
    sugar: { mg: 60.4, roomMg: 119.3, leavingMg: 0, heapMg: 119.3 },
    protein: { mg: 8, roomMg: 47.7, leavingMg: 0, heapMg: 47.7 },
  };
  const info: ChambersInfo = {
    chambers: [chamber(0, 10, { use: 'store', food }), chamber(-1, 40)],
    young: 0,
    youngRoom: 0,
    crowded: false,
    plenty: false,
    full: { sugar: false, protein: false },
    treasury: null,
    mould: null,
  };
  const port = { query: () => info } as unknown as SimulationPort;
  const controller = new ChamberController(port, new SettingsController(port, null));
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
    expect(presenter.getSnapshot().card).toMatchObject({ id: -1, use: 'hollow' });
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

describe('why mould grows, on the card', () => {
  const store = (moisture: number) => chamber(0, 10, { use: 'store', mouldy: true, moisture });
  const brood = (moisture: number) => chamber(1, 40, { use: 'brood', depthMm: 36, moisture });
  const cause = (here: number, there: number, wasteMg = 9) => {
    const mould = { wetFrom: 0.8, wasteMg, wasteFromMg: 185 };
    const info = { chambers: [store(here), brood(there)], treasury: null, mould };
    const port = { query: () => info } as unknown as SimulationPort;
    const controller = new ChamberController(port, new SettingsController(port, null));
    const presenter = new ChamberPresenter(port, controller);
    controller.openAt(10, 10);
    return presenter.getSnapshot().card?.mould;
  };

  it('names this chamber when it is soaked, else the wettest one that is', () => {
    expect(cause(0.82, 0.95)?.wet).toMatchObject({ here: true, use: 'store', percent: 82 });
    expect(cause(0.72, 0.88)).toMatchObject({
      wet: { here: false, use: 'brood', depthCm: 4, percent: 88 },
      waste: null,
      wetFromPercent: 80,
    });
  });

  it('blames piled up waste, and nothing once the nest is dry and clean', () => {
    expect(cause(0.5, 0.5, 200)).toMatchObject({ wet: null, waste: { mg: 200, fromMg: 185 } });
    expect(cause(0.72, 0.79)).toMatchObject({ wet: null, waste: null });
  });
});

describe('the card of a marked chamber', () => {
  const mark = (id: number, x0: number, changes: Partial<DigMarkInfo> = {}): DigMarkInfo => ({
    ...{ id, x0, x1: x0 + 20, y0: 10, y1: 18, purpose: 'brood', upgrade: null, entrance: false },
    ...{ leftVoxels: 100, totalVoxels: 100 },
    ...changes,
  });

  function marked() {
    const sent: unknown[] = [];
    const marks = [mark(3, 0, { leftVoxels: 58 }), mark(4, 40, { purpose: 'store' })];
    const port = {
      query: ({ type }: { type: string }) => {
        if (type === 'Digging') return { marks };
        return type === 'Directives' ? { shares: { dig: 2 } } : { chambers: [], treasury: null };
      },
      send: (command: unknown) => sent.push(command),
    } as unknown as SimulationPort;
    const controller = new ChamberController(port, new SettingsController(port, null));
    return { marks, sent, controller, presenter: new ChamberPresenter(port, controller) };
  }

  it('tells what it will be, how far it is and its turn', () => {
    const { controller, presenter } = marked();
    controller.openAt(10, 14);
    expect(presenter.getSnapshot()).toMatchObject({
      card: null,
      mark: { purpose: 'brood', percentDug: 42, order: 1, marks: 2, idle: false },
    });
    controller.openAt(50, 14);
    expect(presenter.getSnapshot().mark).toMatchObject({ purpose: 'store', order: 2 });
    // The corner of its rectangle is outside the ellipse.
    controller.openAt(40, 10);
    expect(presenter.getSnapshot().mark).toBeNull();
  });

  it('takes the mark away, and closes when it is dug out', () => {
    const { marks, sent, controller, presenter } = marked();
    controller.openAt(50, 14);
    controller.removeMark();
    expect(sent).toEqual([{ type: 'ClearDigMark', markId: 4 }]);
    expect(presenter.getSnapshot().mark).toBeNull();
    controller.openAt(10, 14);
    marks.shift();
    presenter.refresh();
    expect(presenter.getSnapshot().mark).toBeNull();
  });
});
