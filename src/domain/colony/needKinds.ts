export const NEED_KINDS = ['sugar', 'protein', 'water', 'humidity', 'cleanliness'] as const;
/**
 * The colony's meters (docs/PLAN.md "A kolónia állapota"). Sugar and protein (M1-04), water
 * and humidity (M1-09), cleanliness (M1-10). Sugar, protein and water stand for a store,
 * humidity for the brood chamber's soil, cleanliness for the waste in the nest.
 */
export type NeedKind = (typeof NEED_KINDS)[number];

export const NEED_STATUSES = ['ok', 'low', 'critical'] as const;
export type NeedStatus = (typeof NEED_STATUSES)[number];
