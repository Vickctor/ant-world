import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import { Guards, NO_GUARD } from '@domain/guard/Guards';
import { parseGuard } from '@domain/guard/parseSavedGuard';
import { SaveFormatError } from '@domain/sim/saveFields';
import { NOTHING_CARRIED } from '@domain/squad/Squad';
import { Squads } from '@domain/squad/Squads';
import { describe, expect, it } from 'vitest';

const RULES = DIRECTIVES_BALANCE.guards;

function setup() {
  const guards = new Guards(NO_GUARD, RULES);
  guards.mark(1, 100, 0);
  guards.mark(2, -100, 0);
  const squads = new Squads([], [], guards);
  const stand = (slot: number, ...ants: number[]) => {
    const post = guards.bySlot(slot);
    if (!post) throw new Error('a post expected');
    for (const ant of ants) guards.post(ant, post);
  };
  const form = (...ants: number[]) => squads.form({ slot: 1, ...order, ...FRESH, ants });
  return { guards, squads, stand, form };
}
const first = (squads: Squads) => {
  const [squad] = squads.list;
  if (!squad) throw new Error('a squad expected');
  return squad;
};
const order = {
  x: 0,
  z: 0,
  radiusMm: 25,
  item: null,
  prey: null,
  awake: false,
  loads: 0,
  carried: NOTHING_CARRIED,
};
const FRESH = { sent: 1, attacking: false, waitedMs: 0, leader: null };

describe('Guards', () => {
  it('are no free ants, and take nothing from the reserve', () => {
    const { guards, squads, stand, form } = setup();
    stand(1, 5, 6);
    expect([guards.size, squads.size, squads.has(5), squads.has(7)]).toEqual([2, 0, true, false]);
    expect(squads.of(5)).toBe(guards.bySlot(1)?.watch);
    form(5, 7);
    // Ant 5 is the guard's, ant 7 the reserve's.
    expect([guards.size, guards.called, squads.size]).toEqual([2, 1, 1]);
    expect(squads.of(5)?.slot).toBe(1);
    squads.end(first(squads));
    expect([guards.called, squads.size]).toEqual([0, 0]);
    expect(squads.of(5)).toBe(guards.bySlot(1)?.watch);
  });

  it('keep the spider off from eight on, round their post only', () => {
    const { guards, stand } = setup();
    stand(1, 1, 2, 3, 4, 5, 6, 7);
    expect([guards.strong, guards.covers(100, 0)]).toEqual([false, false]);
    stand(1, 8);
    expect(guards.strong).toBe(true);
    expect(guards.covers(100, RULES.alertMm)).toBe(true);
    expect(guards.covers(-100, 0)).toBe(false);
  });

  it('keep it off with fewer, brave guards (M5-04)', () => {
    const { guards, stand } = setup();
    stand(1, 1, 2, 3, 4, 5, 6);
    expect(guards.strong).toBe(false);
    guards.strongAt = 6;
    expect(guards.strong).toBe(true);
    expect(guards.covers(100, RULES.alertMm)).toBe(true);
  });

  it('lose the dead, at their post or in a squad', () => {
    const { guards, squads, stand, form } = setup();
    stand(2, 1, 2, 3);
    form(1, 2);
    const alive = (id: number) => id !== 1 && id !== 3;
    squads.keep(alive);
    guards.keep(alive);
    expect([guards.size, guards.called]).toEqual([1, 1]);
  });

  it('come back from the save as they were, and refuse a broken one', () => {
    const { guards, stand, form } = setup();
    stand(1, 1, 2, 3);
    form(2);
    const saved = JSON.parse(JSON.stringify(guards.data()));
    const again = new Guards(parseGuard(saved), RULES);
    expect(again.data()).toEqual(guards.data());
    const twice = { ...saved, called: [{ ant: 1, post: 1 }] };
    expect(() => parseGuard(twice)).toThrow(SaveFormatError);
    expect(() => parseGuard({ posts: [] })).toThrow(SaveFormatError);
  });
});
