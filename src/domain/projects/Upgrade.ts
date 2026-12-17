import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import type { Resource } from '../colony/Stores';
import type { StampId } from '../progress/Stamp';

/**
 * The colony's upgrades (M2-08, ADR-0049; the aphid colony M2-08b, ADR-0051; the two built of
 * soil M3-02b, ADR-0057; the self-closing entrance MS-07b, ADR-0075).
 */
export const UPGRADE_IDS = [
  'larvaFeast',
  'queenCare',
  'strongRecruit',
  'aphidColony',
  'aphidBarn',
  'sunChamber',
  'autoSeal',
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

/**
 * What opens an upgrade: a stamp, or (MS-07b) the entrance once sealed against rain, which has
 * no stamp of its own.
 */
export type UpgradeGate = StampId | 'rainSealed';

/** What an upgrade asks for, as the content gives it. */
export interface UpgradeCost {
  readonly area: UpgradeArea;
  readonly by: UpgradeMaking;
  /** What opens it. */
  readonly gate: UpgradeGate;
  readonly cost: Readonly<Record<Extract<Resource, 'sugar' | 'protein'>, number>>;
  readonly workerDays: number;
}

/** Whether `value` names an upgrade. */
export function isUpgradeId(value: unknown): value is UpgradeId {
  return typeof value === 'string' && (UPGRADE_IDS as readonly string[]).includes(value);
}

/** What the gates read: the stamps earned, and whether the entrance was sealed in rain. */
export interface GateFacts {
  readonly stamps: { has(id: StampId): boolean } | null;
  readonly rainSealed: boolean;
}

/** Whether `gate` is open. */
export function gateOpen(gate: UpgradeGate, { stamps, rainSealed }: GateFacts): boolean {
  return gate === 'rainSealed' ? rainSealed : (stamps?.has(gate) ?? false);
}

/** What upgrade `id` asks for. */
export function upgradeCost(id: UpgradeId): UpgradeCost {
  return UPGRADE_BALANCE.upgrades[id];
}
