import { DeparturesPresenter } from '@application/presenters/DeparturesPresenter';
import type { Query, SimulationPort } from '@application/SimulationPort';
import type { DomainEvent } from '@domain/core/DomainEvent';
import { describe, expect, it } from 'vitest';

type Departure = Extract<DomainEvent, { type: 'AntDeparted' }>;

const LIMITS = { showMs: 1_000, max: 2 };

/** A port with a wall clock, the ants the colony remembers, and one listener for the news. */
function setup() {
  const world = { wallMs: 0, living: 3 };
  const remembered = new Map<number, { id: number; name: string; caste: string }>();
  let handler: ((event: Departure) => void) | null = null;
  const port = {
    query: (query: Query) => {
      if (query.type === 'Time') return { wallMs: world.wallMs };
      if (query.type === 'Colony') return { ants: new Array(world.living).fill(null) };
      if (query.type === 'Ant') return remembered.get(query.id) ?? null;
      return null;
    },
    on: (_type: string, listener: (event: Departure) => void) => {
      handler = listener;
      return () => {
        handler = null;
      };
    },
  } as unknown as SimulationPort;
  const presenter = new DeparturesPresenter(port, LIMITS);
  /** Ant `id` leaves the colony; the colony remembers the ones the player knew. */
  const depart = (id: number, familiar = true, cause: Departure['cause'] = 'age') => {
    if (familiar) remembered.set(id, { id, name: `Ant ${id}`, caste: 'worker' });
    handler?.({ type: 'AntDeparted', antId: id, caste: 'worker', cause, familiar });
  };
  return { world, presenter, depart, listening: () => handler !== null };
}

describe('DeparturesPresenter', () => {
  it('tells of an ant the player knew, with its name and what happened', () => {
    const { presenter, depart } = setup();
    depart(7, true, 'hunger');

    expect(presenter.getSnapshot().notices).toEqual([
      { key: 1, antId: 7, name: 'Ant 7', caste: 'worker', cause: 'hunger' },
    ]);
    expect(presenter.getSnapshot().showMs).toBe(LIMITS.showMs);
  });

  it('says nothing of an ant the player never met', () => {
    const { presenter, depart } = setup();
    depart(7, false);

    expect(presenter.getSnapshot().notices).toEqual([]);
  });

  it('lets a line go when its time is over, and keeps the newer one', () => {
    const { world, presenter, depart } = setup();
    depart(1);
    world.wallMs = 600;
    depart(2, true, 'farewell');
    world.wallMs = 999;
    presenter.refresh();
    expect(presenter.getSnapshot().notices.map((n) => n.antId)).toEqual([1, 2]);

    world.wallMs = 1_000;
    presenter.refresh();
    expect(presenter.getSnapshot().notices.map((n) => n.antId)).toEqual([2]);

    world.wallMs = 1_600;
    presenter.refresh();
    expect(presenter.getSnapshot().notices).toEqual([]);
  });

  it('shows the newest lines when more come than fit', () => {
    const { presenter, depart } = setup();
    depart(1);
    depart(2);
    depart(3);

    expect(presenter.getSnapshot().notices.map((n) => n.antId)).toEqual([2, 3]);
    expect(presenter.getSnapshot().notices.map((n) => n.key)).toEqual([2, 3]);
  });

  it('takes a line away when the player closes it', () => {
    const { presenter, depart } = setup();
    depart(1);
    depart(2);
    presenter.dismiss(1);

    expect(presenter.getSnapshot().notices.map((n) => n.antId)).toEqual([2]);
  });

  it('keeps the same list while nothing changes, so the view does not draw again', () => {
    const { world, presenter, depart } = setup();
    depart(1);
    const before = presenter.getSnapshot().notices;
    world.wallMs = 500;
    presenter.refresh();

    expect(presenter.getSnapshot().notices).toBe(before);
  });

  it('says when the colony has no ant left', () => {
    const { world, presenter } = setup();
    presenter.refresh();
    expect(presenter.getSnapshot().ended).toBe(false);

    world.living = 0;
    presenter.refresh();
    expect(presenter.getSnapshot().ended).toBe(true);
  });

  it('stops listening when it is let go', () => {
    const { presenter, depart, listening } = setup();
    presenter.dispose();
    depart(1);

    expect(listening()).toBe(false);
    expect(presenter.getSnapshot().notices).toEqual([]);
  });
});
