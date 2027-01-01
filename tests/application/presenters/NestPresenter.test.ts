import type { ChamberInfo, ChambersInfo } from '@application/chamberInfo';
import { ChamberController } from '@application/controllers/ChamberController';
import { SettingsController } from '@application/controllers/SettingsController';
import type { DigMarkInfo } from '@application/diggingInfo';
import { NestPresenter } from '@application/presenters/NestPresenter';
import type { SimulationPort } from '@application/SimulationPort';
import { describe, expect, it } from 'vitest';

const chamber = (id: number, changes: Partial<ChamberInfo> = {}): ChamberInfo => ({
  ...{ id, use: 'rest', sunny: false, x: 10, y: 10, radiusX: 5, radiusY: 2 },
  ...{ depthMm: 98, queen: false, young: null, food: null, moisture: 0.4, tempC: 23 },
  ...{ state: 'ok', winter: null, chosen: false, pickable: false, mouldy: false, plan: null },
  ...{ turning: null, turns: [], stuck: false, wasteMg: null, restRoom: null },
  ...changes,
});

const young = (egg: number) => ({ egg, larva: 0, pupa: 0, room: 60 });
const food = (sugar: number, protein: number) => ({
  sugar: { mg: sugar, roomMg: 100, leavingMg: 0, heapMg: 100 },
  protein: { mg: protein, roomMg: 40, leavingMg: 0, heapMg: 40 },
});

/** The owner's nest: empty brood chambers, a full store, and plenty of room for the ants. */
const NEST: ChambersInfo = {
  chambers: [
    chamber(0, { use: 'brood', depthMm: 104, young: young(6), queen: true }),
    chamber(1, { use: 'store', depthMm: 60, food: food(98, 20) }),
    chamber(2, { use: 'brood', depthMm: 36, young: young(0) }),
    chamber(-1),
  ],
  ...{ young: 6, youngRoom: 120, crowded: false, treasury: null, mould: null, plenty: false },
  full: { sugar: true, protein: false },
};

const mark = (changes: Partial<DigMarkInfo>): DigMarkInfo => ({
  ...{ id: 7, x0: 20, y0: 30, x1: 32, y1: 34, purpose: 'store', upgrade: null },
  ...{ entrance: false, leftVoxels: 60, totalVoxels: 100 },
  ...changes,
});

function open(info = NEST, ants = 118, marks: readonly DigMarkInfo[] = []) {
  const answers: Record<string, unknown> = {
    Chambers: info,
    Brood: { ants, room: 300 },
    Digging: { version: 3, marks },
  };
  const port = { query: ({ type }: { type: string }) => answers[type] ?? null };
  const controller = new ChamberController(
    port as unknown as SimulationPort,
    new SettingsController(port as unknown as SimulationPort, null),
  );
  const presenter = new NestPresenter(port as unknown as SimulationPort, controller);
  presenter.refresh();
  return { controller, presenter, nest: presenter.getSnapshot() };
}

describe('the nest at a glance', () => {
  it('counts the chambers by kind, the shallowest first', () => {
    const { nest } = open();
    expect(nest.count).toBe(4);
    expect(nest.groups.map(({ kind, chambers }) => [kind, chambers.map(({ id }) => id)])).toEqual([
      ['brood', [2, 0]],
      ['store', [1]],
      ['rest', [-1]],
    ]);
    expect(nest.groups[0]?.chambers[1]).toMatchObject({ depthCm: 10, queen: true, state: 'ok' });
  });

  it('tells how much room each thing has, and what to dig for', () => {
    const { nest } = open();
    expect(nest.gauges.map(({ kind, percent, state }) => [kind, percent, state])).toEqual([
      ['ants', 39, 'ok'],
      ['young', 5, 'ok'],
      ['sugar', 98, 'full'],
      ['protein', 50, 'ok'],
    ]);
    expect(nest.advice).toEqual({ kind: 'sugar', state: 'full', digging: false });
  });

  it('asks for nothing while there is room, and for any chamber when the ants run short', () => {
    const roomy = { ...NEST, chambers: [chamber(1, { use: 'store', food: food(20, 10) })] };
    expect(open(roomy).nest.advice).toBeNull();
    const crowded = open(roomy, 250, [mark({ purpose: 'brood' })]).nest;
    expect(crowded.advice).toEqual({ kind: 'ants', state: 'filling', digging: true });
  });

  it('knows the chamber being dug, but not the second way out', () => {
    const marks = [mark({}), mark({ id: 8, purpose: null, entrance: true })];
    const { nest } = open(NEST, 118, marks);
    expect(nest.marks).toEqual([
      { id: 7, kind: 'store', x: 26, y: 32, radiusX: 6, radiusY: 2, percentDug: 40 },
    ]);
    expect(nest.advice?.digging).toBe(true);
  });

  it('shows which chamber is open, and keeps still while nothing changes', () => {
    const { controller, presenter } = open();
    controller.show(1);
    const shown = presenter.getSnapshot();
    expect(shown.opened).toBe(1);
    expect(controller.toShow).toBe(1);
    presenter.refresh();
    expect(presenter.getSnapshot()).toBe(shown);
  });

  it('marks a full store only when the whole nest is short of room (M8-27)', () => {
    const chambers = [
      chamber(1, { use: 'store', depthMm: 60, food: food(100, 0) }),
      chamber(2, { use: 'store', depthMm: 70, food: food(5, 0) }),
    ];
    const { nest } = open({ ...NEST, chambers });
    expect(nest.groups[0]?.chambers.map(({ state }) => state)).toEqual(['ok', 'ok']);
    expect(open().nest.groups[1]?.chambers[0]?.state).toBe('full');
  });

  it('shows a store full of sugar as good news while there is plenty (M8-25)', () => {
    const { presenter } = open({ ...NEST, plenty: true });
    const { gauges, groups, advice, plenty } = presenter.getSnapshot();
    expect(plenty).toBe(true);
    expect(gauges.find(({ kind }) => kind === 'sugar')?.state).toBe('plenty');
    expect(groups.find(({ kind }) => kind === 'store')?.chambers[0]?.state).toBe('plenty');
    expect(advice).toBeNull();
  });
});
