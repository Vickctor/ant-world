import { chooseGame, type Loaded, type SavedGame, type StartScreens } from '@app/chooseGame';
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
  inSession('hangyavilag-new-game', JSON.stringify(choice));
}

function inSession(key: string, value: string): void {
  const items = new Map([[key, value]]);
  vi.stubGlobal('window', {
    sessionStorage: {
      getItem: (key: string) => items.get(key) ?? null,
      removeItem: (key: string) => void items.delete(key),
    },
  });
}

/**
 * The start's screens: the dialog answers with `choice`, the restore page with `restored` (a
 * new colony, or null for a copy brought back), the start page with `welcomed` (a new colony, or
 * null to go on), and what was shown is kept.
 */
function screens(
  choice: NewGameChoice = CHOICE,
  restored: NewGameChoice | null = null,
  welcomed: NewGameChoice | null = null,
) {
  const shown: string[] = [];
  const failed: SaveProblem[][] = [];
  const start: StartScreens = {
    welcome: (saved) => {
      shown.push(saved ? 'welcome' : 'new-game');
      if (saved && !welcomed) return Promise.resolve({ kind: 'go-on', saved });
      return Promise.resolve({ kind: 'new', choice: welcomed ?? choice });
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
  it('goes on with the saved game from the start page', async () => {
    const { shown, start } = screens();
    const game = await chooseGame(launch(), LOADED, start);

    expect(game?.resume).toEqual({ game: SAVED, copy: 1, problems: ['corrupt'], loadMs: 3 });
    expect(shown).toEqual(['welcome']);
  });

  it('starts the new colony chosen on the start page', async () => {
    const { shown, start } = screens(CHOICE, null, CHOICE);
    const game = await chooseGame(launch(), LOADED, start);

    expect(game).toMatchObject({ ...CHOICE, resume: null });
    expect(shown).toEqual(['welcome']);
  });

  it("goes on with the other device's colony where there is none here", async () => {
    const { start } = screens();
    const saved: SavedGame = { ...LOADED.result, copy: 0 } as SavedGame;
    start.welcome = () => Promise.resolve({ kind: 'go-on', saved });
    expect((await chooseGame(launch(), EMPTY, start))?.resume).toMatchObject({ game: SAVED });
  });

  it('goes straight on after a reload the game asked for, once, and with the debug URL', async () => {
    inSession('hangyavilag-straight-on', '1');
    const { shown, start } = screens();
    expect((await chooseGame(launch(), LOADED, start))?.resume?.game).toBe(SAVED);
    expect(shown).toEqual([]);
    expect((await chooseGame(launch({ debug: true }), LOADED, start))?.resume?.game).toBe(SAVED);
    expect(shown).toEqual([]);
    await chooseGame(launch(), LOADED, start);
    expect(shown).toEqual(['welcome']);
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
