/** The forest's animals the player can watch for (MV-06, ADR-0177), in the page's order. */
export const WATCHED_ANIMALS = [
  ...(['robin', 'squirrel', 'hedgehog', 'toad', 'lizard', 'antlion', 'ladybird'] as const),
  ...(['butterfly', 'bumblebee', 'bee', 'dragonfly', 'firefly', 'midges'] as const),
  ...(['bushCricket', 'snail', 'earthworm', 'woodlice', 'millipede', 'springtails'] as const),
] as const;

/** What they do to each other and to the ants. */
export const WATCHED_SCENES = [
  ...([
    'robinMeal',
    'hedgehogMeal',
    'webCatch',
    'cricketEscape',
    'dragonflyHunt',
    'fireflyPair',
  ] as const),
  ...(['toadStrike', 'lizardStrike', 'antlionStrike', 'ladybirdHunt'] as const),
] as const;

export const SIGHTING_IDS = [...WATCHED_ANIMALS, ...WATCHED_SCENES] as const;
export type SightingId = (typeof SIGHTING_IDS)[number];

/** What the player has seen, and first when (garden ms, to the minute). */
export interface Sighting {
  readonly id: SightingId;
  readonly worldMs: number;
}
