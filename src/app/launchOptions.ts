import { DEBUG_COLONY } from '@content/balance/colony';
import { type DifficultyId, isDifficultyId } from '@domain/difficulty/DifficultyPolicy';
import { NEST_STARTS, type NestStart } from '@domain/nest/NestStart';
import { type GamePhase, isGamePhase } from '@domain/time/GamePhase';
import { yearDayOf } from '@domain/time/Season';
import { CALENDAR_MODES, type CalendarMode } from '@domain/time/SeasonClock';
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
  /** `?debug&year=real`: a new game on the real calendar, not a garden year (debug only, M4-01). */
  readonly year: CalendarMode | null;
  /**
   * `?debug&date=2027-01-15`: shifts the game's date to this day of the year (0 for 1 January),
   * new or saved game alike; the year is ignored (debug only, M4-01).
   */
  readonly date: number | null;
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
  /** `?debug&repeat=32`: draws every frame that many times, to measure the GPU (MR-01). */
  readonly repeat: number;
  /**
   * `?debug&draws=4`: draws the scene at most that many times a second, for the browser tests on
   * machines without a graphics card (ADR-0156); null: as usual.
   */
  readonly draws: number | null;
}

/** Without `?debug`: none of the debug options. */
const NO_DEBUG = {
  seed: null,
  phase: null,
  ants: null,
  difficulty: null,
  nest: null,
  year: null,
  date: null,
  newGame: false,
  scene: true,
  repeat: 1,
  draws: null,
} as const;

/** Reads the launch options from the URL query string. Unknown or invalid values are ignored. */
export function parseLaunchOptions(search: string): LaunchOptions {
  const params = new URLSearchParams(search);
  const debug = params.has('debug');
  const backend: RenderBackend = params.get('backend') === 'webgl2' ? 'webgl2' : 'webgpu';
  return { debug, backend, ...(debug ? debugOptions(params) : NO_DEBUG) };
}

/** The options only `?debug` reads. */
function debugOptions(params: URLSearchParams): Omit<LaunchOptions, 'debug' | 'backend'> {
  const seed = parseSeed(params.get('seed'));
  const rawPhase = params.get('phase');
  const phase = isGamePhase(rawPhase) ? rawPhase : null;
  const ants = parseAnts(params.get('ants'));
  const rawDifficulty = params.get('difficulty');
  const difficulty = isDifficultyId(rawDifficulty) ? rawDifficulty : null;
  const nest = NEST_STARTS.find((start) => start === params.get('nest')) ?? null;
  const year = CALENDAR_MODES.find((mode) => mode === params.get('year')) ?? null;
  const asked = [seed, phase, ants, difficulty, nest, year];
  return {
    ...{ seed, phase, ants, difficulty, nest, year },
    date: parseDate(params.get('date')),
    newGame: asked.some((value) => value !== null),
    scene: params.get('scene') !== 'off',
    repeat: parseRepeat(params.get('repeat')),
    draws: parseDraws(params.get('draws')),
  };
}

function parseSeed(raw: string | null): number | null {
  return raw !== null && /^\d{1,10}$/.test(raw) && Number(raw) <= MAX_SEED ? Number(raw) : null;
}

/** How many times a measured frame is drawn: 1 … 64, else 1. */
export function parseRepeat(raw: string | null): number {
  return raw !== null && /^\d{1,2}$/.test(raw) ? Math.min(64, Math.max(1, Number(raw))) : 1;
}

function parseDraws(raw: string | null): number | null {
  return raw !== null && /^[1-9]\d?$/.test(raw) ? Number(raw) : null;
}

function parseAnts(raw: string | null): number | null {
  return raw !== null && /^\d{1,4}$/.test(raw) && Number(raw) >= 1
    ? Math.min(Number(raw), DEBUG_COLONY.maxWorkers)
    : null;
}

/** `2027-01-15` as a day of the year, or null. */
function parseDate(raw: string | null): number | null {
  const match = raw === null ? null : /^\d{4}-(\d{2})-(\d{2})$/.exec(raw);
  if (!match) return null;
  const month = Number(match[1]);
  const day = Number(match[2]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return yearDayOf(month, day);
}

/** A fresh 32-bit seed from the platform's random source (outside the deterministic model). */
export function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
}
