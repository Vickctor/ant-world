/**
 * Food kinds → the models they are drawn with (docs/ASSETS.md "Élelem"). The model of the game
 * knows them too: the ants stand at the edge of what is drawn (`foodOutlines.gen.ts`, M8-19).
 */
export const FOOD_MODELS = {
  honeydew: 'honeydew_drop',
  insect: 'dead_insect',
  seeds: 'seeds',
  biscuit: 'biscuit_crumb',
  apple: 'apple_slice',
  // A rain drop (M1-09): the honeydew drop's shape, in clear water's colour.
  water: 'honeydew_drop',
  // The insects a squad killed (MS-09).
  preyBeetle: 'dead_beetle',
  preyNymph: 'dead_nymph',
  preyLarva: 'dead_larva',
  preyCaterpillar: 'dead_caterpillar',
  preySpider: 'dead_spider',
  // A small puddle rain leaves (M5-02d): a flat pool, in clear water's colour.
  puddle: 'puddle',
  // The forest's fallen fruit (M5-02f).
  strawberry: 'strawberry',
  raspberry: 'raspberry',
  blackberry: 'blackberry',
  bilberry: 'bilberry',
  sloe: 'sloe',
  wildApple: 'wild_apple',
  wildPear: 'wild_pear',
  acorn: 'acorn',
  hazelnut: 'hazelnut',
  // The rare materials (M5-05a), on existing shapes in their own colours: a bead of resin as a
  // drop, needles and a violet's seeds as seeds.
  resin: 'honeydew_drop',
  needles: 'seeds',
  violetSeed: 'seeds',
  // The rare prey and the chitin they leave (M5-05b).
  preyCarabus: 'dead_carabus',
  preyGrub: 'dead_grub',
  preyElater: 'dead_elater',
  chitin: 'chitin',
  // Spring's feast (M5-03b).
  bigCaterpillar: 'dead_caterpillar',
  // The rotting log's small grubs (M7-07).
  woodGrubs: 'dead_grub',
  // A bead of nectar, and an earthworm on the caterpillar's shape in its own colour (M7-08).
  nectar: 'honeydew_drop',
  earthworm: 'dead_caterpillar',
  // A depot's heap of bites (M8-03).
  depot: 'seeds',
} as const;

/**
 * How deep a piece lies in the ground (mm at size 1): fallen fruit and nuts settle into the soft
 * soil and the litter by about a third of their radius (M8-19), so an ant reaches their side
 * where it is widest and does not vanish under it. Anything else barely sinks in, only so that
 * a slope shows no gap under it.
 */
export const FOOD_SUNK_MM: Partial<Record<string, number>> = {
  strawberry: 1.2,
  raspberry: 2.4,
  blackberry: 2.8,
  bilberry: 1.1,
  sloe: 2,
  wild_apple: 5,
  wild_pear: 4.5,
  acorn: 2.4,
  hazelnut: 2.6,
};
export const FOOD_SINK_MM = 0.15;
