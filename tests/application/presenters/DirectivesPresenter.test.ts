import { ColonyController } from '@application/controllers/ColonyController';
import { LocalSimulationPort } from '@application/LocalSimulationPort';
import { DirectivesPresenter } from '@application/presenters/DirectivesPresenter';
import { EventBus } from '@domain/core/EventBus';
import { WorkShares } from '@domain/labor/WorkShares';
import { CommandProcessor } from '@domain/sim/CommandProcessor';
import { Simulation } from '@domain/sim/Simulation';
import { SystemScheduler } from '@domain/sim/SystemScheduler';
import { BASE_STEP_MS } from '@domain/sim/timing';
import { MarkRegistry } from '@domain/world/MarkRegistry';
import { markCommandHandlers } from '@domain/world/markCommandHandlers';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { fakePort } from '../../support/fakePort';
import { outsideSplit } from '../../support/shares';
import { createState, testCommandHandlers, wallAt } from '../../support/testSimulation';

const RULES = { radiusMm: [15, 60] as const, maxMarks: 3, entranceClearMm: 40 };
const UNIT = { crewUnit: 'count' } as const;
const GARDEN = { halfMm: 250, entrance: { x: 0, z: 0 } };

function setup() {
  const events = new EventBus();
  const simulation = new Simulation({
    state: {
      ...createState(),
      colony: testColony(),
      shares: new WorkShares(outsideSplit(50, 50, 0)),
      marks: new MarkRegistry(null),
    },
    scheduler: new SystemScheduler([], BASE_STEP_MS),
    commands: new CommandProcessor({
      ...testCommandHandlers(),
      ...markCommandHandlers(RULES, GARDEN),
    }),
    events,
  });
  const port = new LocalSimulationPort(simulation, events);
  const controller = new ColonyController(port, 30);
  const presenter = new DirectivesPresenter(port, controller, UNIT, {
    maxMarks: RULES.maxMarks,
    fillingFrom: 0.7,
  });
  let tick = 0;
  const step = () => {
    port.step(wallAt(++tick));
    port.flushEvents();
    presenter.refresh();
  };
  return { port, controller, presenter, step };
}

describe('DirectivesPresenter', () => {
  it('shows the split, the marks and the armed tool', () => {
    const { port, controller, presenter, step } = setup();
    const first = presenter.getSnapshot();
    expect(first.available).toBe(true);
    expect(first.unit).toBe('count');
    // Twelve workers by 15 : 15 : 5 : 35, the rest free.
    expect(first.works.map((w) => [w.kind, w.assigned, w.working])).toEqual([
      ['forage', 2, 0],
      ['tend', 2, 0],
      ['clean', 0, 0],
      ['dig', 0, 0],
      ['scout', 1, 0],
      ['nurse', 4, 0],
      ['guard', 0, 0],
    ]);
    expect(first.shares?.reserve).toBe(3);
    expect(first.marks).toEqual([]);
    controller.assign(first.shares ?? outsideSplit(50, 50, 0), 'forage', 4);
    controller.arm('gather');
    expect(presenter.getSnapshot().tool).toBe('gather');
    controller.placeMark(100, 100);
    step();
    const next = presenter.getSnapshot();
    // Only the free ones are fewer.
    expect(next.shares).toEqual({ ...first.shares, forage: 4, reserve: 1 });
    expect(next.works.map((w) => w.assigned)).toEqual([4, 2, 0, 0, 1, 4, 0]);
    expect(next.marks).toEqual([{ id: 1, kind: 'gather' }]);
    expect(next.tool).toBeNull();
    // The same answers while nothing changed: the panel does not re-render.
    expect(port.query({ type: 'Marks' })).toBe(port.query({ type: 'Marks' }));
    expect(port.query({ type: 'Directives' })).toBe(port.query({ type: 'Directives' }));
    step();
    expect(presenter.getSnapshot()).toBe(next);
  });

  it('shows why a mark was turned down until the tool is armed again', () => {
    const { controller, presenter, step } = setup();
    controller.arm('avoid');
    controller.placeMark(10, 10);
    step();
    expect(presenter.getSnapshot().rejection).toBe('near-entrance');
    expect(presenter.getSnapshot().marks).toEqual([]);
    controller.arm('avoid');
    expect(presenter.getSnapshot().rejection).toBeNull();
    controller.placeMark(150, 0);
    step();
    expect(presenter.getSnapshot().rejection).toBeNull();
    expect(presenter.getSnapshot().marks).toEqual([{ id: 1, kind: 'avoid' }]);
    presenter.dispose();
  });
});

