import { WILD_PLACES } from './wildPlaces';

/**
 * The forest's areas (M7-04, ADR-0122): patches of ferns, moss and flowers a metre or so across,
 * the same in every game.
 *
 * Lasius niger walks slower on a coarse ground than on a fine one (Bernadou & Fourcassié 2008);
 * how much slower among fern litter and moss cushions is an estimate, kept gentle.
 */
export const FOREST_AREA_MAP = {
  seed: 0x0a7ea5,
  patchMm: 1_100,
  from: { ferny: 0.58, mossy: 0.6, flowery: 0.6 },
  edge: 0.06,
  plants: {
    plain: { ferns: 0.35, moss: 0.7, mushrooms: 0.7, flowerClumps: 0.7 },
    ferny: { ferns: 4, moss: 1, mushrooms: 1.4, flowerClumps: 0.4 },
    mossy: { ferns: 0.5, moss: 5, mushrooms: 2.5, flowerClumps: 0.4 },
    flowery: { ferns: 0.15, moss: 0.5, mushrooms: 0.5, flowerClumps: 4 },
  },
  pace: { plain: 1, ferny: 0.75, mossy: 0.88, flowery: 1 },
  paced: WILD_PLACES,
} as const;
