import { MS_PER_DAY } from '@domain/core/units';
import type { QueenAge } from '@domain/journal/ChronicleSystem';
import type { GaugeReading } from '@domain/journal/GaugeSystem';
import { broodDryingFactor } from '@domain/projects/upgradeEffects';
import { ageFactor } from '@domain/rules/QueenLaying';
import type { RestoredWorld } from './restoreWorld';

/** The queen's laying from her age alone, by the game's mode (M2-07d): for the chronicle. */
export function queenAge(world: RestoredWorld): QueenAge {
  const lay = world.species.laying;
  const old = world.difficulty.queenAgeing ?? lay;
  return (colony, bioMs) => {
    const queen = colony.queen;
    return queen ? ageFactor((bioMs - queen.bornAt) / MS_PER_DAY, lay, old) : 1;
  };
}

/** A gauge's value as the colony card shows it (M2-07e): the meters' own arithmetic. */
export function gaugeReading(world: RestoredWorld): GaugeReading {
  const { needs, moistureRules } = world;
  return (state, kind) => {
    const colony = state.colony;
    if (!colony) return 100;
    if (kind === 'cleanliness') return needs.cleanlinessOf(colony);
    if (kind !== 'humidity') return needs.levelOf(colony, kind);
    const moisture = state.moisture;
    const home = colony.queen?.chamber ?? 0;
    if (!moisture) return needs.humidityOf(null);
    const drying = broodDryingFactor(colony.projects);
    return needs.humidityOf(moistureRules.nursery(moisture, colony.brood, home, drying));
  };
}
