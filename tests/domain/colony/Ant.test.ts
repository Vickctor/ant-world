import { ANT_NAME_MAX_LENGTH, Ant, antId, isAntName } from '@domain/colony/Ant';
import { Queen } from '@domain/colony/Queen';
import { StateHasher } from '@domain/core/StateHasher';
import { bioMs, MS_PER_DAY } from '@domain/core/units';
import { describe, expect, it } from 'vitest';

const hash = (ant: Ant) => new StateHasher().add(ant).digest();

describe('Ant', () => {
  it('knows who it is and how old it is', () => {
    const ant = new Ant(antId(3), 'worker', bioMs(-5 * MS_PER_DAY), 'Morzsa');
    expect([ant.id, ant.caste, ant.name]).toEqual([3, 'worker', 'Morzsa']);
    expect(ant.ageAt(bioMs(MS_PER_DAY))).toBe(6 * MS_PER_DAY);
  });

  it('takes only a usable name, also when renamed', () => {
    expect(isAntName('Fürge Morzsa')).toBe(true);
    for (const bad of ['', '   ', ' Morzsa', 'x'.repeat(ANT_NAME_MAX_LENGTH + 1)]) {
      expect(isAntName(bad)).toBe(false);
      expect(() => new Ant(antId(1), 'worker', bioMs(0), bad)).toThrow(RangeError);
    }
    const ant = new Ant(antId(1), 'worker', bioMs(0), 'Mák');
    expect(() => ant.rename('')).toThrow(RangeError);
    ant.rename('Pötty');
    expect(ant.name).toBe('Pötty');
  });

  it('needs a positive whole id', () => {
    expect(() => new Ant(antId(0), 'worker', bioMs(0), 'Mák')).toThrow(RangeError);
    expect(() => new Ant(antId(1.5), 'worker', bioMs(0), 'Mák')).toThrow(RangeError);
  });

  it('hashes every part of its identity', () => {
    const base = hash(new Ant(antId(1), 'worker', bioMs(0), 'Mák'));
    expect(hash(new Ant(antId(1), 'worker', bioMs(0), 'Mák'))).toBe(base);
    expect(hash(new Ant(antId(2), 'worker', bioMs(0), 'Mák'))).not.toBe(base);
    expect(hash(new Ant(antId(1), 'worker', bioMs(1), 'Mák'))).not.toBe(base);
    expect(hash(new Ant(antId(1), 'worker', bioMs(0), 'Mákszem'))).not.toBe(base);
  });
});

describe('Queen', () => {
  it('is a queen ant that lives in her chamber', () => {
    const queen = new Queen(antId(1), bioMs(0), 'Napfény', 2);
    expect(queen).toBeInstanceOf(Ant);
    expect([queen.caste, queen.chamber]).toEqual(['queen', 2]);
    expect(() => new Queen(antId(1), bioMs(0), 'Napfény', -1)).toThrow(RangeError);
    const other = new Queen(antId(1), bioMs(0), 'Napfény', 0);
    expect(new StateHasher().add(other).digest()).not.toBe(new StateHasher().add(queen).digest());
  });
});
