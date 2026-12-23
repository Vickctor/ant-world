/**
 * What the forest's areas (M7-04, ADR-0121) bring more or less of: shares of each kind's usual
 * weight, 1 where not named. How much comes in all does not change, only what; the shares about
 * even out over the areas, so the forest feeds a colony as it did. Game's own estimates, after
 * where these live: springtail and fly rich shade under ferns, beetles in damp moss, and among
 * flowers nectar, seeds that ants carry (myrmecochory) and the plant suckers.
 */
export const AREA_FOOD = {
  plain: {},
  ferny: { insect: 1.35, seeds: 0.8 },
  mossy: { insect: 1.15, honeydew: 0.7, seeds: 1.1 },
  flowery: { insect: 0.6, honeydew: 1.4, seeds: 1.5 },
} as const;

/** The same for the living insects; the ladybird's larva goes to the aphids, wherever they are. */
export const AREA_PREY = {
  plain: {},
  ferny: { caterpillar: 2.5, beetle: 0.7 },
  mossy: { beetle: 2.5, nymph: 0.5 },
  flowery: { nymph: 2.5, beetle: 0.5 },
} as const;
