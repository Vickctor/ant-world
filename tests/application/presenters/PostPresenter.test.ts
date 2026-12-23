import { GuardController } from '@application/controllers/GuardController';
import { PostPresenter } from '@application/presenters/PostPresenter';
import type { PostInfo } from '@application/squadsInfo';
import { describe, expect, it } from 'vitest';
import { fakePort } from '../../support/fakePort';

const RULES = { most: 3, strong: 8, nearMm: 100, plants: [{ x: 100, z: 0 }], toldMs: 1_000 };

const post = (over: Partial<PostInfo> = {}): PostInfo => ({
  ...{ slot: 1, x: 80, z: 0, radiusMm: 25, guards: 8, soldiers: 0, arrived: 8, called: 0 },
  ...{ fighting: false, rest: null, ...over },
});

function setup(posts: readonly PostInfo[], known = true) {
  const port = fakePort({
    Squads: { version: 0, idle: 0, guards: 8, free: 8, resting: 0, squads: [], posts },
    Aphids: { colonies: [{ plant: 0, known }] },
    Time: { wallMs: 0 },
  });
  const controller = new GuardController(port, 25);
  const presenter = new PostPresenter(port, controller, RULES);
  presenter.refresh();
  return { controller, presenter, model: () => presenter.getSnapshot() };
}

describe('PostPresenter', () => {
  it('says what a post guards and whether it is enough for the spider', () => {
    const states = [
      post(),
      post({ slot: 2, x: -90, guards: 7, arrived: 7 }),
      post({ slot: 3, x: 0, guards: 8, arrived: 2 }),
    ];
    const { model } = setup(states);
    expect(model().posts.map(({ target, state }) => [target, state])).toEqual([
      ['aphids', 'strong'],
      ['place', 'weak'],
      ['aphids', 'going'],
    ]);
    expect(model().full).toBe(true);
    expect(setup([post()], false).model().posts[0]?.target).toBe('place');
    expect(setup([post({ slot: 0 })]).model()).toMatchObject({ full: false });
    expect(setup([post({ slot: 0 })]).model().posts[0]?.target).toBe('entrance');
  });

  it('tells why nobody is there', () => {
    const state = (over: Partial<PostInfo>) => setup([post(over)]).model().posts[0]?.state;
    expect(state({ guards: 0, arrived: 0 })).toBe('empty');
    expect(state({ guards: 0, arrived: 0, called: 3 })).toBe('away');
    expect(state({ arrived: 0, rest: 'weather' })).toBe('weather');
    expect(state({ fighting: true })).toBe('fighting');
  });

  it('follows the tool, and puts it away once a post is marked', () => {
    const { controller, model } = setup([post()]);
    controller.arm();
    expect(model().armed).toBe(true);
    controller.place(10, 20);
    expect(model().armed).toBe(false);
  });
});
