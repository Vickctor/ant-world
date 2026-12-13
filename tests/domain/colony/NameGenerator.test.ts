import { ANT_NAMES_HU } from '@content/names/antNames';
import { ANT_NAME_MAX_LENGTH, isAntName } from '@domain/colony/Ant';
import { NameGenerator, type NameList } from '@domain/colony/NameGenerator';
import { SeededRng } from '@domain/core/SeededRng';
import { describe, expect, it } from 'vitest';

class Taken {
  readonly names = new Set<string>();
  hasName(name: string): boolean {
    return this.names.has(name);
  }
}

const SMALL: NameList = { words: ['Mák', 'Pötty'], adjectives: ['Fürge'], queens: ['Napfény'] };

describe('NameGenerator', () => {
  it('gives each new ant a word nobody carries, then adjective pairs, then repeats', () => {
    const names = new NameGenerator(SMALL, new SeededRng(1));
    const taken = new Taken();
    const given: string[] = [];
    for (let i = 0; i < 5; i++) {
      const name = names.worker(taken);
      given.push(name);
      taken.names.add(name);
    }
    expect(given.slice(0, 2).sort()).toEqual(['Mák', 'Pötty']);
    expect(given.slice(2, 4).sort()).toEqual(['Fürge Mák', 'Fürge Pötty']);
    expect(SMALL.words).toContain(given[4]);
  });

  it('names queens from their own list', () => {
    const names = new NameGenerator(SMALL, new SeededRng(1));
    const taken = new Taken();
    expect(names.queen(taken)).toBe('Napfény');
    taken.names.add('Napfény');
    expect(names.queen(taken)).toBe('Napfény');
  });

  it('is deterministic: the same seed gives the same names', () => {
    const list = (seed: number) => {
      const names = new NameGenerator(ANT_NAMES_HU, new SeededRng(seed));
      const taken = new Taken();
      return Array.from({ length: 30 }, () => {
        const name = names.worker(taken);
        taken.names.add(name);
        return name;
      });
    };
    expect(list(7)).toEqual(list(7));
    expect(list(7)).not.toEqual(list(8));
    expect(new Set(list(7)).size).toBe(30);
  });

  it('refuses lists it cannot name from', () => {
    const rng = new SeededRng(1);
    expect(() => new NameGenerator({ ...SMALL, words: [] }, rng)).toThrow(RangeError);
    expect(() => new NameGenerator({ ...SMALL, queens: [' Napfény'] }, rng)).toThrow(RangeError);
    const long = 'x'.repeat(ANT_NAME_MAX_LENGTH - 2);
    expect(() => new NameGenerator({ ...SMALL, adjectives: [long] }, rng)).toThrow(RangeError);
  });
});

describe('the Hungarian name list', () => {
  it('has usable, distinct names, enough for a few hundred ants', () => {
    const { words, adjectives, queens } = ANT_NAMES_HU;
    for (const name of [...words, ...adjectives, ...queens]) expect(isAntName(name)).toBe(true);
    expect(new Set(words).size).toBe(words.length);
    expect(new Set(adjectives).size).toBe(adjectives.length);
    expect(new Set(queens).size).toBe(queens.length);
    expect(words.length * (adjectives.length + 1)).toBeGreaterThan(1_000);
    // A word that is both a worker's and a queen's name would confuse the two.
    expect(words.filter((w) => (queens as readonly string[]).includes(w))).toEqual([]);
  });
});
