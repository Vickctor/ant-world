import { chooseGame, type Loaded, type StartScreens } from '@app/chooseGame';
import type { LaunchOptions } from '@app/launchOptions';
import type { NewGameChoice } from '@application/newGame';
import type { SaveProblem } from '@application/ports/SaveRepository';
import { epochMs } from '@domain/core/units';
import type { SaveGame } from '@domain/sim/SaveGame';
import { afterEach, describe, expect, it, vi } from 'vitest';

const CHOICE: NewGameChoice = {
  colonyName: 'Mohavár',
  queenName: 'Harmatcsepp',
  difficulty: 'kid',
};
const SAVED = { schemaVersion: 14 } as unknown as SaveGame;
const EMPTY: Loaded = { result: { kind: 'empty' }, loadMs: 1 };
const LOADED: Loaded = {
  result: { kind: 'loaded', game: SAVED, savedAt: epochMs(5), copy: 1, problems: ['corrupt'] },
  loadMs: 3,
};

function launch(over: Partial<LaunchOptions> = {}): LaunchOptions {
  return {
    debug: false,
    seed: null,
    phase: null,
    ants: null,
    difficulty: null,
    newGame: false,
    ...over,
  } as LaunchOptions;
}

/** The tab's session storage holding `choice` as the colony just asked for. */
function asked(choice: NewGameChoice): void {
  const items = new Map([['hangyavilag-new-game', JSON.stringify(choice)]]);
  vi.stubGlobal('window', {
    sessionStorage: {
      getItem: (key: string) => items.get(key) ?? null,
      removeItem: (key: string) => void items.delete(key),
    },
  });
}

/**
 * The start's screens: the dialog answers with `choice`, the restore page with `restored` (a
 * new colony, or null for a copy brought back), and what was shown is kept.
 */
function screens(choice: NewGameChoice = CHOICE, restored: NewGameChoice | null = null) {
  const shown: string[] = [];
  const failed: SaveProblem[][] = [];
  const start: StartScreens = {
    askNewGame: () => {
      shown.push('new-game');
      return Promise.resolve(choice);
    },
    restore: (problems) => {
      shown.push('restore');
      failed.push([...problems]);
      return Promise.resolve(restored);
    },
  };
  return { shown, failed, start };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('chooseGame', () => {
  it('goes on with the saved game', async () => {
    const { shown, start } = screens();
    const game = await chooseGame(launch(), LOADED, start);

    expect(game?.resume).toEqual({ game: SAVED, copy: 1, problems: ['corrupt'], loadMs: 3 });
    expect(shown).toEqual([]);
  });

  it('asks for the names and the mode when there is no save', async () => {
    const { shown, start } = screens();
    const game = await chooseGame(launch(), EMPTY, start);

    expect(game).toMatchObject({ ...CHOICE, phase: 'established', resume: null });
    expect(Number.isInteger(game?.seed)).toBe(true);
    expect(shown).toEqual(['new-game']);
  });

  it('starts the game the debug URL asks for without the dialog and without a name', async () => {
    const { shown, start } = screens();
    const url = launch({
      debug: true,
      seed: 42,
      ants: 300,
      difficulty: 'realistic',
      newGame: true,
    });
    const game = await chooseGame(url, LOADED, start);

    expect(game).toMatchObject({ seed: 42, workers: 300, difficulty: 'realistic', resume: null });
    expect(game?.colonyName).toBeUndefined();
    expect(game?.queenName).toBeUndefined();
    expect(shown).toEqual([]);
  });

  it('starts the new colony the player just asked for, whatever is saved', async () => {
    asked(CHOICE);
    const { shown, start } = screens();
    const game = await chooseGame(launch(), LOADED, start);

    expect(game).toMatchObject({ ...CHOICE, resume: null });
    expect(shown).toEqual([]);
  });

  it('opens the restore page when the save cannot be read, and starts nothing by itself', async () => {
    const { shown, failed, start } = screens();
    const unreadable: Loaded = { result: { kind: 'failed', problems: ['newer'] }, loadMs: 2 };
    const game = await chooseGame(launch(), unreadable, start);

    expect(game).toBeNull();
    expect(shown).toEqual(['restore']);
    expect(failed).toEqual([['newer']]);
  });

  it('starts the new colony chosen on the restore page', async () => {
    const { shown, start } = screens(CHOICE, CHOICE);
    const broken: Loaded = { result: { kind: 'failed', problems: ['corrupt'] }, loadMs: 2 };
    const game = await chooseGame(launch(), broken, start);

    expect(game).toMatchObject({ ...CHOICE, resume: null });
    expect(shown).toEqual(['restore']);
  });
});
