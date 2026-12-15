import { NEED_KINDS } from '../colony/NeedsEvaluator';
import type { GaugeWatch } from '../journal/GaugeWatch';
import type { HelpKind } from './CrewPlan';

const SUGAR = NEED_KINDS.indexOf('sugar');
const PROTEIN = NEED_KINDS.indexOf('protein');
const WATER = NEED_KINDS.indexOf('water');
const CLEANLINESS = NEED_KINDS.indexOf('cleanliness');

/**
 * What the reserve helps with now (M2-07f, ADR-0046): food while a store's meter is urgent,
 * else the nest's waste while the cleanliness meter is. The meters' levels are the
 * chronicle's (`GaugeWatch`), so the help starts and ends with the urgent level, with its
 * margin, live and away alike. Humidity has no work to help it: only rain fills the soil.
 */
export function helpOf(gauges: GaugeWatch | null): HelpKind | null {
  if (!gauges?.seen) return null;
  if (
    gauges.level(SUGAR) === 'urgent' ||
    gauges.level(PROTEIN) === 'urgent' ||
    gauges.level(WATER) === 'urgent'
  ) {
    return 'forage';
  }
  return gauges.level(CLEANLINESS) === 'urgent' ? 'clean' : null;
}
