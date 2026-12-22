import { Ant, antId } from '@domain/colony/Ant';
import { Colony } from '@domain/colony/Colony';
import { Population } from '@domain/colony/Population';
import { Queen } from '@domain/colony/Queen';
import { StateHasher } from '@domain/core/StateHasher';
import { bioMs } from '@domain/core/units';
import { describe, expect, it } from 'vitest';

function worker(population: Population, name: string): Ant {
  const ant = new Ant(population.takeId(), 'worker', bioMs(0), name);
  population.add(ant);
  return ant;
}

describe('Population', () => {
  it('gives out growing ids and finds ants by id, caste and name', () => {
    const population = new Population();
    const queen = new Queen(population.takeId(), bioMs(0), 'Napfény', 0);
    population.add(queen);
    const mak = worker(population, 'Mák');
    worker(population, 'Pötty');
    expect(population.agents.map((a) => a.id)).toEqual([1, 2, 3]);
    expect([population.size, population.nextId]).toEqual([3, 4]);
    expect(population.byId(2)).toBe(mak);
    expect(population.byId(9)).toBeNull();
    expect([population.countBy('worker'), population.countBy('queen')]).toEqual([2, 1]);
    expect([population.hasName('Pötty'), population.hasName('Morzsa')]).toEqual([true, false]);
  });

  it('continues the count of a restored colony and never takes a foreign id', () => {
    const population = new Population(40);
    expect(population.takeId()).toBe(40);
    expect(() => population.add(new Ant(antId(41), 'worker', bioMs(0), 'Mák'))).toThrow(RangeError);
    population.add(new Ant(antId(7), 'worker', bioMs(0), 'Mák'));
    expect(() => population.add(new Ant(antId(7), 'worker', bioMs(0), 'Pötty'))).toThrow(
      RangeError,
    );
    expect(() => new Population(0)).toThrow(RangeError);
  });

  it('hashes its ants and its next id', () => {
    const a = new Population();
    worker(a, 'Mák');
    const b = new Population();
    worker(b, 'Mák');
    const digest = (p: Population) => new StateHasher().add(p).digest();
    expect(digest(a)).toBe(digest(b));
    b.takeId();
    expect(digest(a)).not.toBe(digest(b));
  });
});

describe('Population: ants that leave (M2-03)', () => {
  /** A queen (id 1) and a worker born at each of the given times (ids from 2). */
  function family(...bornAt: number[]): Population {
    const population = new Population();
    population.add(new Queen(population.takeId(), bioMs(-900), 'Napfény', 0));
    bornAt.forEach((born, k) => {
      population.add(new Ant(population.takeId(), 'worker', bioMs(born), `Morzsa ${k}`));
    });
    return population;
  }

  it('takes an ant out, and the others keep their order', () => {
    const population = family(-30, -20, -10);
    const second = population.byId(3);
    expect(population.remove(3)).toBe(second);
    expect(population.agents.map((ant) => ant.id)).toEqual([1, 2, 4]);
    expect(population.size).toBe(3);
    expect(population.byId(3)).toBeNull();
    expect(population.countBy('worker')).toBe(2);
    expect(population.hasName('Morzsa 1')).toBe(false);
  });

  it('returns null for an ant that is not here, and changes nothing', () => {
    const population = family(-30, -20);
    const version = population.version;
    expect(population.remove(9)).toBeNull();
    population.remove(2);
    expect(population.remove(2)).toBeNull();
    expect(population.agents.map((ant) => ant.id)).toEqual([1, 3]);
    expect(population.version).toBe(version + 1);
  });

  it('never gives a dead ant’s id to another', () => {
    const population = family(-30, -20);
    population.remove(3);
    expect(population.nextId).toBe(4);
    expect(population.takeId()).toBe(4);
  });

  it('grows its version whenever an ant joins or leaves, and only then', () => {
    const population = new Population();
    const versions = [population.version];
    const id = population.takeId();
    versions.push(population.version);
    population.add(new Ant(id, 'worker', bioMs(0), 'Mák'));
    versions.push(population.version);
    population.byId(1)?.rename('Pötty');
    population.oldest('worker');
    versions.push(population.version);
    population.remove(1);
    versions.push(population.version);
    const [start, afterId, afterAdd, afterRead, afterRemove] = versions;
    expect(afterId).toBe(start);
    expect(afterAdd).toBeGreaterThan(afterId ?? 0);
    expect(afterRead).toBe(afterAdd);
    expect(afterRemove).toBeGreaterThan(afterAdd ?? 0);
  });

  it('finds the oldest ant of a caste: the earliest born', () => {
    const population = family(-20, -45, -30);
    expect(population.oldest('worker')?.id).toBe(3);
    expect(population.oldest('queen')?.id).toBe(1);
    population.remove(3);
    expect(population.oldest('worker')?.id).toBe(4);
    population.remove(4);
    expect(population.oldest('worker')?.id).toBe(2);
  });

  it('takes the lowest id among ants born at the same time', () => {
    const population = family(-10, -45, -45, -45);
    expect(population.oldest('worker')?.id).toBe(3);
    population.remove(3);
    expect(population.oldest('worker')?.id).toBe(4);
  });

  it('has no oldest ant of a caste it has none of', () => {
    const population = family();
    expect(population.oldest('worker')).toBeNull();
    population.remove(1);
    expect(population.oldest('queen')).toBeNull();
  });

  it('hashes differently once an ant is gone', () => {
    const digest = (p: Population) => new StateHasher().add(p).digest();
    const population = family(-30, -20);
    const before = digest(population);
    population.remove(3);
    expect(digest(population)).not.toBe(before);
    // A colony that never had the ant is not the same: its next id differs.
    expect(digest(population)).not.toBe(digest(family(-30)));
  });
});

describe('Colony', () => {
  it('has one queen at most, and finds her', () => {
    const population = new Population();
    worker(population, 'Mák');
    expect(new Colony(population).queen).toBeNull();
    const queen = new Queen(population.takeId(), bioMs(0), 'Napfény', 0);
    population.add(queen);
    expect(new Colony(population).queen).toBe(queen);
    population.add(new Queen(population.takeId(), bioMs(0), 'Holdfény', 0));
    expect(() => new Colony(population)).toThrow(RangeError);
  });

  it('refuses a queen-caste ant that is not a Queen', () => {
    const population = new Population();
    population.add(new Ant(population.takeId(), 'queen', bioMs(0), 'Napfény'));
    expect(() => new Colony(population)).toThrow(TypeError);
  });
});

describe('Population: the count of each caste', () => {
  it('follows every ant that joins or leaves', () => {
    const population = new Population();
    population.add(new Queen(population.takeId(), bioMs(0), 'Napfény', 0));
    const mak = worker(population, 'Mák');
    worker(population, 'Pötty');
    population.remove(mak.id);
    expect(population.remove(mak.id)).toBeNull();
    expect([population.countBy('worker'), population.countBy('queen')]).toEqual([1, 1]);
    population.remove(1);
    expect([population.countBy('worker'), population.countBy('queen')]).toEqual([1, 0]);
  });
});
