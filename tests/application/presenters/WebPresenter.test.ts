import { WebPresenter } from '@application/presenters/WebPresenter';
import type { Query, SimulationPort } from '@application/SimulationPort';
import type { Command } from '@domain/sim/Command';
import { describe, expect, it } from 'vitest';

const RULES = {
  ...{ toldMs: 5_000, markMm: 30, mostMarks: 8, mostSquads: 3, squadAnts: 15 },
  ...{ fewest: 8, nearMm: 40 },
};
const WEB = { id: 3, x: 100, z: 50, radiusMm: 18, torn: 0, caught: 1, avoided: false };

function setup() {
  const world = {
    ...{ wallMs: 0, web: WEB as typeof WEB | null, free: 40, marks: [] as object[] },
    ...{ squads: [] as { x: number; z: number }[], posts: [] as { x: number; z: number }[] },
  };
  const sent: Command[] = [];
  let gone: (event: object) => void = () => {};
  const port = {
    query: ({ type }: Query) => {
      const { wallMs, web, free, squads, posts, marks } = world;
      if (type === 'Time') return { wallMs };
      if (type === 'Web') return web;
      if (type === 'Squads') return { free, squads, posts };
      if (type === 'Marks') return { marks };
      return null;
    },
    send: (command: Command) => sent.push(command),
    on: (_: string, handler: typeof gone) => {
      gone = handler;
      return () => {};
    },
  } as unknown as SimulationPort;
  const quiet = { notesOn: true, busy: false };
  const presenter = new WebPresenter(port, RULES, quiet);
  const see = () => {
    presenter.refresh();
    return presenter.getSnapshot();
  };
  return { world, sent, quiet, presenter, see, end: (event: object) => gone(event) };
}

describe('WebPresenter', () => {
  it('offers the way round and a squad, and sends them', () => {
    const { world, sent, presenter, see } = setup();
    expect(see().card).toEqual({ caught: 1, answers: ['avoid', 'tear'] });
    presenter.answer('avoid');
    presenter.answer('tear');
    expect(sent).toEqual([
      { type: 'MarkSurface', kind: 'avoid', x: 100, z: 50, radiusMm: 30 },
      { type: 'FormSquad', x: 100, z: 50, count: 15, foodId: null, preyId: null },
    ]);
    world.web = { ...WEB, avoided: true };
    expect(see().card).toBeNull();
  });

  it('offers only what can be done', () => {
    const { world, see } = setup();
    world.free = 7;
    expect(see().card?.answers).toEqual(['avoid']);
    world.marks = Array.from({ length: 8 }, () => ({}));
    expect(see().card?.answers).toEqual([]);
  });

  it('puts the card away until the next web', () => {
    const { world, presenter, see } = setup();
    see();
    presenter.dismiss();
    expect(see().card).toBeNull();
    world.web = { ...WEB, id: 4 };
    expect(see().card).not.toBeNull();
  });

  it('tells how the tearing goes, and how it ended, for a while', () => {
    const { world, see, end } = setup();
    world.web = { ...WEB, torn: 0.426 };
    world.squads = [{ x: 100, z: 50 }];
    expect(see()).toEqual({ card: null, tearing: 43, news: null });
    // The squad is called off: nobody tears it, and the choice is the player's again.
    world.squads = [];
    expect(see()).toMatchObject({ card: { answers: ['avoid', 'tear'] }, tearing: null });
    world.posts = [{ x: 90, z: 50 }];
    expect(see().tearing).toBe(43);
    world.web = null;
    end({ type: 'WebGone', torn: true, caught: 1, killed: true });
    expect(see().news).toEqual({ torn: true, caught: 1, killed: true });
    world.wallMs = 5_000;
    expect(see().news).toBeNull();
  });
});
