import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import type { Resource } from '../colony/Stores';
import type { RarePrice } from '../colony/Treasury';
import type { StampId } from '../progress/Stamp';
import type { Season } from '../time/Season';
import type { WildId } from '../wilds/Wilds';

/**
 * The colony's upgrades (M2-08, ADR-0049; the aphid colony M2-08b, ADR-0051; the two built of
 * soil M3-02b, ADR-0057; the self-closing entrance MS-07b, ADR-0075; the tree M5-04, ADR-0094;
 * the ants' own M5-04b, ADR-0128; the special areas M7-07, ADR-0131). New ones go last.
 */
export const UPGRADE_IDS = [
  'larvaFeast',
  'queenCare',
  'strongRecruit',
  'aphidColony',
  'aphidBarn',
  'sunChamber',
  'autoSeal',
  'fullCrop',
  'routeKnowledge',
  'lastingTrail',
  'widerScouting',
  'cutting',
  'broodCarrying',
  'trophicEggs',
  'carefulNurses',
  'winterFat',
  'frequentMilking',
  'aphidGuard',
  'aphidEggs',
  'deepChamber',
  'wasteChamber',
  'humidChamber',
  'roomierChambers',
  'formicAcid',
  'alarmScent',
  'braveGuards',
  'legHold',
  'treasury',
  'soldierRearing',
  'strongJaws',
  'swiftLegs',
  'clawGrip',
  'warmMuscles',
  'strongNeck',
  'sharpEyes',
  'waxCoat',
  'toughShell',
  'mouthToMouth',
  'sharedStomach',
  'thriftyRest',
  'mutualGrooming',
  'callingScent',
  'jointHaul',
  'moonShift',
  'quickTongue',
  'dewBearers',
  'drummingFeelers',
  'cleanCut',
  'skyCompass',
  'lickedEggs',
  'fullArms',
  'cocoonHelpers',
  'measuredBites',
  'queenFirst',
  'shovelJaws',
  'drainWays',
  'bigCleaners',
  'undertakers',
  'moldWatch',
  'lockedGrip',
  'farPost',
  'spiderSense',
  'carryWounded',
  'soldierMight',
  'logPassage',
  'slopePassage',
  'hollowPassage',
  'ruleSlots',
] as const;
export type UpgradeId = (typeof UPGRADE_IDS)[number];

/**
 * The two trees and their branches, in the page's column order: the colony's (M5-04, ADR-0094),
 * and the ants' own, their body, their teamwork and their roles (M5-04b, ADR-0128).
 */
export const UPGRADE_TREES = {
  colony: ['workers', 'brood', 'aphids', 'nest', 'surface', 'forest'],
  ants: ['body', 'team', 'gatherers', 'nurses', 'builders', 'fighters'],
} as const;
export type UpgradeTree = keyof typeof UPGRADE_TREES;
export type UpgradeBranch = (typeof UPGRADE_TREES)[UpgradeTree][number];

/**
 * How an upgrade is made: from the surplus and the workers' time, or of soil, by the aphids'
 * tenders carrying it or by the diggers (M3-02b). A level after the first is always made from
 * the surplus.
 */
export type UpgradeMaking = 'surplus' | 'carrying' | 'digging';

/**
 * What opens an upgrade besides its parent's first level (M5-04): a stamp, the entrance once
 * sealed against rain (MS-07b), so many workers, a season, or a special area's passage found with
 * a trail leading to it (M7-07).
 */
export type UpgradeGate =
  | { readonly kind: 'stamp'; readonly stamp: StampId }
  | { readonly kind: 'rainSealed' }
  | { readonly kind: 'workers'; readonly count: number }
  | { readonly kind: 'season'; readonly season: Season }
  | { readonly kind: 'passage'; readonly place: WildId };

type Material = Readonly<Record<Extract<Resource, 'sugar' | 'protein'>, number>>;

/** What an upgrade is, as the content gives it. */
export interface UpgradeDefinition {
  readonly branch: UpgradeBranch;
  readonly parent: UpgradeId | null;
  readonly gate: UpgradeGate;
  /** How many levels it has; the ones past `openLevels` wait for later steps. */
  readonly levels: number;
  /** How its first level is made. */
  readonly by: UpgradeMaking;
  readonly cost: Material;
  readonly workerDays: number;
  /** For one built of soil: what a later level costs before the level's factor. */
  readonly later?: { readonly cost: Material; readonly workerDays: number };
  /** The rare materials its third level costs besides, from the treasury (mg; M5-05b). */
  readonly rare?: RarePrice;
}

/** What one level of an upgrade asks for. */
export interface LevelCost {
  readonly by: UpgradeMaking;
  readonly cost: Material;
  readonly workerDays: number;
  readonly points: number;
  /** Rare materials from the treasury (M5-05b); empty below the third level. */
  readonly rare: RarePrice;
}

const NO_RARE: RarePrice = {};
/** The level that costs rare materials. */
const RARE_LEVEL = 3;

/** Whether `value` names an upgrade. */
export function isUpgradeId(value: unknown): value is UpgradeId {
  return typeof value === 'string' && (UPGRADE_IDS as readonly string[]).includes(value);
}

/** What upgrade `id` is. */
export function upgradeDefinition(id: UpgradeId): UpgradeDefinition {
  return UPGRADE_BALANCE.upgrades[id];
}

/** The levels of `id` that can be made now. */
export function openLevels(id: UpgradeId): number {
  return Math.min(upgradeDefinition(id).levels, UPGRADE_BALANCE.openLevels);
}

/** What level `level` (1 …) of upgrade `id` asks for. */
export function levelCost(id: UpgradeId, level: number): LevelCost {
  const definition = upgradeDefinition(id);
  const k = Math.max(0, Math.min(level, UPGRADE_BALANCE.levelFactor.length) - 1);
  const points = UPGRADE_BALANCE.points[k] ?? 0;
  if (k === 0) {
    const { by, cost, workerDays } = definition;
    return { by, cost, workerDays, points, rare: NO_RARE };
  }
  const base = definition.later ?? definition;
  const factor = UPGRADE_BALANCE.levelFactor[k] ?? 1;
  return {
    by: 'surplus',
    cost: { sugar: base.cost.sugar * factor, protein: base.cost.protein * factor },
    workerDays: base.workerDays * factor,
    points,
    rare: level >= RARE_LEVEL ? (definition.rare ?? NO_RARE) : NO_RARE,
  };
}

/**
 * The effect `values` gives at `level` (one value per level), or `none` below the first; past
 * its last value, the last.
 */
export function atLevel(values: readonly number[], level: number, none: number): number {
  if (level <= 0) return none;
  return values[Math.min(level, values.length) - 1] ?? none;
}
