import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import type { Resource } from '../colony/Stores';
import type { StampId } from '../progress/Stamp';

/**
 * The colony's upgrades (M2-08, ADR-0049; the aphid colony M2-08b, ADR-0051; the two built of
 * soil M3-02b, ADR-0057).
 */
export const UPGRADE_IDS = [
  'larvaFeast',
  'queenCare',
  'strongRecruit',
  'aphidColony',
  'aphidBarn',
  'sunChamber',
] as const;
export type UpgradeId = (typeof UPGRADE_IDS)[number];

/** The four areas of the upgrades panel (ADR-0034); some fill in later steps. */
export const UPGRADE_AREAS = ['nest', 'aphids', 'workers', 'foraging'] as const;
export type UpgradeArea = (typeof UPGRADE_AREAS)[number];

/**
 * How an upgrade is made: from the surplus and the workers' time, or of soil, by the aphids'
 * tenders carrying it or by the diggers (M3-02b).
 */
export type UpgradeMaking = 'surplus' | 'carrying' | 'digging';

/** What an upgrade asks for, as the content gives it. */
export interface UpgradeCost {
  readonly area: UpgradeArea;
  readonly by: UpgradeMaking;
  /** The stamp that opens it. */
  readonly gate: StampId;
  readonly cost: Readonly<Record<Extract<Resource, 'sugar' | 'protein'>, number>>;
  readonly workerDays: number;
}

/** Whether `value` names an upgrade. */
export function isUpgradeId(value: unknown): value is UpgradeId {
  return typeof value === 'string' && (UPGRADE_IDS as readonly string[]).includes(value);
}

/** What upgrade `id` asks for. */
export function upgradeCost(id: UpgradeId): UpgradeCost {
  return UPGRADE_BALANCE.upgrades[id];
}
