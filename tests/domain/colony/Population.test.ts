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
