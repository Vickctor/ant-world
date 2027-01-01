import type { Migration } from './Migration';
import { isObject } from './raw';

/** Schema 82 (M8-23, ADR-0182): the chambers' new purposes. Older ones have their first. */
export const V81_TO_V82: Migration = {
  from: 81,
  to: 82,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.world)) return raw;
    const { chamberPlans } = raw.world;
    if (!Array.isArray(chamberPlans)) return raw;
    const plans = chamberPlans.map((plan) =>
      isObject(plan) ? { ...plan, purpose: null, turning: null } : plan,
    );
    return { ...raw, world: { ...raw.world, chamberPlans: plans } };
  },
};
