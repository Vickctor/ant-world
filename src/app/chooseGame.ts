import type { NewGameChoice } from '@application/newGame';
import type { LoadResult, SaveProblem } from '@application/ports/SaveRepository';
import type { GameOptions, ResumedGame } from './gameOptions';
import { type LaunchOptions, randomSeed } from './launchOptions';
import { takeNewGameRequest } from './newGameRequest';
import { takeStraightOn } from './straightOn';

/** What the start learnt from the save repository. */
export interface Loaded {
  readonly result: LoadResult;
  readonly loadMs: number;
}

/** The saved colony the start can go on with. */
export type SavedGame = Extract<LoadResult, { readonly kind: 'loaded' }>;

/** What the start may put on the screen while it decides. */
export interface StartScreens {
  /**
   * The start page over a saved colony (MF-02a). Gives the new colony the player chose there,
   * once the saved one is put aside, or null to go on with the saved one.
   */
  welcome(saved: SavedGame): Promise<NewGameChoice | null>;
  /** Shows the new-game dialog, and gives what the player chose in it. */
  askNewGame(): Promise<NewGameChoice>;
  /**
   * No copy of the ring loads (M2-04): the restore page. Gives the new colony the player chose
   * there, or null when a copy or a file was brought back and the page starts again.
   */
  restore(problems: readonly SaveProblem[]): Promise<NewGameChoice | null>;
}

/**
 * Which game starts (M2-03, ADR-0035), in this order: the new colony the player just asked for
 * from a running game; the one the debug URL asks for (no dialog, no name: the same URL gives
 * the same game); the saved one, if the player goes on with it on the start page (MF-02a); and
 * with no save the one the new-game dialog decides. When the save does not load, the restore
 * page decides (M2-04); null when the page starts again with a copy brought back. Nothing is
 * written before the player chooses.
 */
export async function chooseGame(
  launch: LaunchOptions,
  loaded: Loaded,
  screens: StartScreens,
): Promise<GameOptions | null> {
  const asked = takeNewGameRequest();
  if (asked) return newGame(launch, asked);
  if (launch.newGame) {
    return {
      ...newGame(launch, null),
      ...(launch.difficulty !== null && { difficulty: launch.difficulty }),
    };
  }
  const { result, loadMs } = loaded;
  if (result.kind === 'failed') {
    const choice = await screens.restore(result.problems);
    return choice ? newGame(launch, choice) : null;
  }
  if (result.kind === 'loaded') {
    // The debug URL and a reload the game asked for go straight on.
    const straightOn = takeStraightOn() || launch.debug;
    const choice = straightOn ? null : await screens.welcome(result);
    if (choice) return newGame(launch, choice);
    const resume: ResumedGame = {
      game: result.game,
      copy: result.copy,
      problems: result.problems,
      loadMs,
    };
    return { ...newGame(launch, null), resume };
  }
  return newGame(launch, await screens.askNewGame());
}

/** A new game's options; a resumed game takes seed, phase and the rest from its save. */
function newGame(launch: LaunchOptions, choice: NewGameChoice | null): GameOptions {
  return {
    debug: launch.debug,
    seed: launch.seed ?? randomSeed(),
    // The starting colony is an established one (ADR-0020); the founding comes in M4, and
    // its ×200 tempo would empty the stores in hours (ADR-0022).
    phase: launch.phase ?? 'established',
    ...(launch.ants !== null && { workers: launch.ants }),
    // A new colony starts in fresh soil (M3-04); `&nest=ready` gives the ready dug nest.
    nest: launch.nest ?? 'fresh',
    // …in a garden year (M4-01), unless the player chose the real calendar.
    year: choice?.year ?? launch.year ?? 'garden',
    byDate: true,
    ...(launch.date !== null && { date: launch.date }),
    ...(choice && {
      difficulty: choice.difficulty,
      colonyName: choice.colonyName,
      queenName: choice.queenName,
    }),
    resume: null,
  };
}
