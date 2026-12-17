import { DEBUG_COLONY } from '@content/balance/colony';
import { type DifficultyId, isDifficultyId } from '@domain/difficulty/DifficultyPolicy';
import { NEST_STARTS, type NestStart } from '@domain/nest/NestStart';
import { type GamePhase, isGamePhase } from '@domain/time/GamePhase';
import type { RenderBackend } from '@view3d/gfx/RendererFactory';

const MAX_SEED = 0xffff_ffff;

export interface LaunchOptions {
  /** `?debug`: shows the debug panel. */
  readonly debug: boolean;
  /** `?debug&seed=123`: fixed seed for reproducible sessions (debug only). */
  readonly seed: number | null;
  /** `?debug&phase=established`: start in another phase (debug only). */
  readonly phase: GamePhase | null;
  /** `?debug&ants=300`: a new game's workers (debug only, M1-11). */
  readonly ants: number | null;
  /** `?debug&difficulty=kid`: a new game's mode (debug only, M2-03). */
  readonly difficulty: DifficultyId | null;
  /** `?debug&nest=ready`: a new game in the ready dug nest, not fresh soil (debug only, M3-04). */
  readonly nest: NestStart | null;
  /**
   * A seed, a phase, a colony size or a mode in the URL asks for that game: a new one, not the
   * saved one, and without the new-game dialog (the colony has no name then, so the same URL
   * gives the same game). The saved game is not deleted; it becomes an older copy and is
   * overwritten by the next saves.
   */
  readonly newGame: boolean;
  /** `?backend=webgl2` forces the WebGL 2 fallback (tests, comparing); WebGPU otherwise. */
  readonly backend: RenderBackend;
  /**
   * `?debug&scene=off`: no 3D view, the HUD alone. For tests of the model's timing, which a
   * software-rendered scene would slow down.
   */
  readonly scene: boolean;
}

/** Reads the launch options from the URL query string. Unknown or invalid values are ignored. */
export function parseLaunchOptions(search: string): LaunchOptions {
  const params = new URLSearchParams(search);
  const debug = params.has('debug');
  const backend: RenderBackend = params.get('backend') === 'webgl2' ? 'webgl2' : 'webgpu';
  if (!debug) {
    return {
      debug,
      seed: null,
      phase: null,
      ants: null,
      difficulty: null,
      nest: null,
      newGame: false,
      backend,
      scene: true,
    };
  }
  const rawSeed = params.get('seed');
  const seed =
    rawSeed !== null && /^\d{1,10}$/.test(rawSeed) && Number(rawSeed) <= MAX_SEED
      ? Number(rawSeed)
      : null;
  const rawPhase = params.get('phase');
  const phase = isGamePhase(rawPhase) ? rawPhase : null;
  const scene = params.get('scene') !== 'off';
  const rawAnts = params.get('ants');
  const ants =
    rawAnts !== null && /^\d{1,4}$/.test(rawAnts) && Number(rawAnts) >= 1
      ? Math.min(Number(rawAnts), DEBUG_COLONY.maxWorkers)
      : null;
  const rawDifficulty = params.get('difficulty');
  const difficulty = isDifficultyId(rawDifficulty) ? rawDifficulty : null;
  const rawNest = params.get('nest');
  const nest = NEST_STARTS.find((start) => start === rawNest) ?? null;
  const newGame =
    seed !== null || phase !== null || ants !== null || difficulty !== null || nest !== null;
  return { debug, seed, phase, ants, difficulty, nest, newGame, backend, scene };
}

/** A fresh 32-bit seed from the platform's random source (outside the deterministic model). */
export function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
}
