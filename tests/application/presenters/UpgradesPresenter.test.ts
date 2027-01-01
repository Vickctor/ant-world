import { UpgradesPresenter } from '@application/presenters/UpgradesPresenter';
import type { UpgradeInfo, UpgradesInfo } from '@application/queries/upgradeAnswers';
import type { Query, SimulationPort } from '@application/SimulationPort';
import type { Command } from '@domain/sim/Command';
import { describe, expect, it } from 'vitest';

const PRICE = {
  by: 'surplus',
  sugarMg: 2,
  proteinMg: 0.3,
  workerDays: 3,
  points: 1,
  rare: [],
} as const;

function upgrade(id: UpgradeInfo['id'], parts: Partial<UpgradeInfo>): UpgradeInfo {
  return {
    id,
    branch: 'brood',
    parent: null,
    state: 'open',
    level: 0,
    levels: 3,
    openLevels: 3,
    progress: 0,
    gate: { kind: 'stamp', stamp: 'firstWorker' },
    gateOpen: true,
    parentDone: true,
    next: PRICE,
    ...parts,
  };
}

const INFO: UpgradesInfo = {
  surplusSugarMg: 3.5,
  surplusProteinMg: 0.4,
  points: 1,
  observationsLeft: 5,
  materials: { resin: 0, needles: 0, violetSeed: 0, chitin: 0 },
  workers: 20,
  season: 'summer',
  building: 'queenCare',
  items: [
    upgrade('larvaFeast', { state: 'waiting', level: 1, next: { ...PRICE, points: 2 } }),
    upgrade('queenCare', { parent: 'larvaFeast', state: 'building', progress: 0.4 }),
    upgrade('trophicEggs', {
      parent: 'queenCare',
      state: 'locked',
      parentDone: false,
      gate: { kind: 'workers', count: 50 },
      gateOpen: false,
    }),
    upgrade('broodCarrying', { parent: 'larvaFeast', state: 'waiting' }),
    upgrade('strongRecruit', { branch: 'workers', state: 'waiting' }),
    upgrade('strongJaws', { branch: 'body', state: 'waiting' }),
  ],
};

function port(info: UpgradesInfo | null, sent: Command[] = []): SimulationPort {
  return {
    query: (query: Query) => (query.type === 'Upgrades' ? info : null),
    send: (command: Command) => sent.push(command),
  } as unknown as SimulationPort;
}

describe('UpgradesPresenter', () => {
  it('lays the upgrades out in both trees’ columns, each after its parent (M5-04, M5-04b)', () => {
    const presenter = new UpgradesPresenter(port(INFO));
    presenter.refresh();
    const model = presenter.getSnapshot();
    expect(model).toMatchObject({ ready: true, surplusSugarMg: 3.5, points: 1, workers: 20 });
    const [colony, ants] = (['colony', 'ants'] as const).map((tree) =>
      model.columns.filter((column) => column.tree === tree),
    );
    expect(ants?.map((c) => [c.branch, c.nodes.map((n) => n.id)])).toEqual([
      ['body', ['strongJaws']],
      ['team', []],
      ['gatherers', []],
      ['nurses', []],
      ['builders', []],
      ['fighters', []],
    ]);
    expect(colony?.map((c) => [c.branch, c.nodes.map((n) => `${n.id}:${n.depth}`)])).toEqual([
      ['workers', ['strongRecruit:0']],
      ['brood', ['larvaFeast:0', 'queenCare:1', 'trophicEggs:2', 'broodCarrying:1']],
      ['aphids', []],
      ['nest', []],
      ['surface', []],
      ['forest', []],
    ]);
    presenter.refresh();
    expect(presenter.getSnapshot()).toBe(model);
  });

  it('tells which next levels the points pay for', () => {
    const presenter = new UpgradesPresenter(port(INFO));
    presenter.refresh();
    const nodes = presenter.getSnapshot().columns.flatMap((column) => column.nodes);
    const paid = Object.fromEntries(nodes.map((node) => [node.id, node.affordable]));
    expect(paid).toMatchObject({ larvaFeast: false, queenCare: true, strongRecruit: true });
  });

  it('says an upgrade can be begun only when nothing is missing (M8-27)', () => {
    const rare = [{ kind: 'resin', mg: 12 }] as const;
    const presenter = new UpgradesPresenter(
      port({
        ...INFO,
        building: null,
        items: [
          upgrade('larvaFeast', {}),
          upgrade('strongRecruit', { branch: 'workers', next: { ...PRICE, points: 2 } }),
          upgrade('strongJaws', { branch: 'body', next: { ...PRICE, rare } }),
          upgrade('queenCare', { parent: 'larvaFeast', state: 'locked', gateOpen: false }),
        ],
      }),
    );
    presenter.refresh();
    const nodes = presenter.getSnapshot().columns.flatMap((column) => column.nodes);
    expect(nodes.filter((node) => node.startable).map((node) => node.id)).toEqual(['larvaFeast']);
  });

  it('stays away without a colony, and begins a level with a command', () => {
    expect(new UpgradesPresenter(port(null)).getSnapshot().ready).toBe(false);
    const sent: Command[] = [];
    new UpgradesPresenter(port(INFO, sent)).start('larvaFeast');
    expect(sent).toEqual([{ type: 'StartProject', upgrade: 'larvaFeast' }]);
  });
});
