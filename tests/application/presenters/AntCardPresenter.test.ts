import { SelectionController } from '@application/controllers/SelectionController';
import { AntCardPresenter } from '@application/presenters/AntCardPresenter';
import type { AntDetail, Query, SimulationPort } from '@application/SimulationPort';
import type { DomainEventOf } from '@domain/core/DomainEvent';
import { bioMs, MS_PER_DAY } from '@domain/core/units';
import { describe, expect, it } from 'vitest';

const DAY = MS_PER_DAY;
const NO_LIFE = {
  loads: 0,
  milkings: 0,
  feedings: 0,
  cleanings: 0,
  pellets: 0,
  led: 0,
  firstOutAt: null,
  firstLoadAt: null,
  firstMilkingAt: null,
};

function ant(over: Partial<AntDetail>): AntDetail {
  return {
    id: 1,
    name: 'Morzsa',
    caste: 'worker',
    bornAt: bioMs(0),
    activity: null,
    life: NO_LIFE,
    familiar: true,
    leaving: false,
    gone: null,
    ...over,
  } as AntDetail;
}

/** A port that knows the ants given, at biological time `now`. */
function setup(ants: readonly AntDetail[], nowDays = 40) {
  const world = { bioMs: nowDays * DAY };
  const known = new Map(ants.map((one) => [one.id, one]));
  const observed: ((event: DomainEventOf<'ObservationMade'>) => void)[] = [];
  const port = {
    send: () => {},
    on: (type: string, handler: (event: DomainEventOf<'ObservationMade'>) => void) => {
      if (type === 'ObservationMade') observed.push(handler);
      return () => {};
    },
    query: (query: Query) => {
      if (query.type === 'Time') return { bioMs: world.bioMs };
      if (query.type === 'Ant') return known.get(query.id) ?? null;
      return null;
    },
  } as unknown as SimulationPort;
  const selection = new SelectionController(port);
  const presenter = new AntCardPresenter(port, selection);
  const observe = (event: DomainEventOf<'ObservationMade'>) => {
    for (const handler of observed) handler(event);
  };
  const card = () => presenter.getSnapshot().card;
  return { world, known, selection, card, presenter, observe };
}

describe('AntCardPresenter', () => {
  it('tells what the ant has done, and how old it was when it first did it', () => {
    const hatched = ant({
      bornAt: bioMs(10 * DAY),
      life: {
        ...NO_LIFE,
        loads: 12,
        milkings: 3,
        pellets: 40,
        led: 0,
        firstOutAt: bioMs(10.5 * DAY),
        firstLoadAt: bioMs(13.2 * DAY),
      },
    });
    const { selection, card } = setup([hatched]);
    selection.select(1);

    expect(card()).toMatchObject({ ageDays: 30, gone: null, leaving: false });
    expect(card()?.life).toEqual({
      loads: 12,
      milkings: 3,
      feedings: 0,
      cleanings: 0,
      pellets: 40,
      led: 0,
      firstOutDay: 0,
      firstLoadDay: 3,
      firstMilkingDay: null,
    });
  });

  it('leaves out the firsts of an ant older than the game: nobody counted them', () => {
    const founder = ant({
      bornAt: bioMs(-58 * DAY),
      life: { ...NO_LIFE, loads: 2, firstOutAt: bioMs(0.2 * DAY), firstLoadAt: bioMs(0.4 * DAY) },
    });
    const { selection, card } = setup([founder]);
    selection.select(1);

    expect(card()?.life).toMatchObject({ loads: 2, firstOutDay: null, firstLoadDay: null });
  });

  it('shows an ant that is gone as a memorial: its age at the end, and how long ago', () => {
    const gone = ant({
      bornAt: bioMs(5 * DAY),
      gone: { at: bioMs(36.5 * DAY), cause: 'hunger' },
    });
    const { selection, presenter, card } = setup([gone]);
    selection.select(1);

    expect(card()).toMatchObject({ ageDays: 31, gone: { cause: 'hunger', daysAgo: 3 } });
    expect(presenter.getSnapshot().following).toBe(false);
  });

  it('follows a living ant it opens, and says when it is leaving for good', () => {
    const { selection, presenter, card } = setup([ant({ leaving: true })]);
    selection.select(1);

    expect(presenter.getSnapshot().following).toBe(true);
    expect(card()?.leaving).toBe(true);
  });

  it('keeps the same card while nothing changes, and has none for an ant nobody knows', () => {
    const { selection, presenter, card, known } = setup([ant({})]);
    selection.select(1);
    const before = card();
    presenter.refresh();
    expect(card()).toBe(before);

    known.clear();
    presenter.refresh();
    expect(card()).toBeNull();
  });

  it('shows the observation just made on the picked ant, until another ant is picked (M2-07b)', () => {
    const { selection, presenter, observe } = setup([ant({ id: 1 }), ant({ id: 2 })]);
    selection.select(1);
    observe({ type: 'ObservationMade', id: 'feedLarva', antId: 1 });
    expect(presenter.getSnapshot().observed).toBe('feedLarva');
    selection.select(2);
    expect(presenter.getSnapshot().observed).toBeNull();
  });
});
