import { ReturnPresenter } from '@application/presenters/ReturnPresenter';
import type { SimulationPort } from '@application/SimulationPort';
import { RETURN_BALANCE } from '@content/balance/returns';
import { describe, expect, it, vi } from 'vitest';

/** A colony as the queries tell of it: 20 gatherers, 10 free, everything well. */
function colony() {
  return {
    record: { seen: false, ended: false, toWall: 1, departed: { spider: 0 } },
    shares: { forage: 20, clean: 2, dig: 2, guard: 0, reserve: 12 } as Record<string, number>,
    needs: { sugar: 90, protein: 90, cleanliness: 90 },
    chambers: { crowded: false, full: { sugar: false, protein: false }, young: 5, youngRoom: 10 },
    richness: [1.2, 0.9, 1.1],
    ration: 'full',
    busy: false,
  };
}

type State = ReturnType<typeof colony>;

function presenter(change: (state: State) => void) {
  const state = colony();
  change(state);
  const level = (kind: keyof State['needs']) => ({ level: state.needs[kind] });
  const answers: Record<string, () => unknown> = {
    Absence: () => state.record,
    Directives: () => ({ shares: state.shares, inSquads: 2, ration: state.ration }),
    Needs: () => ({
      ...{ sugar: level('sugar'), protein: level('protein') },
      cleanliness: level('cleanliness'),
    }),
    Grounds: () => ({
      ...{ home: 1, chosen: 1 },
      areas: state.richness.map((richness, area) => {
        return { area, x: (area - 1) * 1000 * (area === 0 ? 2 : 1), z: 0, known: true, richness };
      }),
    }),
    Chambers: () => state.chambers,
    Brood: () => ({ pace: 'usual' }),
  };
  const send = vi.fn();
  const port = { query: ({ type }: { type: string }) => answers[type]?.(), send };
  const returns = new ReturnPresenter(port as unknown as SimulationPort, RETURN_BALANCE, state);
  returns.refresh();
  return { returns, state, send, waiting: () => returns.getSnapshot().waiting };
}

describe('ReturnPresenter', () => {
  it('asks nothing of a player whose colony is well, or whose absence was read before', () => {
    expect(presenter(() => {}).waiting()).toEqual([]);
    const read = presenter((s) => {
      s.record.seen = true;
      s.needs.protein = 0;
    });
    expect(read.waiting()).toEqual([]);
  });

  it('waits until the absence is caught up', () => {
    const { returns, state, waiting } = presenter((s) => {
      s.busy = true;
      s.needs.protein = 10;
    });
    expect(waiting()).toEqual([]);
    state.busy = false;
    returns.refresh();
    expect(waiting()).toHaveLength(1);
  });

  it('offers a hungry colony the nearest richer ground, more gatherers or less food', () => {
    const { waiting, returns, send } = presenter((s) => {
      s.needs.protein = 10;
    });
    const [hungry] = waiting();
    expect(hungry).toMatchObject({ id: 'hungry', amount: 10 });
    expect(hungry?.answers.map(({ id, amount }) => [id, amount])).toEqual([
      ['richerGround', 100],
      ['moreForagers', 10],
      ['eatLess', 0],
      ['leave', 0],
    ]);
    returns.answer('hungry', 'richerGround');
    expect(send.mock.calls).toEqual([[{ type: 'ChooseGrounds', area: 2 }]]);
    expect(waiting()).toEqual([]);
  });

  it('tells an exhausted ground from an empty store', () => {
    const { waiting } = presenter((s) => {
      s.richness[1] = 0.2;
    });
    expect(waiting()).toMatchObject([{ id: 'tired', amount: 20 }]);
  });

  it('sends nobody from a rich ground to a poorer one', () => {
    const { waiting } = presenter((s) => {
      s.needs.protein = 10;
      s.richness[1] = 1.3;
    });
    expect(waiting()[0]?.answers.map(({ id }) => id)).not.toContain('richerGround');
  });

  it('asks three things at most, the most pressing first', () => {
    const { waiting } = presenter((s) => {
      s.needs.sugar = 20;
      s.needs.cleanliness = 20;
      s.record.departed.spider = 3;
      s.chambers.crowded = true;
    });
    expect(waiting().map(({ id }) => id)).toEqual(['hungry', 'spider', 'crowded']);
  });

  it('moves the ants from the split as it is at the answer', () => {
    const { returns, state, send } = presenter((s) => {
      s.record.departed.spider = 3;
      s.needs.cleanliness = 20;
    });
    returns.answer('spider', 'fewerOut');
    expect(send).toHaveBeenLastCalledWith({ type: 'AssignWorkers', kind: 'forage', count: 10 });
    state.shares.forage = 10;
    returns.answer('dirty', 'foragersClean');
    expect(send.mock.calls.slice(1)).toEqual([
      [{ type: 'AssignWorkers', kind: 'forage', count: 5 }],
      [{ type: 'AssignWorkers', kind: 'clean', count: 7 }],
    ]);
  });

  it('leaves everything as it is when the player says so', () => {
    const { returns, send, waiting } = presenter((s) => {
      s.chambers.full.sugar = true;
    });
    expect(waiting()[0]?.id).toBe('full');
    returns.answer('full', 'leave');
    expect(send).not.toHaveBeenCalled();
    expect(waiting()).toEqual([]);
  });
});
