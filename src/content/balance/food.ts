/**
 * A dead insect is drawn small, but the ants take it apart for long (M5-02e, ADR-0091; the
 * owner's choice): it holds this many times the protein and mass its drawn size would, so it
 * lasts this many times the trips. A trip still brings the same.
 */
const CARCASS_PLENTY = 10;

/** A killed insect of `freshMg`, `proteinMg` of it protein the ants use (MS-09). */
function prey(freshMg: number, proteinMg: number, radiusMm: number) {
  return {
    weight: 0,
    sugarMg: 0,
    proteinMg: proteinMg * CARCASS_PLENTY,
    waterMg: 0,
    freshMg: freshMg * CARCASS_PLENTY,
    radiusMm,
    carry: 'bite',
    freshHours: 6,
    lastsHours: 12,
  } as const;
}

/**
 * Food that turns up in the garden by itself (M1-05, ADR-0023). Times are the garden's time
 * (the wall time); masses are mg at the middle size.
 *
 * Every ten minutes of wall time is a slot; a slot brings one piece of food with
 * `chancePerSlot`, so about two pieces an hour. Food lying outside spoils, then goes (dries
 * up, rots, other animals take it), so a garden holds about eighteen at a time (1.7 an hour
 * times about 10.6 hours on average). The weights since M2-09 (ADR-0050): dead insects bring
 * most of the protein, because the garden's protein sets the colony's pace; an apple slice
 * about every other garden day, a biscuit crumb a few times a day, so sugar does not pile up
 * beyond any use. There is no cap: a count that depends on
 * what came before would let a long absence end differently from live play.
 */
export const FOOD_BALANCE = {
  slotMs: 10 * 60_000,
  // Since M5-02e (ADR-0091) a dead insect is ten pieces' worth and comes about a sixth as often
  // (weight 34 → 5.9): the garden's protein grows by half (the owner's choice), and the other
  // kinds come as often as before, at 0.4 a slot.
  chancePerSlot: 0.4 * ((100 - 34 + 5.9) / 100),
  /**
   * The forest round the clearing (M7-02, ADR-0088) draws a piece of its own each slot, at this
   * share of the clearing's chance: about as much again, spread over fifteen times the ground,
   * so the forest's food is worth a scout's search but no colony lives off it alone.
   */
  forestChance: 1,
  kinds: {
    // A drop of aphid honeydew, about 1.5 µl at 40 µg sugar per µl (Fischer et al. 2005):
    // drunk into the crop.
    honeydew: {
      weight: 28,
      sugarMg: 0.06,
      proteinMg: 0,
      waterMg: 0,
      freshMg: 1.5,
      radiusMm: 1,
      carry: 'crop',
      freshHours: 1,
      lastsHours: 3,
    },
    // A dead fly, a fifth of it protein: cut up and carried in pieces. Drawn small, but holding
    // ten small flies' worth (20 mg, M5-02e), so a handful of ants carry it for long.
    insect: {
      weight: 5.9,
      sugarMg: 0,
      proteinMg: 0.4 * CARCASS_PLENTY,
      waterMg: 0,
      freshMg: 2 * CARCASS_PLENTY,
      radiusMm: 2.5,
      carry: 'bite',
      freshHours: 4,
      lastsHours: 10,
    },
    // Three seeds with their oily, protein-rich elaiosomes, the part the ants eat.
    seeds: {
      weight: 24,
      sugarMg: 0.02,
      proteinMg: 0.15,
      waterMg: 0,
      freshMg: 2,
      radiusMm: 1.5,
      carry: 'bite',
      freshHours: 8,
      lastsHours: 20,
    },
    // A biscuit crumb of about 3 mg, carried in pieces.
    biscuit: {
      weight: 12,
      sugarMg: 2,
      proteinMg: 0.2,
      waterMg: 0,
      freshMg: 3,
      radiusMm: 1.1,
      carry: 'bite',
      freshHours: 4,
      lastsHours: 10,
    },
    // A thin apple slice, about 0.4 g at 10 % sugar: rare, and a feast. The ants drink its
    // juice.
    apple: {
      weight: 2,
      sugarMg: 40,
      proteinMg: 0.1,
      waterMg: 0,
      freshMg: 400,
      radiusMm: 8,
      carry: 'crop',
      freshHours: 3,
      lastsHours: 8,
    },
    // A rain drop on the ground or a grass blade, about 4 µl (M1-09, ADR-0027): drunk into the
    // crop. It never comes on its own (weight 0): rain leaves it, and it soon dries or soaks in.
    water: {
      weight: 0,
      sugarMg: 0,
      proteinMg: 0,
      waterMg: 4,
      freshMg: 4,
      radiusMm: 1.2,
      carry: 'crop',
      freshHours: 4,
      lastsHours: 4,
    },
    // A small puddle in a hollow of the ground after rain (M5-02d, ADR-0092): about 3 cm across
    // and 0.3 ml, five hundred crops' worth, drunk until it dries or soaks in, half a day
    // (estimates).
    puddle: {
      weight: 0,
      sugarMg: 0,
      proteinMg: 0,
      waterMg: 300,
      freshMg: 300,
      radiusMm: 14,
      carry: 'crop',
      freshHours: 10,
      lastsHours: 10,
    },
    // The insects a squad killed (MS-09): never by themselves (weight 0). These are bigger and
    // fresher than a fly; masses and shares are estimates, times CARCASS_PLENTY (M5-02e).
    preyBeetle: prey(6, 1.3, 2.2),
    preyNymph: prey(5, 0.9, 2),
    preyLarva: prey(9, 1.8, 2.4),
    preyCaterpillar: prey(6, 1, 2.4),
    // A wolf spider (MS-11): big, and nearly all of it protein.
    preySpider: prey(18, 3.5, 3),
  },
  /**
   * The seasons (M4-01, ADR-0078): true to the garden, but never empty. Summer is the garden
   * from before the seasons.
   * - Spring: fewer pieces; many plants shed seeds with elaiosomes for the ants to carry
   *   (myrmecochory), the aphids' honeydew begins, fallen fruit is rare.
   * - Autumn: fewer pieces; insects die in the first cold, fruit falls, the aphids thin out.
   * - Winter: about a quarter of summer's: the aphids overwinter as eggs, so no honeydew, but a
   *   frozen insect, a few seeds and the crumbs people put out for the birds still turn up,
   *   so a mild winter's day has something to fetch.
   */
  seasons: {
    spring: { chance: 0.65, weights: { honeydew: 1.2, insect: 0.8, seeds: 1.8, apple: 0.3 } },
    summer: { chance: 1, weights: {} },
    autumn: { chance: 0.6, weights: { honeydew: 0.6, insect: 1.3, seeds: 0.8, apple: 2.5 } },
    winter: {
      chance: 0.25,
      weights: { honeydew: 0, insect: 1.1, seeds: 0.6, biscuit: 2, apple: 0.5 },
    },
  },
  /** Size variants: a scale of the model; the food in it goes with the volume (scale³). */
  sizes: [
    { scale: 0.75, weight: 40 },
    { scale: 1, weight: 40 },
    { scale: 1.3, weight: 20 },
  ],
  /** Where food may land: on bare soil, clear of stones, plants, leaves and the nest. */
  placement: {
    edgeMarginMm: 40,
    maxLawn: 0.35,
    clearanceMm: 4,
    /** A fallen leaf at scale 1 covers about this radius. */
    leafRadiusMm: 22,
    entranceClearMm: 30,
    attempts: 16,
  },
  /** The debug panel drops food this far from the entrance (M1-06). */
  debugDropRingMm: [60, 150],
} as const;
