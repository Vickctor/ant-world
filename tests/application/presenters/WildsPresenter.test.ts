import { WildsPresenter } from '@application/presenters/WildsPresenter';
import type { Query, SimulationPort } from '@application/SimulationPort';
import { describe, expect, it } from 'vitest';

const LOG = {
  id: 'rottenLog',
  found: false,
  trail: false,
  open: false,
  lostToday: 0,
  danger: true,
};

function setup() {
  const world = { wallMs: 0, place: LOG, building: null as string | null };
  const handlers = new Map<string, (event: object) => void>();
  const port = {
    query: ({ type }: Query) => {
      if (type === 'Time') return { wallMs: world.wallMs };
      if (type === 'Wilds') return [world.place];
      return { building: world.building, items: [{ id: 'logPassage', progress: 0.427 }] };
    },
    on: (type: string, handler: (event: object) => void) => {
      handlers.set(type, handler);
      return () => handlers.delete(type);
    },
  } as unknown as SimulationPort;
  const presenter = new WildsPresenter(port, 5_000);
  const see = () => {
    presenter.refresh();
    return presenter.getSnapshot();
  };
  const tell = (type: string, event: object) => handlers.get(type)?.(event);
  return { world, see, tell, presenter, handlers };
}

describe('WildsPresenter', () => {
  it('tells where an area stands, from unknown to open', () => {
    const { world, see } = setup();
    const stage = () => see().places[0]?.stage;
    expect(stage()).toBe('unknown');
    world.place = { ...LOG, found: true };
    expect(stage()).toBe('found');
    // Nobody gathers there yet: nothing to warn of.
    expect(see().places[0]?.danger).toBe(false);
    world.place = { ...LOG, found: true, trail: true };
    expect(stage()).toBe('ready');
    world.building = 'logPassage';
    expect(see().places[0]).toMatchObject({ stage: 'building', percent: 42 });
    world.place = { ...LOG, found: true, open: true };
    expect(stage()).toBe('open');
    expect(see().places[0]?.danger).toBe(true);
  });

  it('tells the news for a while, and stops listening when it is put away', () => {
    const { world, see, tell, presenter, handlers } = setup();
    tell('WildFound', { place: 'rottenLog' });
    expect(see().news).toEqual({ place: 'rottenLog', what: 'found' });
    tell('WildStruck', { place: 'rottenLog', killed: false });
    expect(see().news?.what).toBe('scared');
    world.wallMs = 5_000;
    expect(see().news).toBeNull();
    presenter.dispose();
    expect(handlers.size).toBe(0);
  });
});
