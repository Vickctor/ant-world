import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import type { Colony } from '../colony/Colony';
import { atLevel } from '../projects/Upgrade';

/**
 * How many nurses stay with `colony`'s queen: `base`, and more once the colony gives her its
 * special care (M2-08) or the player asks for an escort (M8-21); none without a queen. Live and
 * away alike.
 */
export function queenNurses(base: number, colony: Colony): number {
  if (!colony.queen) return 0;
  const level = colony.projects.level('queenCare');
  const extra = atLevel(UPGRADE_BALANCE.upgrades.queenCare.extraNurses, level, 0);
  return base + extra + colony.rearing.escort;
}
