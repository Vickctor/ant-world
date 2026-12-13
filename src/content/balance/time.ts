/**
 * Time balance (docs/PLAN.md "Idő", ADR-0002).
 *
 * `bioScale`: biological milliseconds per simulated millisecond. Movement always runs at
 * real speed; only biology (development, consumption, mortality) is accelerated.
 * `offline`: whether time passes while the game is closed.
 */
export const TIME_BALANCE = {
  phases: {
    // A short guided scene in real time: the queen lands, sheds her wings and digs in.
    landing: { bioScale: 1, offline: 'frozen' },
    // About 60 biological hours of founding in about 18 real minutes.
    founding: { bioScale: 200, offline: 'frozen' },
    // Placeholder until M2-03 derives it from species and difficulty:
    // Lasius niger takes 6–8 weeks from egg to worker; the game shows it in 2–3 days (≈ ×20).
    established: { bioScale: 20, offline: 'simulated' },
  },
  debug: {
    // Upper limit of the debug time accelerator: one biological day in about 9 seconds.
    maxBioScale: 10_000,
    // Upper limit of the debug world accelerator (M1-05): ten minutes of garden time, one
    // food slot, in a second.
    maxWorldScale: 600,
  },
} as const;
