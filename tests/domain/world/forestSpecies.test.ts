import { FOREST } from '@content/blueprints/forest';
import { bushSpecies, clumpSpecies, saplingSpecies } from '@domain/world/forestSpecies';
import { GardenGround } from '@domain/world/GardenGround';
import { describe, expect, it } from 'vitest';

describe('the forest’s species (M5-02f, ADR-0093)', () => {
  const kinds = FOREST.forest.species;

  it('tells a thing’s species from its seed alone, the same every time', () => {
    for (let seed = 1; seed < 400; seed += 7) {
      expect(bushSpecies(seed, kinds)).toBe(bushSpecies(seed, kinds));
      expect(saplingSpecies(seed, kinds)).toBe(saplingSpecies(seed, kinds));
      expect(clumpSpecies(seed, kinds)).toBe(clumpSpecies(seed, kinds));
    }
  });

  it('follows the blueprint’s shares', () => {
    const n = 20_000;
    let bramble = 0;
    let pine = 0;
    let strawberry = 0;
    for (let seed = 0; seed < n; seed++) {
      if (bushSpecies(seed * 7919, kinds) === 'blackberry') bramble++;
      if (saplingSpecies(seed * 7919, kinds) === 'pine') pine++;
      if (clumpSpecies(seed * 7919, kinds) === 'strawberry') strawberry++;
    }
    expect(bramble / n).toBeCloseTo(3 / 11, 1);
    expect(pine / n).toBeCloseTo(4 / 9, 1);
    expect(strawberry / n).toBeCloseTo(0.3, 1);
  });

  it('leaves the forest standing where it stood: species change no place', () => {
    const plain = new GardenGround({
      ...FOREST,
      forest: { ...FOREST.forest, species: undefined, trunks: [...FOREST.forest.trunks] },
    }).forest;
    const kinded = new GardenGround(FOREST).forest;
    const at = (things: readonly { x: number; z: number }[] | undefined) =>
      things?.map(({ x, z }) => [x, z]);
    expect(at(kinded?.bushes)).toEqual(at(plain?.bushes));
    expect(at(kinded?.saplings)).toEqual(at(plain?.saplings));
    expect(at(kinded?.flowerClumps)).toEqual(at(plain?.flowerClumps));
    expect(plain?.bushes.every((b) => b.species === 'raspberry')).toBe(true);
    expect(kinded?.trunks.map((t) => t.species)).toEqual(['pine', 'oak']);
  });
});
