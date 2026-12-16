/** A killed insect of `freshMg`, `proteinMg` of it protein the ants use (MS-09). */
function prey(freshMg: number, proteinMg: number, radiusMm: number) {
  return {
    weight: 0,
    sugarMg: 0,
    proteinMg,
    waterMg: 0,
    freshMg,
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
 * `chancePerSlot`, so about two or three pieces an hour. Food lying outside spoils, then
 * goes (dries up, rots, other animals take it), so a garden holds about twenty at a time
 * (2.4 an hour times about 9.6 hours on average). The weights since M2-09 (ADR-0050): dead
 * insects most often, because the garden's protein sets the colony's pace; an apple slice
 * about every other garden day, a biscuit crumb a few times a day, so sugar does not pile up
 * beyond any use. There is no cap: a count that depends on
 * what came before would let a long absence end differently from live play.
 */
export const FOOD_BALANCE = {
  slotMs: 10 * 60_000,
  chancePerSlot: 0.4,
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
    // A small dead fly, about 2 mg, a fifth of it protein: cut up and carried in pieces.
    insect: {
      weight: 34,
      sugarMg: 0,
      proteinMg: 0.4,
      waterMg: 0,
      freshMg: 2,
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
    // The insects a squad killed (MS-09): never by themselves (weight 0). A dead fly gives 0.4 mg
    // of protein; these are bigger and fresher. Masses and shares are estimates.
    preyBeetle: prey(6, 1.3, 2.2),
    preyNymph: prey(5, 0.9, 2),
    preyLarva: prey(9, 1.8, 2.4),
    preyCaterpillar: prey(6, 1, 2.4),
    // A wolf spider (MS-11): big, and nearly all of it protein.
    preySpider: prey(18, 3.5, 3),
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
