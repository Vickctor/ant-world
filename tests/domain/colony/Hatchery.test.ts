import { ANT_NAMES_HU } from '@content/names/antNames';
import { ColonyHatchery } from '@domain/colony/Hatchery';
import { NameGenerator } from '@domain/colony/NameGenerator';
import type { DomainEvent } from '@domain/core/DomainEvent';
import { SeededRng } from '@domain/core/SeededRng';
import { bioMs } from '@domain/core/units';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';

function hatchery(capacity: number, seed = 4): ColonyHatchery {
  return new ColonyHatchery(new NameGenerator(ANT_NAMES_HU, new SeededRng(seed)), capacity);
}

describe('ColonyHatchery', () => {
  it('makes named workers with the colony’s next ids and tells of each', () => {
    const colony = testColony();
    const told: DomainEvent[] = [];
    const next = colony.population.nextId;
    const made = hatchery(100).hatch(colony, 3, bioMs(1234), { emit: (e) => told.push(e) });
    expect(made).toBe(3);
    const born = colony.population.agents.slice(-3);
    expect(born.map((ant) => ant.id)).toEqual([next, next + 1, next + 2]);
    expect(born.every((ant) => ant.caste === 'worker' && ant.bornAt === 1234)).toBe(true);
    const names = colony.population.agents.map((ant) => ant.name);
    expect(new Set(names).size).toBe(names.length);
    expect(told).toEqual(born.map((ant) => ({ type: 'AntHatched', antId: ant.id })));
  });

  it('makes no more than the colony has room for', () => {
    const colony = testColony();
    const size = colony.population.size;
    const sink = { emit: () => {} };
    expect(hatchery(size + 2).hatch(colony, 5, bioMs(0), sink)).toBe(2);
    expect(colony.population.size).toBe(size + 2);
    expect(hatchery(size + 2).hatch(colony, 5, bioMs(0), sink)).toBe(0);
  });

  it('names the same in the same seed', () => {
    const a = testColony();
    const b = testColony();
    const sink = { emit: () => {} };
    hatchery(99, 7).hatch(a, 4, bioMs(0), sink);
    hatchery(99, 7).hatch(b, 4, bioMs(0), sink);
    expect(a.population.agents.map((ant) => ant.name)).toEqual(
      b.population.agents.map((ant) => ant.name),
    );
  });

  it('refuses a bad capacity', () => {
    expect(() => hatchery(0)).toThrow(RangeError);
  });
});
