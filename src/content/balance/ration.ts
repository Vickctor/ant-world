/**
 * Rationing the food (M10-02, ADR-0133; estimates): how much of its usual food the colony
 * eats, and what that costs it. Fewer eggs come of less food, and hungry-ish ants walk slower.
 */
export const RATION_BALANCE = {
  full: { food: 1, laying: 1, pace: 1 },
  thrifty: { food: 0.8, laying: 0.6, pace: 0.95 },
  lean: { food: 0.6, laying: 0.25, pace: 0.85 },
} as const;
