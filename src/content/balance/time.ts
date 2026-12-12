/**
 * Time balance (docs/PLAN.md "Idő", ADR-0002).
 *
 * `bioScale`: biological milliseconds per simulated millisecond. Movement always runs at
 * real speed; only biology (development, consumption, mortality) is accelerated.
 * `offline`: whether time passes while the game is closed.
 */
export const TIME_BALANCE = {
  phases: {
    // About 60 biological hours of founding in about 18 real minutes.
    founding: { bioScale: 200, offline: 'frozen' },
    // Placeholder until M2-03 derives it from species and difficulty:
    // Lasius niger takes 6–8 weeks from egg to worker; the game shows it in 2–3 days (≈ ×20).
    relocation: { bioScale: 20, offline: 'frozen' },
    established: { bioScale: 20, offline: 'simulated' },
  },
  debug: {
    // Upper limit of the debug time accelerator: one biological day in about 9 seconds.
    maxBioScale: 10_000,
  },
} as const;
