import { DIFFICULTIES } from '@content/balance/difficulty';
import { GROUNDS_BALANCE } from '@content/balance/grounds';
import { SIGHT_BALANCE } from '@content/balance/sight';
import { FOREST } from '@content/blueprints/forest';
import type { SimState } from '@domain/sim/SimState';
import { ForageGrounds } from '@domain/world/ForageGrounds';
import { GardenSight } from '@domain/world/GardenSight';
import { GROUND_COMMAND_HANDLERS } from '@domain/world/groundCommandHandlers';
import { describe, expect, it } from 'vitest';
import { createState } from '../../support/testSimulation';

function garden() {
  const grounds = new ForageGrounds(GROUNDS_BALANCE, DIFFICULTIES.normal.foraging, 1);
  const sight = new GardenSight(FOREST.sizeMm / 2, SIGHT_BALANCE, null, FOREST.outer ?? null);
  const state: SimState = { ...createState(1), grounds, sight };
  const check = (area: number | null) =>
    GROUND_COMMAND_HANDLERS.ChooseGrounds.validate(state, { type: 'ChooseGrounds', area });
  return { grounds, sight, state, check };
}

describe('ChooseGrounds', () => {
  it('takes an area an ant has been to, and the way back home', () => {
    const { grounds, sight, state, check } = garden();
    const far = grounds.home + 3;
    expect(check(far)).toBe('not-found');
    sight.far?.walk(3_100, 100, 0);
    expect(check(far)).toBeNull();
    GROUND_COMMAND_HANDLERS.ChooseGrounds.apply(
      state,
      { type: 'ChooseGrounds', area: far },
      {
        emit: () => {},
      },
    );
    expect(grounds.chosen).toBe(far);
    expect(check(far)).toBe('no-change');
    expect(check(null)).toBeNull();
  });

  it('refuses what is no area, and a game without a garden', () => {
    const { check } = garden();
    expect(check(-1)).toBe('invalid-value');
    expect(check(1.5)).toBe('invalid-value');
    expect(check(400)).toBe('invalid-value');
    expect(check(null)).toBe('no-change');
    const none = GROUND_COMMAND_HANDLERS.ChooseGrounds.validate(createState(1), {
      type: 'ChooseGrounds',
      area: 1,
    });
    expect(none).toBe('no-change');
  });
});
