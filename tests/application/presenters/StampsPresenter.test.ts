import { StampNoticePresenter } from '@application/presenters/StampNoticePresenter';
import { StampsPresenter } from '@application/presenters/StampsPresenter';
import type { StampsInfo } from '@application/queries/journalAnswers';
import type { Query, SimulationPort } from '@application/SimulationPort';
import { STAMP_BOOK } from '@content/balance/stamps';
import type { StampId } from '@domain/progress/Stamp';
import type { Command } from '@domain/sim/Command';
import { describe, expect, it } from 'vitest';

const DAY = 86_400_000;
const SHOW_MS = 45_000;

/** A port whose stamps the test sets, sending into `sent`. */
function setup(initial: StampsInfo | null = { sinceWorldMs: 0, earned: [], unseen: 0 }) {
  const world = { wallMs: 0, stamps: initial };
  const sent: Command[] = [];
  const port = {
    query: (query: Query) => {
      if (query.type === 'Time') return { wallMs: world.wallMs };
      if (query.type === 'Stamps') return world.stamps;
      return null;
    },
    send: (command: Command) => {
      sent.push(command);
      return true;
    },
  } as unknown as SimulationPort;
  /** The colony earns these stamps at `worldMs`; the new ones are unseen. */
  const earn = (worldMs: number, ...ids: StampId[]) => {
    const last = world.stamps ?? { sinceWorldMs: 0, earned: [], unseen: 0 };
    world.stamps = {
      sinceWorldMs: last.sinceWorldMs,
      earned: [...last.earned, ...ids.map((id) => ({ id, worldMs }))],
      unseen: last.unseen + ids.length,
    };
  };
  const see = () => {
    if (world.stamps) world.stamps = { ...world.stamps, unseen: 0 };
  };
  return { world, sent, port, earn, see };
}

describe('StampsPresenter', () => {
  it('lays every stamp of the book in its row, empty until earned', () => {
    const { port } = setup();
    const presenter = new StampsPresenter(port, STAMP_BOOK);
    presenter.refresh();
    const vm = presenter.getSnapshot();
    expect(vm.rows.map((row) => row.group)).toEqual([
      'brood',
      'size',
      'garden',
      'time',
      'observer',
    ]);
    expect(vm.total).toBe(STAMP_BOOK.length);
    expect(vm.earned).toBe(0);
    expect(vm.rows.flatMap((row) => row.stamps).every((cell) => cell.earned === null)).toBe(true);
    const size = vm.rows.find((row) => row.group === 'size');
    expect(size?.stamps.map((cell) => cell.value)).toEqual([25, 50, 100, 200]);
  });

  it('tells when a stamp came, since when the journal runs, and which are new', () => {
    const { port, earn } = setup({ sinceWorldMs: 2 * DAY, earned: [], unseen: 0 });
    earn(2 * DAY + 3_600_000, 'firstEgg');
    earn(5 * DAY, 'firstPupa');
    const presenter = new StampsPresenter(port, STAMP_BOOK);
    presenter.refresh();
    const brood = presenter.getSnapshot().rows[0]?.stamps ?? [];
    expect(brood[0]).toMatchObject({
      id: 'firstEgg',
      earned: { worldMs: 2 * DAY + 3_600_000 },
      fresh: true,
    });
    expect(brood[1]).toMatchObject({ id: 'firstPupa', earned: { worldMs: 5 * DAY }, fresh: true });
    expect(presenter.getSnapshot().sinceWorldMs).toBe(2 * DAY);
    expect(brood[2]).toMatchObject({ id: 'firstWorker', earned: null, fresh: false });
    expect(presenter.getSnapshot().unseen).toBe(2);
  });

  it('keeps its view model while the stamps stay', () => {
    const { port } = setup();
    const presenter = new StampsPresenter(port, STAMP_BOOK);
    presenter.refresh();
    const before = presenter.getSnapshot();
    presenter.refresh();
    expect(presenter.getSnapshot()).toBe(before);
  });

  it('tells the model when the player looks at new stamps, and only then', () => {
    const { port, sent, earn } = setup();
    const presenter = new StampsPresenter(port, STAMP_BOOK);
    presenter.refresh();
    presenter.see();
    expect(sent).toEqual([]);
    earn(DAY, 'firstEgg');
    presenter.refresh();
    presenter.see();
    expect(sent).toEqual([{ type: 'SeeStamps' }]);
  });

  it('has nothing without a colony', () => {
    const { port } = setup(null);
    const presenter = new StampsPresenter(port, STAMP_BOOK);
    presenter.refresh();
    expect(presenter.getSnapshot().rows).toEqual([]);
  });
});

describe('StampNoticePresenter', () => {
  function notice(initial?: StampsInfo) {
    const env = setup(initial);
    const quiet = { busy: false };
    const presenter = new StampNoticePresenter(env.port, SHOW_MS, quiet);
    const card = () => {
      presenter.refresh();
      return presenter.getSnapshot().notice;
    };
    return { ...env, quiet, presenter, card };
  }

  it('stamps a card when the colony earns a stamp', () => {
    const { earn, card } = notice();
    expect(card()).toBeNull();
    earn(DAY, 'firstWorker');
    expect(card()?.stamps).toEqual(['firstWorker']);
  });

  it('fades after its time, or as soon as the player looked at the journal', () => {
    const { world, earn, see, card } = notice();
    earn(DAY, 'firstEgg');
    const first = card();
    world.wallMs = SHOW_MS - 1;
    expect(card()).toBe(first);
    world.wallMs = SHOW_MS;
    expect(card()).toBeNull();
    earn(2 * DAY, 'firstPupa');
    expect(card()?.stamps).toEqual(['firstPupa']);
    see();
    expect(card()).toBeNull();
  });

  it('adds a stamp earned while a card shows to it, as a new card', () => {
    const { earn, card } = notice();
    earn(DAY, 'firstEgg');
    const first = card();
    earn(DAY, 'day');
    const second = card();
    expect(second?.stamps).toEqual(['firstEgg', 'day']);
    expect(second?.key).not.toBe(first?.key);
  });

  it('holds the stamps of a catch-up until its summary is closed, then tells them on one card', () => {
    const { quiet, earn, card } = notice();
    quiet.busy = true;
    earn(DAY, 'firstEgg');
    earn(2 * DAY, 'firstPupa', 'week');
    expect(card()).toBeNull();
    quiet.busy = false;
    expect(card()?.stamps).toEqual(['firstEgg', 'firstPupa', 'week']);
  });

  it('makes no news of the stamps the game had when it was loaded', () => {
    const { card } = notice({
      sinceWorldMs: 0,
      earned: [{ id: 'firstEgg', worldMs: 0 }],
      unseen: 1,
    });
    expect(card()).toBeNull();
  });

  it('can be put away', () => {
    const { earn, card, presenter } = notice();
    earn(DAY, 'firstEgg');
    expect(card()).not.toBeNull();
    presenter.dismiss();
    expect(presenter.getSnapshot().notice).toBeNull();
    expect(card()).toBeNull();
  });
});
