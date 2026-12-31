import { GameContainer, type GameOptions } from '@app/GameContainer';
import { NEEDS_BALANCE } from '@content/balance/needs';
import { NOTES_BALANCE } from '@content/balance/notes';
import { TASK_CLEAN } from '@domain/labor/AntAgents';
import type { NoteOption } from '@domain/notes/NoteOption';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { stateHash } from '../support/resumeGame';
import { assignSplit, outsideSplit } from '../support/shares';

/**
 * Decision notes, end to end (M2-06b, ADR-0039): the whole game, headless. The journal asks
 * when the nest is dirty or the larvae want protein; an answer shifts the work until the
 * occasion is over, at the latest three garden hours later, live and away alike; no answer
 * changes nothing.
 */
const FPS = 60;
const MINUTE = 60 * FPS;
const WORKERS = 40;

function boot(options: Partial<GameOptions> = {}) {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 7, phase: 'established', debug: true, workers: WORKERS, ...options },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  frames.frames(30 * FPS);
  return { game, frames, clock };
}

/** Litters the nest down to about a fifth of its cleanliness. */
function litter(game: GameContainer, frames: ManualFrames): void {
  const ants = game.port.query({ type: 'Colony' })?.ants.length ?? 0;
  game.port.send({
    type: 'DebugAddWaste',
    mg: 0.8 * NEEDS_BALANCE.cleanliness.dirtyMgPerAnt * ants,
  });
  frames.frames(FPS);
}

/** The larvae want protein: the stores emptied, many larvae. */
function hungryLarvae(game: GameContainer, frames: ManualFrames): void {
  game.port.send({ type: 'DebugEmptyStores' });
  game.port.send({ type: 'DebugAddBrood', stage: 'larva', count: 20 });
  frames.frames(FPS);
}

const note = (game: GameContainer) => game.journal.notes.getSnapshot().note;
const shift = (game: GameContainer) => game.port.query({ type: 'Directives' })?.shift ?? null;

function answer(game: GameContainer, frames: ManualFrames, option: NoteOption): void {
  game.journal.notes.choose(option);
  frames.frames(2);
}

describe('decision notes', () => {
  it('asks about the waste, and an answer sends more to clean until the nest is clean', () => {
    const { game, frames } = boot();
    litter(game, frames);
    expect(note(game)?.options).toEqual(['cleanMore']);
    const before = game.port.query({ type: 'Time' }).worldMs;
    const own = game.port.query({ type: 'Directives' })?.shares;
    answer(game, frames, 'cleanMore');
    expect(note(game)).toBeNull();
    expect(shift(game)).toEqual({
      option: 'cleanMore',
      sinceMs: expect.any(Number),
      untilMs: expect.any(Number),
    });
    const running = shift(game);
    expect((running?.untilMs ?? 0) - (running?.sinceMs ?? 0)).toBe(NOTES_BALANCE.shift.maxMs);
    expect(running?.sinceMs).toBeGreaterThanOrEqual(before);
    // The player's own split is kept.
    expect(game.port.query({ type: 'Directives' })?.shares).toEqual(own);
  });

  it('sends more ants to clean on an answer, and the nest is clean sooner; then it ends', () => {
    const cleaning = (option: NoteOption | null) => {
      const { game, frames } = boot();
      litter(game, frames);
      if (option) answer(game, frames, option);
      else game.journal.notes.dismiss();
      let most = 0;
      for (let s = 1; s <= 5 * 60; s++) {
        frames.frames(FPS);
        most = Math.max(most, game.work.labor.agents.countTask(TASK_CLEAN));
        const level = game.port.query({ type: 'Needs' })?.cleanliness.level ?? 0;
        if (level >= NOTES_BALANCE.waste.recoverAt) {
          frames.frames(2 * FPS);
          return { most, seconds: s, shift: shift(game) };
        }
      }
      throw new Error('the nest got clean');
    };
    const answered = cleaning('cleanMore');
    const left = cleaning(null);
    expect(answered.most).toBeGreaterThan(left.most);
    expect(answered.seconds).toBeLessThan(left.seconds);
    // Clean again: the shift is over.
    expect(answered.shift).toBeNull();
  });

  it('changes nothing when left unanswered: the same game as with the notes off', () => {
    const on = boot();
    const off = boot();
    off.game.settings.setNotes(false);
    for (const { game, frames } of [on, off]) hungryLarvae(game, frames);
    expect(note(on.game)?.occasion).toBe('protein');
    expect(note(off.game)).toBeNull();
    for (let m = 0; m < 3; m++) {
      on.frames.frames(MINUTE);
      off.frames.frames(MINUTE);
    }
    expect(note(on.game)).toBeNull();
    expect(stateHash(on.game)).toBe(stateHash(off.game));
  });

  it('keeps a shift through a short absence, and ends it in a long one', () => {
    const { game, frames } = boot();
    hungryLarvae(game, frames);
    const own = game.port.query({ type: 'Directives' })?.shares;
    answer(game, frames, 'seekProtein');
    const running = shift(game);
    expect(running?.option).toBe('seekProtein');
    game.debug?.away.controller.jump(60);
    frames.frame();
    frames.frames(FPS);
    expect(shift(game)).toEqual(running);
    // No note while a shift runs.
    expect(note(game)).toBeNull();
    game.debug?.away.controller.jump(3 * 60);
    frames.frame();
    frames.frames(FPS);
    expect(shift(game)).toBeNull();
    // The sliders are the player's own again.
    // Those who died meanwhile (a bird's prey, MV-02) are missing from the idle ones.
    const ants = game.port.query({ type: 'Colony' })?.ants ?? [];
    const workers = ants.filter(({ caste }) => caste === 'worker').length;
    const reserve = (own?.reserve ?? 0) - (WORKERS - workers);
    expect(game.port.query({ type: 'Directives' })?.shares).toEqual({ ...own, reserve });
  });

  it('ends a shift when the player moves the sliders', () => {
    const { game, frames } = boot();
    hungryLarvae(game, frames);
    answer(game, frames, 'aphidsWait');
    expect(shift(game)?.option).toBe('aphidsWait');
    assignSplit(game.port, outsideSplit(50, 50, 0));
    frames.frames(2);
    expect(shift(game)).toBeNull();
  });
});
