import { mix32 } from '../core/hash';
import type { FoodKind } from './FoodItem';

/** The forest's bushes (M5-02f, ADR-0093): four bear berries or nuts, all of them something. */
export const BUSH_SPECIES = ['raspberry', 'blackberry', 'bilberry', 'hazel', 'sloe'] as const;
export type BushSpecies = (typeof BUSH_SPECIES)[number];

/** The young trees: most are pines, some an oak or a wild apple or pear. */
export const SAPLING_SPECIES = ['pine', 'oak', 'apple', 'pear'] as const;
export type SaplingSpecies = (typeof SAPLING_SPECIES)[number];

/** The big trunks, by hand in the blueprint. */
export const TRUNK_SPECIES = ['pine', 'oak'] as const;
export type TrunkSpecies = (typeof TRUNK_SPECIES)[number];

/**
 * The 20 m forest's big trees (M7-03a, ADR-0108). Beech and birch are only another look: resin
 * and acorns come from the 2 m forest's pines and oaks.
 */
export const BIG_TREE_SPECIES = [...TRUNK_SPECIES, 'beech', 'birch'] as const;
export type BigTreeSpecies = (typeof BIG_TREE_SPECIES)[number];

/** A clump of the undergrowth: wild flowers, or wild strawberries. */
export type ClumpSpecies = 'flowers' | 'strawberry';

/** What the forest's plants are, from the blueprint (content/blueprints/forest.ts). */
export interface ForestSpeciesBlueprint {
  /** How many of each kind of bush and young tree, against the others. */
  readonly bushes: Readonly<Record<BushSpecies, number>>;
  readonly saplings: Readonly<Record<SaplingSpecies, number>>;
  /** The share of the undergrowth's clumps that are wild strawberries. */
  readonly strawberryShare: number;
}

/** The fruit each bearing plant drops under it (M5-02f). */
export const FRUIT_OF = {
  raspberry: 'raspberry',
  blackberry: 'blackberry',
  bilberry: 'bilberry',
  hazel: 'hazelnut',
  sloe: 'sloe',
  oak: 'acorn',
  apple: 'wildApple',
  pear: 'wildPear',
  strawberry: 'strawberry',
} as const satisfies Record<string, FoodKind>;

/** The kinds of food that fall from the forest's plants. */
export const FRUIT_KINDS = [
  'strawberry',
  'raspberry',
  'blackberry',
  'bilberry',
  'sloe',
  'wildApple',
  'wildPear',
  'acorn',
  'hazelnut',
] as const satisfies readonly FoodKind[];
export type FruitKind = (typeof FRUIT_KINDS)[number];

const BUSH_SALT = 0x6b75_7368;
const SAPLING_SALT = 0x7361_706c;
const CLUMP_SALT = 0x636c_756d;
const BIG_TREE_SALT = 0x7472_6565;

/**
 * A thing's species, from its own seed and a salt of its own: the layout draws nothing more
 * for it, so the forest stands where it stood before the species came.
 */
function speciesBy<T extends string>(
  seed: number,
  salt: number,
  names: readonly T[],
  weights: Readonly<Record<T, number>>,
): T {
  let total = 0;
  for (const name of names) total += Math.max(0, weights[name]);
  let roll = (mix32((seed ^ salt) >>> 0) / 0x1_0000_0000) * total;
  for (const name of names) {
    roll -= Math.max(0, weights[name]);
    if (roll < 0) return name;
  }
  return names[0] as T;
}

/** How many of each kind of bush and young tree, against the others. */
export type UnderstoreyBlueprint = Pick<ForestSpeciesBlueprint, 'bushes' | 'saplings'>;

export function bushSpecies(seed: number, blueprint: UnderstoreyBlueprint): BushSpecies {
  return speciesBy(seed, BUSH_SALT, BUSH_SPECIES, blueprint.bushes);
}

export function saplingSpecies(seed: number, blueprint: UnderstoreyBlueprint): SaplingSpecies {
  return speciesBy(seed, SAPLING_SALT, SAPLING_SPECIES, blueprint.saplings);
}

export function bigTreeSpecies(
  seed: number,
  weights: Readonly<Record<BigTreeSpecies, number>>,
): BigTreeSpecies {
  return speciesBy(seed, BIG_TREE_SALT, BIG_TREE_SPECIES, weights);
}

export function clumpSpecies(seed: number, blueprint: ForestSpeciesBlueprint): ClumpSpecies {
  const share = blueprint.strawberryShare;
  return mix32((seed ^ CLUMP_SALT) >>> 0) / 0x1_0000_0000 < share ? 'strawberry' : 'flowers';
}
