import { MORTALITY_BALANCE } from '@content/balance/mortality';
import type { Ant } from '@domain/colony/Ant';
import { Colony } from '@domain/colony/Colony';
import { CORPSE_POSE_FLOATS, Corpses, UNPLACED } from '@domain/colony/Corpses';
import { Departed, type DepartureCause } from '@domain/colony/Departed';
import { Hardship, LACK_HUNGER } from '@domain/colony/Hardship';
import { StateHasher } from '@domain/core/StateHasher';
import { REGION_NEST, REGION_SURFACE } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { colonyOfAges, listener } from '../../support/mortalityFixtures';

const MASS = MORTALITY_BALANCE.corpses.massMg;
const NOW = 123_456;
const POSE = new Array<number>(CORPSE_POSE_FLOATS).fill(0);

const hash = (colony: Colony) => new StateHasher().add(colony).digest();

/** The colony's `k`th worker. */
function worker(colony: Colony, k = 0): Ant {
  const ant = colony.population.agents.filter((a) => a.caste === 'worker')[k];
  if (!ant) throw new Error(`no worker ${k}`);
  return ant;
}

describe('Colony.lose', () => {
  it('takes a dead ant out of the population and leaves its body, not laid down yet', () => {
    const colony = testColony();
    const size = colony.population.size;
    const ant = worker(colony);
    const events = listener();
    colony.lose(ant, 'hunger', NOW, MASS.worker, events);
    expect(colony.population.size).toBe(size - 1);
    expect(colony.population.byId(ant.id)).toBeNull();
    expect(colony.corpses.items).toEqual([
      {
        id: ant.id,
        caste: 'worker',
        massMg: MASS.worker,
        diedAt: NOW,
        region: UNPLACED,
        cell: UNPLACED,
        pose: POSE,
      },
    ]);
  });

  it.each(['age', 'hunger', 'thirst'] as const)('tells of a death of %s', (cause) => {
    const colony = testColony();
    const ant = worker(colony, 2);
    const events = listener();
    colony.lose(ant, cause, NOW, MASS.worker, events);
    expect(events.told).toEqual([
      {
        type: 'AntDeparted',
        antId: ant.id,
        caste: 'worker',
        cause,
        familiar: false,
        favourite: false,
      },
    ]);
    expect(colony.corpses.byId(ant.id)).not.toBeNull();
  });

  it('leaves no body behind an ant that walked away', () => {
    const colony = testColony();
    const ant = worker(colony);
    const events = listener();
    colony.lose(ant, 'farewell', NOW, MASS.worker, events);
    expect(colony.population.byId(ant.id)).toBeNull();
    expect(colony.corpses.items).toEqual([]);
    expect(events.told).toEqual([
      {
        type: 'AntDeparted',
        antId: ant.id,
        caste: 'worker',
        cause: 'farewell',
        familiar: false,
        favourite: false,
      },
    ]);
  });

  it('remembers an ant the player knew, with its life story', () => {
    const colony = testColony();
    const ant = worker(colony, 1);
    ant.rename('Kis Bors');
    ant.life.did('loads', 500);
    ant.life.outside(2_000, 400);
    const events = listener();
    colony.lose(ant, 'age', NOW, MASS.worker, events);
    expect(colony.departed.items).toEqual([
      {
        id: ant.id,
        caste: 'worker',
        name: 'Kis Bors',
        bornAt: ant.bornAt,
        leftAt: NOW,
        cause: 'age',
        life: ant.life.data(),
        favourite: false,
      },
    ]);
    expect(colony.departed.byId(ant.id)?.life).toMatchObject({ loads: 1, firstOutAt: 400 });
    expect(events.told).toEqual([
      {
        type: 'AntDeparted',
        antId: ant.id,
        caste: 'worker',
        cause: 'age',
        familiar: true,
        favourite: false,
      },
    ]);
  });

  it('remembers an ant the player only looked at, also when it walked away', () => {
    const colony = testColony();
    const ant = worker(colony);
    ant.meet();
    colony.lose(ant, 'farewell', NOW, MASS.worker, listener());
    expect(colony.departed.byId(ant.id)).toMatchObject({ cause: 'farewell', leftAt: NOW });
  });

  it('does not remember a worker nobody knew', () => {
    const colony = testColony();
    colony.lose(worker(colony), 'thirst', NOW, MASS.worker, listener());
    expect(colony.departed.items).toEqual([]);
  });

  it('always remembers the queen: everybody knows her', () => {
    const colony = testColony();
    const queen = colony.queen;
    if (!queen) throw new Error('a queen expected');
    expect(queen.familiar).toBe(false);
    const events = listener();
    colony.lose(queen, 'hunger', NOW, MASS.queen, events);
    expect(colony.queen).toBeNull();
    expect(colony.departed.byId(queen.id)).toMatchObject({ caste: 'queen', name: queen.name });
    expect(colony.corpses.byId(queen.id)).toMatchObject({ caste: 'queen', massMg: MASS.queen });
    expect(events.told).toEqual([
      {
        type: 'AntDeparted',
        antId: queen.id,
        caste: 'queen',
        cause: 'hunger',
        familiar: true,
        favourite: false,
      },
    ]);
  });

  it('tells that the colony has ended when its last ant is gone, and not before', () => {
    const colony = colonyOfAges([10, 20]);
    const events = listener();
    const causes: DepartureCause[] = ['hunger', 'farewell', 'age'];
    [...colony.population.agents].forEach((ant, k) => {
      expect(events.told.some((event) => event.type === 'ColonyEnded')).toBe(false);
      colony.lose(ant, causes[k] ?? 'age', NOW + k, MASS[ant.caste], events);
    });
    expect(colony.population.size).toBe(0);
    expect(events.told.map((event) => event.type)).toEqual([
      'AntDeparted',
      'AntDeparted',
      'AntDeparted',
      'ColonyEnded',
    ]);
  });

  it('does nothing for an ant that is not in the colony (any more)', () => {
    const colony = testColony();
    const ant = worker(colony);
    ant.meet();
    const events = listener();
    colony.lose(ant, 'hunger', NOW, MASS.worker, events);
    const before = hash(colony);
    colony.lose(ant, 'thirst', NOW + 1, MASS.worker, events);
    expect(hash(colony)).toBe(before);
    expect(events.told).toHaveLength(1);
    expect(colony.corpses.items).toHaveLength(1);
    expect(colony.departed.items).toHaveLength(1);
  });

  it('remembers no more ants than the balance says, the newest ones', () => {
    const limit = MORTALITY_BALANCE.rememberedAnts;
    const colony = testColony(1, 1, limit + 2);
    const gone: number[] = [];
    for (const ant of colony.population.agents.filter((a) => a.caste === 'worker')) {
      ant.meet();
      colony.lose(ant, 'farewell', NOW, MASS.worker, listener());
      gone.push(ant.id);
    }
    expect(colony.departed.items).toHaveLength(limit);
    expect(colony.departed.items.map((ant) => ant.id)).toEqual(gone.slice(2));
  });
});

