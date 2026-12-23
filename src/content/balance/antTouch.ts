/**
 * The antennae and the jaws of the player's ant, and the small things about her (M9-08). Only
 * for the eye: the simulation knows nothing of them. Millimetres and seconds.
 */
export const ANT_TOUCH = {
  /** Her mouth is this far before her middle and over her feet; her antennae reach on so far. */
  mouthMm: 2.5,
  mouthUpMm: 0.7,
  reachMm: 2.2,
  /** A bite: how long it takes, and when in it the jaws meet. */
  bite: { lastsS: 0.36, meetsS: 0.17 },
  /** Her antennae tap this often. */
  tapS: 0.26,
  /** The small things and animals live within `farMm` of her, and new ones come from `nearMm`. */
  about: { nearMm: 95, farMm: 165, firstMm: 9 },
  /** How many of each lie about her. */
  loose: { pebble: 26, crumb: 22, husk: 16, chip: 12, petal: 12, flake: 14, drop: 18 },
  /** …with room for as many more bits she bites off. */
  bits: 24,
  crawlers: { springtail: 9, woodlouse: 3, mite: 4 },
  /** A loose thing falls, slides and is pushed aside. */
  motion: { fallMmPerS2: 260, slow: 6, pushMmPerS: 16, bodyMm: 1.1 },
} as const;
