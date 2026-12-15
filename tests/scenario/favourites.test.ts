import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/**
 * The favourites and the queen's page, end to end (M2-07d, ADR-0044): the whole game,
 * headless. A star changes nothing in how the colony lives.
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
  return { game, frames, clock };
}

describe('the favourites', () => {
  it('change nothing in the simulation but the star itself', () => {
    const a = boot();
    const b = boot();
    // Both meet ant 3; only one stars it, and takes the star away a minute later.
    a.game.port.send({ type: 'SetFavourite', antId: 3, on: true });
    b.game.port.send({ type: 'MeetAnt', antId: 3 });
    a.frames.frames(FPS);
    b.frames.frames(FPS);
    expect(a.game.port.query({ type: 'Favourites' })?.ants.map((ant) => ant.id)).toEqual([3]);
    expect(stateHash(a.game)).not.toBe(stateHash(b.game));
    for (let k = 0; k < 60; k++) {
      a.frames.frames(FPS);
      b.frames.frames(FPS);
    }
    a.game.port.send({ type: 'SetFavourite', antId: 3, on: false });
    a.frames.frames(1);
    b.frames.frames(1);
    expect(stateHash(a.game)).toBe(stateHash(b.game));
  }, 120_000);

  it('show on the colony’s card, stay in the save, and a fallen one is remembered for good', () => {
    const { game, frames, clock } = boot();
    for (const antId of [2, 3]) game.port.send({ type: 'SetFavourite', antId, on: true });
    frames.frames(FPS);
    expect(game.journal.favourites.getSnapshot().ants.map((ant) => ant.id)).toEqual([2, 3]);
    game.port.send({ type: 'DebugAgeAnt', antId: 2, days: 5_000 });
    frames.frames(2 * FPS);
    expect(game.journal.favourites.getSnapshot().ants.map((ant) => ant.id)).toEqual([3]);
    const memory = game.port.query({ type: 'Ant', id: 2 });
    expect(memory?.gone).not.toBeNull();
    expect(memory?.favourite).toBe(true);
    const line = game.port.query({ type: 'Chronicle' }).entries.at(-1);
    expect([line?.kind, line?.antId]).toEqual(['favourite', 2]);
    const save = (game.port as LocalSimulationPort).save(game.loop.pendingMs);
    const again = resumeAt(save, clock);
    again.frames.frames(FPS);
    expect(again.game.port.query({ type: 'Favourites' })?.ants.map((ant) => ant.id)).toEqual([3]);
    expect(again.game.port.query({ type: 'Ant', id: 2 })?.favourite).toBe(true);
  }, 120_000);

  it('opens the queen’s page with her name, age, condition and laying', () => {
    const { game, frames } = boot();
    frames.frames(FPS);
    const page = game.journal.queen.getSnapshot().page;
    const queen = game.port.query({ type: 'Queen' });
    expect(page?.name).toBe(queen?.name);
    expect(page?.ageDays).toBeGreaterThan(365);
    expect(page?.condition).toBe('well');
    expect(page?.ageing).toBe('prime');
    expect(page?.agePercent).toBe(100);
    expect(page?.gone).toBeNull();
  }, 120_000);
});