describe('Colony’s losses (M2-03)', () => {
  it('starts without hardship, bodies or memories, or with the ones it is given', () => {
    const fresh = testColony();
    expect(fresh.hardship.data()).toEqual(new Hardship().data());
    expect(fresh.corpses.items).toEqual([]);
    expect(fresh.departed.items).toEqual([]);
    const hardship = new Hardship();
    const corpses = new Corpses();
    const departed = new Departed(4);
    const { population, stores, waste, brood } = fresh;
    const colony = new Colony(population, stores, waste, brood, { hardship, corpses, departed });
    expect(colony.hardship).toBe(hardship);
    expect(colony.corpses).toBe(corpses);
    expect(colony.departed).toBe(departed);
  });

  it('counts the bodies in the nest as litter, with the waste', () => {
    const colony = testColony();
    colony.waste.add(2);
    expect(colony.litterMg).toBe(2);
    const [first, second] = [worker(colony, 0), worker(colony, 1)];
    colony.lose(first, 'age', NOW, MASS.worker, listener());
    colony.lose(second, 'age', NOW, MASS.worker, listener());
    // Not laid down yet: it weighs on nothing.
    expect(colony.litterMg).toBe(2);
    colony.corpses.place(first.id, REGION_NEST, 5, POSE);
    colony.corpses.place(second.id, REGION_SURFACE, 5, POSE);
    expect(colony.litterMg).toBeCloseTo(2 + MASS.worker, 12);
    // What lies on the midden does not count.
    colony.waste.dump(colony.waste.take(2));
    expect(colony.litterMg).toBeCloseTo(MASS.worker, 12);
  });

  it('hashes its hardship, its dead and the ants it remembers', () => {
    const base = hash(testColony());
    expect(hash(testColony())).toBe(base);
    const hungry = testColony();
    hungry.hardship.days[LACK_HUNGER] = 1;
    expect(hash(hungry)).not.toBe(base);

    // The same ant gone three ways: a body, a memory, or neither.
    const gone = (cause: DepartureCause, known: boolean) => {
      const colony = testColony();
      const ant = worker(colony);
      if (known) ant.meet();
      colony.lose(ant, cause, NOW, MASS.worker, listener());
      return hash(colony);
    };
    const hashes = [gone('farewell', false), gone('age', false), gone('farewell', true)];
    expect(new Set([base, ...hashes]).size).toBe(4);
  });
});
