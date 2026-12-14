import type { Migration } from './Migration';

/**
 * Schema 12 (M2-02) gives the young a place: each cohort the chamber it lies in, and the brood
 * the chamber each stage belongs in (ADR-0032). A version 11 colony kept its young with the
 * queen, so every cohort lies in her chamber; no stage has a chamber chosen yet (−1), and the
 * colony chooses them as it goes on.
 */
export const V11_TO_V12: Migration = {
  from: 11,
  to: 12,
  migrate(raw) {
    if (typeof raw !== 'object' || raw === null) return raw;
    const game = raw as Record<string, unknown>;
    const world = game.world;
    if (typeof world !== 'object' || world === null) return raw;
    const colony = (world as Record<string, unknown>).colony;
    if (typeof colony !== 'object' || colony === null) return raw;
    const { brood, ants } = colony as Record<string, unknown>;
    if (typeof brood !== 'object' || brood === null) return raw;
    const cohorts = (brood as Record<string, unknown>).cohorts;
    const zone = queenChamber(ants);
    return {
      ...game,
      world: {
        ...world,
        colony: {
          ...colony,
          brood: {
            ...brood,
            cohorts: Array.isArray(cohorts)
              ? cohorts.map((cohort: unknown) =>
                  typeof cohort === 'object' && cohort !== null ? { ...cohort, zone } : cohort,
                )
              : cohorts,
            sites: { egg: -1, larva: -1, pupa: -1 },
          },
        },
      },
    };
  },
};

/** The queen's chamber in a version 11 colony's ants, or 0. */
function queenChamber(ants: unknown): number {
  if (!Array.isArray(ants)) return 0;
  for (const ant of ants as unknown[]) {
    if (typeof ant !== 'object' || ant === null) continue;
    const { caste, chamber } = ant as Record<string, unknown>;
    if (caste === 'queen' && typeof chamber === 'number') return chamber;
  }
  return 0;
}
