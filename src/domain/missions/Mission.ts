import type { PreyKind } from '../prey/PreyBalance';
import type { ColonyProjects } from '../projects/ColonyProjects';
import { openLevels, UPGRADE_IDS } from '../projects/Upgrade';
import type { FoodKind } from '../world/FoodItem';

/** The three places of the journal's missions page, one kind each (MS-22a, ADR-0068). */
export const MISSION_KINDS = ['hunt', 'squad', 'defence'] as const;
export type MissionKind = (typeof MISSION_KINDS)[number];

export const MISSION_IDS = [
  'killCaterpillar',
  'killNymph',
  'killBeetle',
  'killTwo',
  'cleanKill',
  'haulLoads',
  'twoSquads',
  'longGuard',
  'driveLarva',
  'driveSpider',
  'safeVisit',
  'guardAphids',
] as const;
export type MissionId = (typeof MISSION_IDS)[number];

/**
 * What moves a mission on. The first four are counted from the model's events; `squadsOut` and
 * `guard` are states that must last for `goal` garden minutes in all: a break only stops the time.
 */
export type MissionTask =
  /** Insects killed by the ants: of kind `prey`, or any; `clean`: without losing an ant. */
  | { readonly by: 'kills'; readonly prey: PreyKind | null; readonly clean: boolean }
  /** Loads carried by squads, counted when a squad is done. */
  | { readonly by: 'loads' }
  /** Insects of kind `prey` a squad set on and did not leave in peace. */
  | { readonly by: 'chased'; readonly prey: PreyKind }
  /**
   * Visits of the spider that end so: driven off by a squad, or with no ant caught by the
   * player's doing (the alarm, a shut entrance or a strong post at some time of the visit, or it
   * was driven off), not by luck.
   */
  | { readonly by: 'spider'; readonly end: 'driven' | 'empty' }
  /** So many squads and manned guard posts the player marked are out at once. */
  | { readonly by: 'squadsOut'; readonly squads: number }
  /** A squad or a marked post guards a place; `aphids`: one with the colony's aphids. */
  | { readonly by: 'guard'; readonly aphids: boolean };

/** What a mission gives: food lying near the nest, to be carried home, or upgrade points. */
export type MissionReward =
  | { readonly give: 'food'; readonly food: FoodKind }
  | { readonly give: 'points'; readonly points: number };

/** One mission of the book (content/missions/missionBook.ts). */
export interface MissionDefinition {
  readonly id: MissionId;
  readonly kind: MissionKind;
  readonly task: MissionTask;
  /** How many, or how many garden minutes in all. */
  readonly goal: number;
  readonly needs: {
    /** The colony has at least this many workers. */
    readonly workers: number;
    /** The colony tends aphids. */
    readonly aphids?: boolean;
  };
  readonly reward: MissionReward;
}

export interface MissionBalance {
  /** Garden time until a new mission comes in a done one's place (ms). */
  readonly refillMs: number;
  /** One mission may be swapped for another this often (garden ms). */
  readonly swapMs: number;
  /** What comes instead of points once no upgrade is left to spend them on. */
  readonly insteadOfPoints: FoodKind;
  /** The most done missions the journal remembers. */
  readonly remembered: number;
}

/** Whether a point can still be spent: some upgrade has a level left to make (M5-04). */
export function pointsUseful(projects: ColonyProjects): boolean {
  for (const id of UPGRADE_IDS) {
    if (projects.level(id) < openLevels(id)) return true;
  }
  return false;
}

/** What `entry` gives this colony now. */
export function rewardOf(
  entry: MissionDefinition,
  projects: ColonyProjects,
  balance: MissionBalance,
): MissionReward {
  if (entry.reward.give === 'food' || pointsUseful(projects)) return entry.reward;
  return { give: 'food', food: balance.insteadOfPoints };
}