describe('DirectivesPresenter, the nest’s room', () => {
  it('tells when the ants fill the nest from the given share, or the young their chambers', () => {
    const { port, controller } = setup();
    const brood = { ants: 0, eggs: 0, larvae: 0, pupae: 0, room: 100 };
    const chambers = { crowded: false, full: { sugar: false, protein: false } };
    const query = port.query.bind(port);
    port.query = ((q: Parameters<typeof port.query>[0]) => {
      if (q.type === 'Chambers') return chambers;
      return q.type === 'Brood' ? brood : query(q);
    }) as typeof port.query;
    const presenter = new DirectivesPresenter(port, controller, UNIT, {
      maxMarks: 3,
      fillingFrom: 0.7,
    });
    presenter.refresh();
    expect(presenter.getSnapshot().filling).toBeNull();
    Object.assign(brood, { ants: 69, eggs: 10, larvae: 5, pupae: 4 });
    presenter.refresh();
    expect(presenter.getSnapshot().filling).toBeNull();
    brood.ants = 70;
    presenter.refresh();
    expect(presenter.getSnapshot().filling).toBe('nest');
    chambers.crowded = true;
    presenter.refresh();
    expect(presenter.getSnapshot().filling).toBe('brood');
  });

  it('never tells it where the room is not known', () => {
    const { presenter } = setup();
    presenter.refresh();
    expect(presenter.getSnapshot().filling).toBeNull();
  });

  it('tells where the workers are: outside, nursing and resting in the nest', () => {
    const labor = {
      scouts: 1,
      haulers: 0,
      tenders: 1,
      cleaners: 1,
      diggers: 1,
      carrying: 0,
      workers: 12,
      nurses: 3,
      jobs: [],
      trips: {},
    };
    const answers: Record<string, unknown> = {
      Labor: labor,
      Time: { worldMs: 0 },
      Directives: { shares: outsideSplit(12, 43, 45), shift: null },
    };
    const port = fakePort(answers);
    const presenter = new DirectivesPresenter(port, new ColonyController(port, 30), UNIT, {
      maxMarks: 3,
      fillingFrom: 0.7,
    });
    const crew = presenter.getSnapshot().crew;
    // The digger works in the nest, but counts with the outside works (M3-01).
    expect(crew).toEqual({ workers: 12, outside: 4, nurses: 3, resting: 5 });
    const works = presenter.getSnapshot().works;
    expect(works.find((row) => row.kind === 'dig')?.working).toBe(1);
    answers.Labor = { ...labor };
    presenter.refresh();
    expect(presenter.getSnapshot().crew).toBe(crew);
  });

  it('counts the foragers who found nothing with their own work, not with the scouts', () => {
    const shares = {
      forage: 3,
      tend: 2,
      clean: 1,
      dig: 0,
      scout: 2,
      nurse: 3,
      guard: 0,
      reserve: 1,
    };
    const idle = { haulers: 0, tenders: 1, cleaners: 0, diggers: 0, nurses: 3, workers: 12 };
    const port = fakePort({
      Labor: { scouts: 2, searchers: 4, carrying: 0, jobs: [], trips: {}, ...idle },
      Time: { worldMs: 0 },
      Directives: { shares, shift: null },
    });
    const presenter = new DirectivesPresenter(port, new ColonyController(port, 30), UNIT, {
      maxMarks: 3,
      fillingFrom: 0.7,
    });
    const rows = presenter.getSnapshot().works;
    expect(rows.map((w) => [w.kind, w.assigned, w.working, w.searching])).toEqual([
      ['forage', 3, 0, 3],
      ['tend', 2, 1, 1],
      ['clean', 1, 0, 0],
      ['dig', 0, 0, 0],
      ['scout', 2, 2, 0],
      ['nurse', 3, 3, 0],
      ['guard', 0, 0, 0],
    ]);
  });
});
