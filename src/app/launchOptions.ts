import { type GamePhase, isGamePhase } from '@domain/time/GamePhase';

const MAX_SEED = 0xffff_ffff;

export interface LaunchOptions {
  /** `?debug`: shows the debug panel. */
  readonly debug: boolean;
  /** `?debug&seed=123`: fixed seed for reproducible sessions (debug only). */
  readonly seed: number | null;
  /** `?debug&phase=established`: start in another phase (debug only). */
  readonly phase: GamePhase | null;
  /**
   * A seed or a phase in the URL asks for that game: a new one, not the saved one. The saved
   * game is not deleted; it becomes an older copy and is overwritten by the next saves.
   */
  readonly newGame: boolean;
}

/** Reads the launch options from the URL query string. Unknown or invalid values are ignored. */
export function parseLaunchOptions(search: string): LaunchOptions {
  const params = new URLSearchParams(search);
  const debug = params.has('debug');
  if (!debug) {
    return { debug, seed: null, phase: null, newGame: false };
  }
  const rawSeed = params.get('seed');
  const seed =
    rawSeed !== null && /^\d{1,10}$/.test(rawSeed) && Number(rawSeed) <= MAX_SEED
      ? Number(rawSeed)
      : null;
  const rawPhase = params.get('phase');
  const phase = isGamePhase(rawPhase) ? rawPhase : null;
  return { debug, seed, phase, newGame: seed !== null || phase !== null };
}

/** A fresh 32-bit seed from the platform's random source (outside the deterministic model). */
export function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
}
