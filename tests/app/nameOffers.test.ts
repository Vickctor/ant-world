import { nameOffers } from '@app/nameOffers';
import { isAntName, isColonyName } from '@application/newGame';
import { ANT_NAMES_HU } from '@content/names/antNames';
import { COLONY_NAMES_HU } from '@content/names/colonyNames';
import { describe, expect, it } from 'vitest';

describe('nameOffers', () => {
  it('offers names from the lists, never the same twice in a row', () => {
    const offers = nameOffers();
    let colony = offers.colony();
    let queen = offers.queen();
    for (let i = 0; i < 300; i++) {
      const nextColony = offers.colony();
      const nextQueen = offers.queen();
      expect(COLONY_NAMES_HU).toContain(nextColony);
      expect(ANT_NAMES_HU.queens).toContain(nextQueen);
      expect(nextColony).not.toBe(colony);
      expect(nextQueen).not.toBe(queen);
      colony = nextColony;
      queen = nextQueen;
    }
  });

  it('offers only names the game takes', () => {
    for (const name of COLONY_NAMES_HU) expect(isColonyName(name), name).toBe(true);
    for (const name of ANT_NAMES_HU.queens) expect(isAntName(name), name).toBe(true);
    expect(new Set(COLONY_NAMES_HU).size).toBe(COLONY_NAMES_HU.length);
  });
});
