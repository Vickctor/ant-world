import { MORTALITY_BALANCE } from '@content/balance/mortality';
import { NEW_LIFE } from '@domain/colony/AntLife';
import { DEATH_CAUSES } from '@domain/colony/Corpses';
import { DEPARTURE_CAUSES, Departed, type DepartedAnt } from '@domain/colony/Departed';
import { StateHasher } from '@domain/core/StateHasher';
import { describe, expect, it } from 'vitest';

const hash = (departed: Departed) => new StateHasher().add(departed).digest();

function gone(id: number, change: Partial<DepartedAnt> = {}): DepartedAnt {
  return {
    id,
    caste: 'worker',
    name: `Morzsa ${id}`,
    bornAt: -1_000 * id,
    leftAt: 5_000 + id,
    cause: 'age',
    life: { ...NEW_LIFE, loads: id },
    favourite: false,
    ...change,
  };
}

describe('Departed', () => {
  it('knows every way an ant can go: the deaths, and the farewell', () => {
    expect(DEPARTURE_CAUSES).toEqual([...DEATH_CAUSES, 'farewell']);
  });

  it('remembers the ants in the order they went, and finds one by its id', () => {
    const departed = new Departed(5);
    expect(departed.items).toEqual([]);
    departed.remember(gone(4));
    departed.remember(gone(2, { cause: 'farewell' }));
    expect(departed.items.map((ant) => ant.id)).toEqual([4, 2]);
    expect(departed.byId(2)).toEqual(gone(2, { cause: 'farewell' }));
    expect(departed.byId(3)).toBeNull();
  });

  it('forgets the oldest beyond its capacity', () => {
    const departed = new Departed(3);
    for (const id of [1, 2, 3, 4, 5]) departed.remember(gone(id));
    expect(departed.items.map((ant) => ant.id)).toEqual([3, 4, 5]);
    expect(departed.byId(1)).toBeNull();
  });

  it('never forgets a favourite: those are kept on top of the capacity (M2-07d)', () => {
    const departed = new Departed(2);
    departed.remember(gone(1, { favourite: true }));
    for (const id of [2, 3, 4]) departed.remember(gone(id));
    departed.remember(gone(5, { favourite: true }));
    departed.remember(gone(6));
    expect(departed.items.map((ant) => ant.id)).toEqual([1, 4, 5, 6]);
    const saved = new Departed(2, departed.data());
    expect(saved.items.map((ant) => ant.id)).toEqual([1, 4, 5, 6]);
    expect(hash(saved)).toBe(hash(departed));
  });

  it('keeps only the newest of a saved list longer than its capacity', () => {
    const saved = [1, 2, 3, 4].map((id) => gone(id));
    expect(new Departed(2, saved).items.map((ant) => ant.id)).toEqual([3, 4]);
    expect(new Departed(4, saved).items).toEqual(saved);
  });

  it('comes back from its save data as it was', () => {
    const departed = new Departed(MORTALITY_BALANCE.rememberedAnts);
    departed.remember(gone(7, { caste: 'queen', cause: 'hunger' }));
    departed.remember(gone(3, { cause: 'thirst', life: { ...NEW_LIFE, firstOutAt: 12 } }));
    const restored = new Departed(MORTALITY_BALANCE.rememberedAnts, departed.data());
    expect(restored.data()).toEqual(departed.data());
    expect(hash(restored)).toBe(hash(departed));
  });

  it('copies what it is given and what it gives: the save and the model share nothing', () => {
    const saved = [gone(1)];
    const departed = new Departed(3, saved);
    const data = departed.data();
    expect(data[0]).not.toBe(saved[0]);
    expect(data[0]?.life).not.toBe(saved[0]?.life);
    expect(departed.data()[0]?.life).not.toBe(data[0]?.life);
    data.pop();
    expect(departed.items).toHaveLength(1);
  });

  it.each([0, -1, 2.5, Number.NaN])('refuses a capacity of %s', (capacity) => {
    expect(() => new Departed(capacity)).toThrow(RangeError);
  });

  it('hashes who went, when and how', () => {
    const of = (ant: DepartedAnt) => hash(new Departed(3, [ant]));
    const base = of(gone(1));
    expect(of(gone(1))).toBe(base);
    expect(hash(new Departed(3))).not.toBe(base);
    const changes: Partial<DepartedAnt>[] = [
      { id: 2 },
      { caste: 'queen' },
      { name: 'Pötty' },
      { bornAt: 1 },
      { leftAt: 1 },
      { cause: 'farewell' },
      // Its life story is part of what a save restores, so of the hash too.
      { life: { ...NEW_LIFE, loads: 2 } },
      { life: { ...NEW_LIFE, loads: 1, feedings: 1 } },
      { life: { ...NEW_LIFE, loads: 1, outsideMs: 5 } },
      { life: { ...NEW_LIFE, loads: 1, firstOutAt: 0 } },
    ];
    for (const change of changes) expect(of(gone(1, change))).not.toBe(base);
    // Forgetting changes it too.
    const full = new Departed(1, [gone(1)]);
    full.remember(gone(2));
    expect(hash(full)).not.toBe(base);
  });
});
