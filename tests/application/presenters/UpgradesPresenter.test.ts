import { UpgradesPresenter } from '@application/presenters/UpgradesPresenter';
import type { UpgradesInfo } from '@application/queries/upgradeAnswers';
import type { Query, SimulationPort } from '@application/SimulationPort';
import type { Command } from '@domain/sim/Command';
import { describe, expect, it } from 'vitest';

const INFO: UpgradesInfo = {
  surplusSugarMg: 3.5,
  surplusProteinMg: 0.4,
  building: 'queenCare',
  items: [
    {
      id: 'larvaFeast',
      area: 'workers',
      state: 'waiting',
      progress: 0,
      by: 'surplus',
      gate: 'firstWorker',
      sugarMg: 2,
      proteinMg: 1,
      workerDays: 3,
    },
    {
      id: 'queenCare',
      area: 'workers',
      state: 'building',
      progress: 0.4,
      by: 'surplus',
      gate: 'workers25',
      sugarMg: 2,
      proteinMg: 1,
      workerDays: 3,
    },
    {
      id: 'strongRecruit',
      area: 'foraging',
      state: 'locked',
      progress: 0,
      by: 'surplus',
      gate: 'insect',
      sugarMg: 4,
      proteinMg: 0,
      workerDays: 4,
    },
  ],
};

function port(info: UpgradesInfo | null, sent: Command[] = []): SimulationPort {
  return {
    query: (query: Query) => (query.type === 'Upgrades' ? info : null),
    send: (command: Command) => sent.push(command),
  } as unknown as SimulationPort;
}

describe('UpgradesPresenter', () => {
  it('shows the surplus and the upgrades in the four areas', () => {
    const presenter = new UpgradesPresenter(port(INFO));
    presenter.refresh();
    const model = presenter.getSnapshot();
    expect(model).toMatchObject({ ready: true, surplusSugarMg: 3.5, building: 'queenCare' });
    expect(model.areas.map((row) => [row.area, row.items.map((item) => item.id)])).toEqual([
      ['nest', []],
      ['aphids', []],
      ['workers', ['larvaFeast', 'queenCare']],
      ['foraging', ['strongRecruit']],
    ]);
    presenter.refresh();
    expect(presenter.getSnapshot()).toBe(model);
  });

  it('stays away without a colony, and starts an upgrade with a command', () => {
    expect(new UpgradesPresenter(port(null)).getSnapshot().ready).toBe(false);
    const sent: Command[] = [];
    new UpgradesPresenter(port(INFO, sent)).start('larvaFeast');
    expect(sent).toEqual([{ type: 'StartProject', upgrade: 'larvaFeast' }]);
  });

  it('offers the missions’ points for an upgrade made from the surplus (MS-22a)', () => {
    const sent: Command[] = [];
    let points = 2;
    let info = INFO;
    const upgrades = new UpgradesPresenter({
      query: ({ type }: Query) =>
        type === 'Upgrades' ? info : type === 'Missions' ? { points } : null,
      send: (command: Command) => sent.push(command),
    } as unknown as SimulationPort);
    const model = () => {
      upgrades.refresh();
      return upgrades.getSnapshot();
    };
    expect(model()).toMatchObject({ points: 2, canSpend: true });
    upgrades.spend();
    expect(sent).toEqual([{ type: 'SpendPoint' }]);
    points = 0;
    expect(model()).toMatchObject({ points: 0, canSpend: false });
    points = 1;
    info = { ...INFO, building: null, items: [] };
    expect(model()).toMatchObject({ points: 1, canSpend: false });
  });
});
