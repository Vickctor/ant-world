import { CardController } from './CardController';

/**
 * The forest's still things that have a card (M5-02e, ADR-0091); the dandelion has its own. The
 * trees, bushes and clumps by species since M5-02f (ADR-0093): `tree` and `sapling` are pines.
 */
export const THING_KINDS = [
  'tree',
  'oak',
  'sapling',
  'oakSapling',
  'appleTree',
  'pearTree',
  'log',
  'raspberryBush',
  'blackberryBush',
  'bilberryBush',
  'hazelBush',
  'sloeBush',
  'stone',
  'flowers',
  'strawberryPatch',
  'mushroom',
  'fern',
  'moss',
  'leaf',
  'midden',
  // The small animals only to be looked at (M7-04).
  'butterfly',
  'ladybird',
  'snail',
  // …and those of MV-03.
  'bumblebee',
  'bee',
  'dragonfly',
  'midges',
  'firefly',
  'earthworm',
  'woodlice',
  'millipede',
  'springtails',
  'bushCricket',
  /** The bird on the clearing (MV-01). */
  'robin',
  /** What it left there (MV-02). */
  'feather',
  /** The larva in its pit (MV-04). */
  'antlion',
  'toad',
  'lizard',
  'hedgehog',
  'squirrel',
] as const;
export type ThingKind = (typeof THING_KINDS)[number];

/**
 * The forest thing whose card is open (M5-02e, ADR-0091): a tree, a stone, a mushroom. The card
 * tells what it is, so only its kind matters. The player's view, not model state.
 */
export class ThingController extends CardController<ThingKind> {
  open(kind: ThingKind): void {
    this.setOpened(kind);
  }
}
