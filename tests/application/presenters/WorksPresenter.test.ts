import { WorksController } from '@application/controllers/WorksController';
import { WorksPresenter } from '@application/presenters/WorksPresenter';
import type { SimulationPort } from '@application/SimulationPort';
import type { DepotInfo, WorksInfo } from '@application/worksInfo';
import type { DomainEvent } from '@domain/core/DomainEvent';
import type { Command } from '@domain/sim/Command';
import { describe, expect, it } from 'vitest';
import { fakePort } from '../../support/fakePort';

const DEPOT: DepotInfo = {
  ...{ slot: 1, x: 300, z: 0, built: 1, storedMg: 3.14, capacityMg: 40 },
  ...{ spoiled: false, guarded: false },
};

const NO_DOOR = { secondEntrance: null };

function setup(works: WorksInfo | null) {
  const sent: Command[] = [];
  const listeners = new Map<string, (event: DomainEvent) => void>();
  const port = {
    ...fakePort({ Works: works, Time: { wallMs: 0 } }),
    send: (command: Command) => void sent.push(command),
    on: (type: string, listener: (event: DomainEvent) => void) => {
      listeners.set(type, listener);
      return () => {};
    },
  } as unknown as SimulationPort;
  const controller = new WorksController(port, 8);
  const presenter = new WorksPresenter(port, controller, { mostDepots: 1, toldMs: 100 });
  presenter.refresh();
  const emit = (event: DomainEvent) => {
    listeners.get(event.type)?.(event);
    presenter.refresh();
  };
  return { sent, controller, emit, model: () => presenter.getSnapshot() };
}

describe('WorksPresenter', () => {
  it('shows how the rampart and the depots stand', () => {
    const { model } = setup({ ...NO_DOOR, rampart: 0.505, depots: [DEPOT], building: true });
    expect(model()).toMatchObject({
      rampart: { state: 'building', percent: 50 },
      depots: [{ slot: 1, state: 'done', percent: 100, storedMg: 3.1 }],
      full: true,
    });
    const waiting = setup({ ...NO_DOOR, rampart: 0, depots: [], building: false }).model();
    expect(waiting.rampart).toEqual({ state: 'waiting', percent: 0 });
    expect(setup(null).model().available).toBe(false);
  });

  it('tells how the second entrance stands: waiting, dug, open (M8-04)', () => {
    const works = { ...NO_DOOR, rampart: null, depots: [], building: false };
    const shaft = { entrance: true, leftVoxels: 75, totalVoxels: 100 };
    const model = (marks: object[], open: WorksInfo['secondEntrance'] = null) => {
      const port = fakePort({ Works: { ...works, secondEntrance: open }, Digging: { marks } });
      const rules = { mostDepots: 1, toldMs: 100 };
      const presenter = new WorksPresenter(port, new WorksController(port, 8), rules);
      presenter.refresh();
      return presenter.getSnapshot().secondEntrance;
    };
    expect(model([])).toBeNull();
    expect(model([shaft])).toEqual({ state: 'building', percent: 25 });
    expect(model([{ ...shaft, entrance: false }, shaft])?.state).toBe('waiting');
    expect(model([], { x: 0, z: 0, xVoxel: 30, filled: 0 })?.state).toBe('done');
  });

  it('arms the depot tool for one click', () => {
    const { controller, sent, model } = setup({
      ...NO_DOOR,
      rampart: null,
      depots: [],
      building: false,
    });
    controller.place(1, 2);
    expect(sent).toEqual([]);
    controller.arm();
    expect(model().armed).toBe(true);
    controller.place(1, 2);
    expect([model().armed, sent]).toEqual([false, [{ type: 'PlaceDepot', x: 1, z: 2 }]]);
    controller.buildRampart();
    controller.remove(1);
    expect(sent.slice(1)).toEqual([{ type: 'BuildRampart' }, { type: 'RemoveDepot', slot: 1 }]);
  });

  it('tells what was built or robbed', () => {
    const { emit, model } = setup({ ...NO_DOOR, rampart: 1, depots: [DEPOT], building: false });
    emit({ type: 'DepotRobbed', slot: 1, mg: 2.345 });
    expect(model().news).toEqual({ kind: 'robbed', slot: 1, mg: 2.3 });
    emit({ type: 'RampartBuilt' });
    expect(model().news?.kind).toBe('rampart');
  });
});
