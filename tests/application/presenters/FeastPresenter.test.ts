import { FeastPresenter } from '@application/presenters/FeastPresenter';
import type { Query, SimulationPort } from '@application/SimulationPort';
import type { DomainEvent } from '@domain/core/DomainEvent';
import type { Command } from '@domain/sim/Command';
import { describe, expect, it } from 'vitest';

const HOUR = 3_600_000;
const RULES = {
  ...{ toldMs: 5_000, asksMs: 2 * HOUR, mostSquads: 3, mostPosts: 3, squadAnts: 15 },
  nearMm: 25,
};
const FEAST = { foodId: 7, kind: 'raspberry', x: 100, z: 50, ageMs: 0 };

function setup() {
  const world = {
    wallMs: 0,
    feast: FEAST as typeof FEAST | null,
    free: 40,
    squads: [] as { x: number; z: number }[],
    posts: [{ slot: 0, x: 0, z: 0 }],
    crew: { guard: 2, reserve: 40 },
  };
  const sent: Command[] = [];
  const handlers = new Map<string, (event: never) => void>();
  const port = {
    query: ({ type }: Query) => {
      const { wallMs, feast, free, squads, posts, crew } = world;
      if (type === 'Time') return { wallMs };
      if (type === 'Feast') return feast;
      if (type === 'Squads') return { free, squads, posts, strongAt: 8 };
      if (type === 'Directives') return { shares: crew, inSquads: 0 };
      return null;
    },
    send: (command: Command) => sent.push(command) > 0,
    on: (type: string, handler: (event: never) => void) => {
      handlers.set(type, handler);
      return () => handlers.delete(type);
    },
  } as unknown as SimulationPort;
  const quiet = { notesOn: true, busy: false };
  const presenter = new FeastPresenter(port, RULES, quiet);
  const see = () => {
    presenter.refresh();
    return presenter.getSnapshot();
  };
  const emit = (event: DomainEvent) => handlers.get(event.type)?.(event as never);
  return { world, sent, quiet, presenter, see, emit };
}

describe('FeastPresenter', () => {
  it('offers a squad and a strong guard, and sends them', () => {
    const { world, sent, presenter, see } = setup();
    expect(see().card).toEqual({ kind: 'raspberry', answers: ['haul', 'guard'] });
    presenter.answer('haul');
    expect(sent).toEqual([
      { type: 'FormSquad', x: 100, z: 50, count: 15, foodId: 7, preyId: null },
    ]);
    world.squads = [{ x: 100, z: 50 }];
    expect(see().card?.answers).toEqual(['guard']);
    presenter.answer('guard');
    expect(sent.slice(1)).toEqual([
      { type: 'PlacePost', x: 100, z: 50 },
      { type: 'AssignWorkers', kind: 'guard', count: 8 },
    ]);
    world.posts.push({ slot: 1, x: 100, z: 50 });
    expect(see().card).toBeNull();
  });

  it('keeps the other posts as strong, as far as free ants go', () => {
    const { world, sent, presenter } = setup();
    world.posts = [{ slot: 1, x: -100, z: 0 }];
    presenter.answer('guard');
    expect(sent.at(-1)).toEqual({ type: 'AssignWorkers', kind: 'guard', count: 16 });
    world.crew = { guard: 2, reserve: 3 };
    presenter.answer('guard');
    expect(sent.at(-1)).toEqual({ type: 'AssignWorkers', kind: 'guard', count: 5 });
  });

  it('asks only for a while, not once put away, and nothing that cannot be done', () => {
    const { world, quiet, presenter, see } = setup();
    world.feast = { ...FEAST, ageMs: 2 * HOUR };
    expect(see().card).toBeNull();
    world.feast = FEAST;
    quiet.notesOn = false;
    expect(see().card?.answers).toEqual([]);
    quiet.notesOn = true;
    world.free = 0;
    world.crew = { guard: 0, reserve: 0 };
    expect(see().card).toBeNull();
    world.free = 9;
    expect(see().card?.answers).toEqual(['haul']);
    presenter.dismiss();
    expect(see().card).toBeNull();
    world.feast = { ...FEAST, foodId: 8 };
    expect(see().card).not.toBeNull();
  });

  it('tells for a while how it ended', () => {
    const { world, see, emit } = setup();
    world.feast = null;
    emit({ type: 'FeastOver', foodId: 7, kind: 'raspberry', eaten: true, takenMg: 90 });
    expect(see()).toEqual({ card: null, news: { kind: 'raspberry', eaten: true, takenMg: 90 } });
    world.wallMs = 5_000;
    expect(see().news).toBeNull();
  });
});
