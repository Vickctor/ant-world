import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt } from '../support/resumeGame';

/**
 * The gauges explained, end to end (M2-07e, ADR-0045): the whole game, headless. A worse
 * level is told once, holds while nothing changes, and survives a save.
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

const levels = (game: GameContainer) =>
  game.port.query({ type: 'Gauges' })?.gauges.map((g) => g.level);

describe('the gauges', () => {
  it('step to urgent when the stores run out, once, and the bubble and news follow', () => {
    const { game, frames, clock } = boot();
    expect(levels(game)?.slice(0, 3)).toEqual(['fine', 'fine', 'fine']);
    game.port.send({ type: 'DebugEmptyStores' });
    frames.frames(2 * FPS);
    const info = game.port.query({ type: 'Gauges' });
    expect(info?.gauges.slice(0, 3).map((g) => [g.level, g.worse])).toEqual([
      ['urgent', true],
      ['urgent', true],
      ['urgent', true],
    ]);
    // Nothing new while the trouble lasts.
    frames.frames(30 * FPS);
    expect(game.port.query({ type: 'Gauges' })?.version).toBe(info?.version);

    const gauges = game.journal.gauges;
    expect(gauges.getSnapshot().news?.kind).toBe('sugar');
    gauges.open('sugar');
    gauges.open('protein');
    gauges.open('water');
    expect(gauges.getSnapshot().news).toBeNull();
    expect(gauges.getSnapshot().notes[1]?.causes.length).toBeGreaterThan(0);

    // A save keeps the levels, and loading brings no news of them.
    const save = (game.port as LocalSimulationPort).save(game.loop.pendingMs);
    const again = resumeAt(save, clock);
    again.frames.frames(2 * FPS);
    expect(levels(again.game)?.slice(0, 3)).toEqual(['urgent', 'urgent', 'urgent']);
    expect(again.game.port.query({ type: 'Gauges' })?.gauges[0]?.since).toBe(
      info?.gauges[0]?.since,
    );
  }, 120_000);

  it('open the statistics with today’s point', () => {
    const { game, frames } = boot();
    frames.frames(FPS);
    const stats = game.journal.stats.getSnapshot();
    expect(stats.charts.map((c) => c.id)).toEqual([
      'population',
      'brood',
      'stores',
      'life',
      'weather',
    ]);
    expect(stats.today).toBe(true);
    const workers = stats.charts[0]?.lines[0]?.values.at(-1);
    const brood = game.port.query({ type: 'Brood' });
    expect(workers).toBe((brood?.ants ?? 0) - 1);
  }, 120_000);
});
