import { JOURNAL_BALANCE } from '@content/balance/journal';
import {
  FAVOURITE_COMMAND_HANDLERS,
  favouriteCount,
} from '@domain/colony/favouriteCommandHandlers';
import type { SimState } from '@domain/sim/SimState';
import { Squads } from '@domain/squad/Squads';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { createState } from '../../support/testSimulation';

const { SetFavourite } = FAVOURITE_COMMAND_HANDLERS;

function withColony(workers = 10): SimState {
  return { ...createState(), colony: testColony(1, 1, workers) };
}

const star = (antId: number, on = true) => ({ type: 'SetFavourite', antId, on }) as const;

describe('SetFavourite', () => {
  it('stars an ant, which the colony then knows, and takes the star away', () => {
    const state = withColony();
    const ant = state.colony?.population.byId(3);
    expect(SetFavourite.validate(state, star(3))).toBeNull();
    SetFavourite.apply(state, star(3));
    expect(ant?.favourite).toBe(true);
    expect(ant?.familiar).toBe(true);
    expect(SetFavourite.validate(state, star(3))).toBe('no-change');
    SetFavourite.apply(state, star(3, false));
    expect(ant?.favourite).toBe(false);
    // Known it stays: the player has met it.
    expect(ant?.familiar).toBe(true);
    expect(SetFavourite.validate(state, star(3, false))).toBe('no-change');
  });

  it("takes a squad's leader off its head with the star", () => {
    const squads = new Squads([]);
    const state = { ...withColony(), squads };
    const order = { x: 0, z: 0, prey: null, item: null, radiusMm: 25 };
    const pursuit = { awake: true, attacking: false, waitedMs: 0 };
    const carried = { sugarMg: 0, proteinMg: 0, waterMg: 0, materialMg: 0 };
    squads.form({
      slot: 1,
      ...order,
      ...pursuit,
      sent: 1,
      ants: [2],
      loads: 0,
      carried,
      leader: null,
    });
    const squad = squads.bySlot(1);
    if (!squad) throw new Error('a squad expected');
    SetFavourite.apply(state, star(3));
    squads.head(squad, 3);
    SetFavourite.apply(state, star(3, false));
    expect(squad.leader).toBeNull();
  });

  it('keeps five at most', () => {
    const state = withColony();
    for (let id = 2; id < 2 + JOURNAL_BALANCE.favourites; id++) SetFavourite.apply(state, star(id));
    expect(state.colony && favouriteCount(state.colony)).toBe(JOURNAL_BALANCE.favourites);
    expect(SetFavourite.validate(state, star(9))).toBe('too-many');
    // Taking one away makes room.
    SetFavourite.apply(state, star(2, false));
    expect(SetFavourite.validate(state, star(9))).toBeNull();
  });

  it('turns down an ant that is not there, and a bad value', () => {
    const state = withColony();
    expect(SetFavourite.validate(state, star(99))).toBe('not-found');
    expect(SetFavourite.validate(createState(), star(2))).toBe('not-found');
    const bad = { type: 'SetFavourite', antId: 2, on: 'yes' } as unknown as ReturnType<typeof star>;
    expect(SetFavourite.validate(state, bad)).toBe('invalid-value');
  });
});
