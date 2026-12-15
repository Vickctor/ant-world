import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { CHRONICLE_BALANCE } from '@content/balance/chronicle';
import { Chronicle } from '@domain/journal/Chronicle';
import { DAILY_FIELDS } from '@domain/journal/DailySeries';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/**
 * The colony's chronicle, end to end (M2-07c, ADR-0043): the whole game, headless. The same
 * events write the same lines live and away; the days are kept as rows; the save keeps both.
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

const chronicle = (game: GameContainer) => game.port.query({ type: 'Chronicle' });
const stampLines = (game: GameContainer) =>
  chronicle(game)
    .entries.filter((line) => line.kind === 'stamp')
    .map((line) => line.param);

describe('the chronicle', () => {
  it('writes a stamp earned live, and shows it on the journal’s page', () => {
    const { game, frames } = boot();
    game.port.send({ type: 'DebugDropFood', kind: 'insect' });
    frames.frames(60 * FPS);
    const earned = game.port.query({ type: 'Stamps' })?.earned.map((stamp) => stamp.id) ?? [];
    expect(earned.length).toBeGreaterThan(0);
    expect(stampLines(game)).toEqual(earned);
    const page = game.journal.chronicle.getSnapshot();
    expect(page.days[0]?.lines.some((line) => line.kind === 'stamp')).toBe(true);
  }, 120_000);

  it('writes the stamps of an absence too, and a row for every garden day it lasted', () => {
    const { game, frames } = boot();
    const before = stampLines(game);
    game.debug?.away.controller.jump(3 * 24 * 60);
    frames.frame();
    frames.frames(FPS);
    const record = game.port.query({ type: 'Absence' });
    expect(record?.stamps.length).toBeGreaterThan(0);
    // A day with more than five lines keeps the most important ones and counts the rest.
    const told = stampLines(game);
    const hidden = chronicle(game).hidden.reduce((sum, day) => sum + day.count, 0);
    expect(told.slice(0, before.length)).toEqual(before);
    expect(record?.stamps).toEqual(expect.arrayContaining(told.slice(before.length)));
    expect(told.length + hidden).toBeGreaterThanOrEqual(
      before.length + (record?.stamps.length ?? 0),
    );
    const rows = chronicle(game).series;
    expect(rows.length).toBeGreaterThanOrEqual(1);
    for (let k = 1; k < rows.length; k++) {
      expect((rows[k]?.day ?? 0) - (rows[k - 1]?.day ?? 0)).toBe(1);
    }
    const lines = chronicle(game).entries;
    const perDay = new Map<number, number>();
    for (const line of lines) perDay.set(line.day, (perDay.get(line.day) ?? 0) + 1);
    for (const count of perDay.values())
      expect(count).toBeLessThanOrEqual(CHRONICLE_BALANCE.perDay);
  }, 120_000);

  it('keeps the chronicle in the save, and a loaded game goes on alike', () => {
    const { game, frames, clock } = boot();
    game.port.send({ type: 'DebugDropFood', kind: 'insect' });
    frames.frames(60 * FPS);
    const save = (game.port as LocalSimulationPort).save(game.loop.pendingMs);
    const again = resumeAt(save, clock);
    expect(chronicle(again.game)).toEqual(chronicle(game));
    for (let k = 0; k < 30; k++) {
      frames.frames(FPS);
      again.frames.frames(FPS);
    }
    expect(stateHash(again.game)).toBe(stateHash(game));
    expect(chronicle(again.game)).toEqual(chronicle(game));
  }, 120_000);

  it('stays small for a full year: five lines and one row a day', () => {
    const story = new Chronicle(null, CHRONICLE_BALANCE.perDay);
    for (let day = 0; day < 365; day++) {
      for (let k = 0; k < CHRONICLE_BALANCE.perDay; k++) {
        story.log.add({
          kind: 'farewell',
          category: 'loss',
          worldMs: day * 86_400_000 + k * 60_000,
          day,
          antId: 1_000 + day,
          name: 'Morzsaszedő',
          param: 'age',
          count: null,
        });
      }
      const row = Object.fromEntries(DAILY_FIELDS.map((field) => [field, 123_456])) as never;
      story.series.add({ ...(row as object), day } as never);
    }
    const bytes = JSON.stringify(story.data()).length;
    // The worst case, recorded in the PR: about 310 kB before compression.
    expect(bytes).toBeLessThan(400_000);
  });
});
