import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { TIME_BALANCE } from '@content/balance/time';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/**
 * The field journal's stamps, end to end (M2-07, ADR-0041): the whole game, headless. The
 * milestone's try-out: when the first worker hatches, a stamp comes, live and away alike.
 */
const FPS = 60;

function boot() {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 3, phase: 'established', debug: true },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  frames.frames(2 * FPS);
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  return { game, frames, clock };
}

const earned = (game: GameContainer) =>
  game.port.query({ type: 'Stamps' })?.earned.map((stamp) => stamp.id) ?? [];

describe('the stamps', () => {
  it('stamps the first worker as it hatches, with a card and the book’s dot until looked at', () => {
    const { game, frames } = boot();
    expect(earned(game)).not.toContain('firstWorker');
    let hatched = 0;
    game.port.on('AntHatched', () => hatched++);
    game.port.send({ type: 'DebugAddBrood', stage: 'pupa', count: 1 });
    game.port.send({ type: 'DebugSetBioScale', scale: TIME_BALANCE.debug.maxBioScale });
    for (let s = 0; s < 6 * 60 && hatched === 0; s++) frames.frames(FPS);
    // The nest's own pupae (M2-09) may hatch in the same second.
    expect(hatched).toBeGreaterThanOrEqual(1);
    frames.frames(2 * FPS);
    expect(earned(game)).toContain('firstWorker');
    expect(earned(game)).toContain('firstPupa');
    expect(game.journal.stampNotice.getSnapshot().notice?.stamps).toContain('firstWorker');
    expect(game.journal.stamps.getSnapshot().unseen).toBeGreaterThan(0);
    // Opening the journal tells the model; the dot and the card go.
    game.journal.stamps.see();
    frames.frames(FPS);
    expect(game.journal.stamps.getSnapshot().unseen).toBe(0);
    expect(game.journal.stampNotice.getSnapshot().notice).toBeNull();
  }, 120_000);

  it('stamps the first worker while the player is away, in the summary and on one card after it', () => {
    const { game, frames } = boot();
    game.port.send({ type: 'DebugAddBrood', stage: 'pupa', count: 2 });
    frames.frames(FPS);
    game.journal.stamps.see();
    frames.frames(FPS);
    // Three days away: the pupae's 14 days at the colony's tempo are over by far.
    game.debug?.away.controller.jump(3 * 24 * 60);
    frames.frame();
    frames.frames(FPS);
    const record = game.port.query({ type: 'Absence' });
    expect(record?.hatched).toBeGreaterThan(0);
    expect(record?.stamps).toContain('firstWorker');
    expect(record?.stamps).toContain('day');
    // Not over the summary: the card waits until it is read.
    expect(game.journal.summary.getSnapshot().open).toBe(true);
    expect(game.journal.stampNotice.getSnapshot().notice).toBeNull();
    game.journal.summary.close();
    frames.frames(FPS);
    const card = game.journal.stampNotice.getSnapshot().notice;
    expect(card?.stamps).toEqual(record?.stamps);
  }, 120_000);

  it('keeps the stamps in the save, and a loaded game goes on alike', () => {
    const { game, frames, clock } = boot();
    game.port.send({ type: 'DebugDropFood', kind: 'insect' });
    frames.frames(90 * FPS);
    expect(earned(game).length).toBeGreaterThan(0);
    const save = (game.port as LocalSimulationPort).save(game.loop.pendingMs);
    const again = resumeAt(save, clock);
    expect(earned(again.game)).toEqual(earned(game));
    for (let k = 0; k < 30; k++) {
      frames.frames(FPS);
      again.frames.frames(FPS);
    }
    expect(stateHash(again.game)).toBe(stateHash(game));
    expect(earned(again.game)).toEqual(earned(game));
  }, 120_000);
});
