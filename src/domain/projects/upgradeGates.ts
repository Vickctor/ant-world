import type { StampId } from '../progress/Stamp';
import type { Season } from '../time/Season';
import type { WildId } from '../wilds/Wilds';
import type { ColonyProjects } from './ColonyProjects';
import { type UpgradeGate, type UpgradeId, upgradeDefinition } from './Upgrade';

/**
 * What the gates read (M5-04): the stamps earned, whether the entrance was sealed in rain, the
 * colony's workers and the season now.
 */
export interface GateFacts {
  readonly stamps: { has(id: StampId): boolean } | null;
  readonly rainSealed: boolean;
  readonly workers: number;
  readonly season: Season | null;
  /** The special areas whose passage is known, with a trail to it (M7-07). */
  readonly passages: { has(id: WildId): boolean };
  /** The upgrades the great missions unlocked before their time (M10-07). */
  readonly granted?: { has(id: UpgradeId): boolean };
}

/** Whether `id`'s gate is open, or a great mission opened it (M10-07). */
export function openFor(id: UpgradeId, facts: GateFacts): boolean {
  return (facts.granted?.has(id) ?? false) || gateOpen(upgradeDefinition(id).gate, facts);
}

/** Whether `gate` is open. */
export function gateOpen(gate: UpgradeGate, facts: GateFacts): boolean {
  switch (gate.kind) {
    case 'stamp':
      return facts.stamps?.has(gate.stamp) ?? false;
    case 'rainSealed':
      return facts.rainSealed;
    case 'workers':
      return facts.workers >= gate.count;
    case 'season':
      return facts.season === gate.season;
    case 'passage':
      return facts.passages.has(gate.place);
  }
}

/** Whether upgrade `id`'s parent has its first level, or it has none. */
export function parentDone(id: UpgradeId, projects: ColonyProjects): boolean {
  const parent = upgradeDefinition(id).parent;
  return parent === null || projects.level(parent) >= 1;
}

/**
 * Whether the next level of `id` may be begun as far as the tree goes: its parent's first
 * level, and its gate for the first level (a later level needs no gate again).
 */
export function unlocked(id: UpgradeId, projects: ColonyProjects, facts: GateFacts): boolean {
  if (projects.level(id) >= 1) return true;
  return parentDone(id, projects) && openFor(id, facts);
}
