import { APHID_BALANCE } from '@content/balance/aphids';
import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import { FOREST } from '@content/blueprints/forest';
import { AphidEggMove } from '@domain/world/AphidEggMove';
import { AphidMove } from '@domain/world/AphidMove';

/** The aphids the tenders carry to the garden's empty plant (M2-08c), from the content. */
export function gardenAphidMove(): AphidMove {
  const upgrade = UPGRADE_BALANCE.upgrades.aphidColony;
  return new AphidMove({
    plants: FOREST.plants.length,
    moveAphids: upgrade.moveAphids,
    keepAphids: upgrade.keepAphids,
  });
}

/** The aphids' eggs the tenders keep in the nest over the winter (M10-01), from the content. */
export function gardenEggMove(): AphidEggMove {
  return new AphidEggMove(APHID_BALANCE.winter.nestHatchShare);
}
