import type { ColonyProjects } from '../projects/ColonyProjects';
import type { UpgradeId } from '../projects/Upgrade';
import type { ChamberPurpose } from '../world/Zone';

/** The chambers that wait for an upgrade: the treasury (M5-05a), the waste's (M8-24). */
const UPGRADE_FOR: Readonly<Partial<Record<ChamberPurpose, UpgradeId>>> = {
  treasury: 'treasury',
  waste: 'wasteChamber',
};

/** The upgrade that lets the player have a chamber for `purpose`; null when none is needed. */
export function upgradeFor(purpose: ChamberPurpose): UpgradeId | null {
  return UPGRADE_FOR[purpose] ?? null;
}

/** Whether the colony cannot have a chamber for `purpose` yet. */
export function isLocked(
  purpose: ChamberPurpose,
  projects: Pick<ColonyProjects, 'level'> | undefined,
) {
  const upgrade = upgradeFor(purpose);
  return upgrade !== null && !((projects?.level(upgrade) ?? 0) > 0);
}
