import { AREA_FOOD } from './areas';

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

/** A rare material of `freshMg` (pieces of 1 mg), `radiusMm` across, gone after `hours`. */
function material(freshMg: number, radiusMm: number, hours: number) {
  return {
    weight: 0,
    sugarMg: 0,
    proteinMg: 0,
    waterMg: 0,
    materialMg: freshMg,
    freshMg,
    radiusMm,
    carry: 'bite',
    freshHours: hours,
    lastsHours: hours,
  } as const;
}

/**
 * A fruit fallen from a forest plant (M5-02f, ADR-0093), by its usable part: what the ants can
 * drink or chew before it dries, moulds or another animal takes it, not the whole fruit. It
 * rots after `rotsHours` (brown and soft, still good to the ants), moulds at `freshHours`, and
 * is gone at `lastsHours`. Juicy fruit is drunk into the crop; nuts are chewed where cracked.
 */
function fruit(
  radiusMm: number,
  freshMg: number,
  sugarMg: number,
  proteinMg: number,
  [rotsHours, freshHours, lastsHours]: readonly [number | undefined, number, number],
  carry: 'bite' | 'crop' = 'crop',
) {
  return {
    weight: 0,
    sugarMg,
    proteinMg,
    waterMg: 0,
    freshMg,
    radiusMm,
    carry,
    freshHours,
    lastsHours,
    ...(rotsHours === undefined ? {} : { rotsHours }),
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
 * most of the protein, because the garden's protein sets the colony's pace. Since M5-02f
 * (ADR-0093) sugar beyond the aphids' comes from fallen fruit under the forest's plants
 * (`fruit`), not from apple slices and biscuit crumbs. There is no cap: a count that depends on
 * what came before would let a long absence end differently from live play.
 */
export const FOOD_BALANCE = {
  slotMs: 10 * 60_000,
  // Of the old weights (100 in all, at 0.4 a slot) only honeydew (28) and seeds (24) are left as
  // they were, so they come as often as before. Since M5-02e (ADR-0091) a dead insect is ten
  // pieces' worth and comes about a sixth as often (weight 34 → 5.9): the garden's protein grew
  // by half (the owner's choice). Since M5-02f (ADR-0093) no apple slice (2) or biscuit crumb
  // (12) comes, fruit falls from the forest's plants instead; the insects' 6.5 makes up the
  // crumbs' protein, so the clearing keeps its half again.
  chancePerSlot: 0.4 * ((28 + 24 + 6.5) / 100),
  /**
   * The forest round the clearing (M7-02, ADR-0088) draws a piece of its own each slot, at this
   * share of the clearing's chance: about as much again, spread over fifteen times the ground,
   * so the forest's food is worth a scout's search but no colony lives off it alone.
   */
  forestChance: 1,
  /**
   * The 20 m forest beyond (M7-02c2b, ADR-0098): food falls within a metre of the regions the
   * ants have been to, at twice the clearing's chance once 24 of them are known (6 m²), less
   * before. The way there is long, so it pays only to a colony that sends many scouts.
   */
  far: { chance: 2, fullRegions: 24, bandMm: 1000, tries: 8 },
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
      weight: 6.5,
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
    // A biscuit crumb of about 3 mg, carried in pieces. No longer comes (M5-02f): an old save's
    // crumbs lie on until they are gone.
    biscuit: {
      weight: 0,
      sugarMg: 2,
      proteinMg: 0.2,
      waterMg: 0,
      freshMg: 3,
      radiusMm: 1.1,
      carry: 'bite',
      freshHours: 4,
      lastsHours: 10,
    },
    // A thin apple slice, about 0.4 g at 10 % sugar: the ants drink its juice. No longer comes
    // (M5-02f), as the biscuit.
    apple: {
      weight: 0,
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
    // The forest's fruit (M5-02f): real sizes; sugar about 5–10 % of the juice the ants reach.
    // A wild strawberry, about 1 cm.
    strawberry: fruit(5, 400, 24, 0.2, [12, 30, 36]),
    // A raspberry and a blackberry, about 1.5 cm: a drupelet torn open is a well of juice.
    raspberry: fruit(7, 600, 30, 0.3, [10, 24, 30]),
    blackberry: fruit(8, 800, 40, 0.3, [12, 30, 36]),
    // A bilberry, about 7 mm, sweet.
    bilberry: fruit(3.5, 250, 20, 0.1, [14, 36, 44]),
    // A sloe, about 1.3 cm: sour, sweeter after the first frost; it hangs on into winter.
    sloe: fruit(6.5, 600, 30, 0.2, [24, 60, 72]),
    // A wild apple and a wild pear, about 3 cm: a feast where the skin split in the fall.
    wildApple: fruit(14, 1500, 150, 0.5, [20, 60, 72]),
    wildPear: fruit(13, 1400, 140, 0.5, [16, 48, 60]),
    // An acorn and a hazelnut: hard; the ants chew the kernel where the shell cracked or a
    // weevil bored it, starch in the acorn, oil and protein in the hazelnut.
    acorn: fruit(9, 80, 24, 4, [undefined, 96, 120], 'bite'),
    hazelnut: fruit(8, 60, 6, 9, [undefined, 96, 120], 'bite'),
    // The forest's rare materials (M5-05a): only squads fetch them, a piece (a bite, 1 mg) at a
    // time, into the treasury. Masses are estimates.
    // A bead of pine resin oozing at a trunk's foot: wood ants carry resin crumbs of a few mg
    // into the nest one by one (Chapuisat et al. 2007). It hardens, but stays good for days.
    resin: material(8, 2.5, 96),
    // Fallen needles and wood dust under a pine: building stuff, carried a needle at a time.
    needles: material(10, 4, 120),
    // A violet's few seeds with their oily elaiosome (myrmecochory): the ants carry them home
    // whole. The elaiosome dries within a day.
    violetSeed: material(4, 1.5, 24),
    // The rare prey (M5-05b): bigger than the others, the grub mostly fat and water; and the
    // piece of chitin they leave, which keeps for days.
    preyCarabus: prey(14, 2.8, 3),
    preyGrub: prey(24, 3.2, 3.2),
    preyElater: prey(8, 1.6, 2.6),
    chitin: material(6, 1.7, 96),
    // Spring's feast (M5-03b): a moth's big caterpillar fallen from a tree. It lies there two and
    // a half times the size (STORY_BALANCE), so with some fifteen times this: 40 mg of protein
    // (estimate). Its skin keeps it good longer than a small insect.
    bigCaterpillar: {
      ...prey(1.6, 0.25, 2.4),
      freshHours: 18,
      lastsHours: 28,
    },
    // A few small wood-boring grubs in the rotting log's mould (M7-07): fat and protein, an
    // estimate; the log's own numbers are in content/balance/wilds.ts.
    woodGrubs: { ...prey(2, 0.45, 2.2), freshHours: 10, lastsHours: 16 },
    // A bead of a vetch's nectar outside its flowers (M7-08), some dozen crops of it: sweeter
    // than honeydew (estimates).
    nectar: fruit(1.3, 18, 3.5, 0, [undefined, 5, 8]),
    // An earthworm on the wet moss (M7-08), about 4 cm: far more than one ant could move.
    earthworm: { ...prey(10, 1.7, 4), freshHours: 8, lastsHours: 14 },
    // What the haulers put down in a depot (M8-03): bites as they cut them, husk and all, so a
    // trip home from it brings about what one from the food itself would (an estimate). How long
    // it keeps is in content/balance/works.ts.
    depot: {
      weight: 0,
      sugarMg: 0.5,
      proteinMg: 0.5,
      waterMg: 0,
      freshMg: 4,
      radiusMm: 5,
      carry: 'bite',
      freshHours: 30,
      lastsHours: 42,
    },
  },
  /**
   * Where the rare materials turn up (M5-05a): every slot with `chancePerSlot`, at one of the
   * places of its kind, picked at random (resin only on pines, but not always the same one).
   * `seasons`: each material's share by season, 1 at its fullest.
   */
  materials: {
    chancePerSlot: 0.05,
    weights: { resin: 3, needles: 2, violetSeed: 2 },
    seasons: {
      resin: { spring: 0.8, summer: 1, autumn: 0.6, winter: 0.1 },
      needles: { spring: 0.6, summer: 0.6, autumn: 1, winter: 0.3 },
      violetSeed: { spring: 1, summer: 0.6, autumn: 0, winter: 0 },
    },
    /** How far from a pine's stem resin oozes, and its needles lie (radii of the stem). */
    resinReach: 1.6,
    needleReach: 3.5,
    /** A violet's seeds fall within this far of its clump (mm). */
    clumpMm: 18,
  },
  /**
   * The forest's plants drop their fruit under them (M5-02f, ADR-0093): at most a tenth of a
   * slot when everything bears, so about a dozen a day in autumn and half that in summer, each
   * lying a day or more. An old oak drops the most. The seasons are the fruits' own in a Central
   * European wood: wild strawberries from late spring, raspberries and bilberries in summer,
   * blackberries late in it, fruit and nuts in autumn; sloes and acorns lie on into winter.
   */
  fruit: {
    chancePerSlot: 0.1,
    bearerWeight: { trunk: 8, sapling: 1.5, bush: 1, clump: 0.5, sunny: 4 },
    seasons: {
      strawberry: { spring: 0.4, summer: 1, autumn: 0, winter: 0 },
      raspberry: { spring: 0, summer: 1, autumn: 0.3, winter: 0 },
      blackberry: { spring: 0, summer: 0.6, autumn: 1, winter: 0 },
      bilberry: { spring: 0, summer: 1, autumn: 0.2, winter: 0 },
      sloe: { spring: 0, summer: 0, autumn: 0.8, winter: 0.5 },
      wildApple: { spring: 0, summer: 0.2, autumn: 1, winter: 0.3 },
      wildPear: { spring: 0, summer: 0.15, autumn: 1, winter: 0.2 },
      acorn: { spring: 0.1, summer: 0, autumn: 1, winter: 0.6 },
      hazelnut: { spring: 0, summer: 0.3, autumn: 1, winter: 0.3 },
    },
  },
  /**
   * The seasons (M4-01, ADR-0078): true to the garden, but never empty. Summer is the garden
   * from before the seasons.
   * - Spring: fewer pieces; many plants shed seeds with elaiosomes for the ants to carry
   *   (myrmecochory), the aphids' honeydew begins, fallen fruit is rare.
   * - Autumn: fewer pieces; insects die in the first cold, fruit falls, the aphids thin out.
   * - Winter: about a quarter of summer's: the aphids overwinter as eggs, so no honeydew, but a
   *   frozen insect and a few seeds still turn up, and sloes and acorns lie under their plants
   *   (`fruit`), so a mild winter's day has something to fetch.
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
  /** What the forest's ferny, mossy and flowery parts bring more of (M7-04). */
  areas: AREA_FOOD,
  /**
   * A piece is drawn smaller as it is eaten up, down to this share of its size: a crumb of it is
   * still there to see and to stand at (M8-19).
   */
  leastDrawn: 0.3,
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
